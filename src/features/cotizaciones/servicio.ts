// Cotizaciones (RF-03): cálculo con descuento por volumen, vigencia, aceptación,
// conversión a pedido en una sola transacción y precarga desde solicitudes públicas.
import { z } from "zod";
import { aCentimos, deCentimos } from "@/lib/format";
import { esFechaIso, fechaDeIso, hoyLima, isoDeFecha, sumarDias } from "@/lib/fechas";
import {
  calcularCotizacion,
  estadoEfectivo,
  estaVencida,
} from "@/lib/cotizaciones/calculo";
import { generarNumero } from "@/lib/pedidos/numeracion";
import {
  ErrorServicio,
  errorValidacion,
  exigirPermiso,
  type Db,
  type Tx,
  type UsuarioSesion,
} from "@/lib/servicio";
import { obtenerRangos, obtenerVigencia } from "@/features/catalogo/servicio";
import { adelantoDe, siguienteNumeroPedido } from "@/features/pedidos/servicio";
import { registrarPagoEnTx } from "@/features/pagos/servicio";

const cotizacionSchema = z.object({
  clienteId: z.coerce.number().int().positive({ error: "Selecciona un cliente." }),
  observaciones: z.string().trim().max(2000).optional().default(""),
  solicitudId: z.number().int().positive().nullable().optional().default(null),
  items: z
    .array(
      z.object({
        prendaId: z.coerce.number({ error: "Selecciona la prenda." }).int().positive("Selecciona la prenda."),
        materialId: z
          .union([z.number(), z.null()])
          .optional()
          .transform((v) => v ?? null),
        personalizacion: z.string().trim().max(500).optional().default(""),
        cantidad: z.coerce
          .number({ error: "Indica la cantidad." })
          .int("La cantidad debe ser un número entero.")
          .min(1, "La cantidad debe ser mayor que 0.")
          .max(10000),
        precioUnitario: z.union([z.string(), z.number()]).transform((v, ctx) => {
          try {
            const c = aCentimos(v);
            if (c < 0) throw new Error();
            return c;
          } catch {
            ctx.addIssue({ code: "custom", message: "Precio unitario inválido." });
            return z.NEVER;
          }
        }),
      }),
    )
    .min(1, "Agrega al menos una prenda.")
    .max(50),
});

async function siguienteNumeroCotizacion(tx: Tx) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('cotizacion_numero', 0))`;
  const [ultimo] = await tx.$queryRaw<{ numero: string }[]>`
    SELECT "numero" FROM "Cotizacion" ORDER BY length("numero") DESC, "numero" DESC LIMIT 1`;
  return generarNumero(ultimo?.numero ?? null);
}

export async function crearCotizacion(
  db: Db,
  usuario: UsuarioSesion,
  raw: unknown,
  hoy = hoyLima(),
) {
  exigirPermiso(usuario, "cotizaciones");
  const r = cotizacionSchema.safeParse(raw);
  if (!r.success) throw errorValidacion(r.error.issues.map((i) => i.message));
  const d = r.data;

  const [rangos, vigencia] = await Promise.all([obtenerRangos(db), obtenerVigencia(db)]);
  const calc = calcularCotizacion(
    d.items.map((i) => ({ cantidad: i.cantidad, precioUnitarioCentimos: i.precioUnitario })),
    rangos,
  );

  return db.$transaction(async (tx) => {
    const [cliente, prendas] = await Promise.all([
      tx.cliente.findUnique({ where: { id: d.clienteId }, select: { id: true } }),
      tx.prenda.count({ where: { id: { in: [...new Set(d.items.map((i) => i.prendaId))] } } }),
    ]);
    if (!cliente) throw errorValidacion(["El cliente seleccionado no existe."]);
    if (prendas !== new Set(d.items.map((i) => i.prendaId)).size)
      throw errorValidacion(["Alguna prenda seleccionada no existe."]);

    if (d.solicitudId) {
      // La solicitud pasa a CONVERTIDA solo si seguía abierta y sin cotización.
      const s = await tx.solicitudCotizacion.updateMany({
        where: { id: d.solicitudId, estado: { in: ["NUEVA", "CONTACTADA"] }, cotizacion: null },
        data: { estado: "CONVERTIDA" },
      });
      if (!s.count)
        throw new ErrorServicio("La solicitud ya fue atendida o no existe.", 409);
    }

    const numero = await siguienteNumeroCotizacion(tx);
    return tx.cotizacion.create({
      data: {
        numero,
        clienteId: d.clienteId,
        subtotal: deCentimos(calc.subtotal),
        porcentajeDescuento: calc.porcentaje,
        descuento: deCentimos(calc.descuento),
        total: deCentimos(calc.total),
        vigenteHasta: fechaDeIso(sumarDias(hoy, vigencia)),
        origen: d.solicitudId ? "CATALOGO" : "PANEL",
        solicitudId: d.solicitudId,
        observaciones: d.observaciones,
        creadoPorId: usuario.id,
        items: {
          create: d.items.map((i) => ({
            prendaId: i.prendaId,
            materialId: i.materialId,
            personalizacion: i.personalizacion,
            cantidad: i.cantidad,
            precioUnitario: deCentimos(i.precioUnitario),
          })),
        },
      },
      select: { id: true, numero: true },
    });
  });
}

/** Marca como VENCIDA en la base las cotizaciones abiertas cuya vigencia ya pasó. */
export function marcarVencidas(db: Db, hoy = hoyLima()) {
  return db.cotizacion.updateMany({
    where: { estado: { in: ["PENDIENTE", "ACEPTADA"] }, vigenteHasta: { lt: fechaDeIso(hoy) } },
    data: { estado: "VENCIDA" },
  });
}

export async function aceptarCotizacion(
  db: Db,
  usuario: UsuarioSesion,
  id: number,
  hoy = hoyLima(),
) {
  exigirPermiso(usuario, "cotizaciones");
  const r = await db.cotizacion.updateMany({
    where: { id, estado: "PENDIENTE", vigenteHasta: { gte: fechaDeIso(hoy) } },
    data: { estado: "ACEPTADA" },
  });
  if (!r.count)
    throw new ErrorServicio("Solo se puede aceptar una cotización pendiente y vigente.", 409);
}

/**
 * Convierte una cotización vigente en pedido REGISTRADO con las mismas prendas,
 * cantidades y precios. Todo en una transacción: o se crea el pedido y la
 * cotización queda CONVERTIDA, o no cambia nada.
 */
export async function convertirCotizacion(
  db: Db,
  usuario: UsuarioSesion,
  id: number,
  fechaEntrega: unknown,
  hoy = hoyLima(),
  /** Adelanto opcional { monto, medio, autorizacion? } en la misma transacción. */
  adelantoRaw?: unknown,
) {
  exigirPermiso(usuario, "cotizaciones");
  exigirPermiso(usuario, "pedidosEditar");
  const adelanto = adelantoDe({ adelanto: adelantoRaw });
  if (adelanto) exigirPermiso(usuario, "pagos");
  if (!esFechaIso(fechaEntrega)) throw errorValidacion(["Indica la fecha de entrega."]);
  if (fechaEntrega < hoy)
    throw errorValidacion(["La fecha de entrega no puede ser anterior a hoy."]);

  return db.$transaction(async (tx) => {
    const tomada = await tx.cotizacion.updateMany({
      where: {
        id,
        estado: { in: ["PENDIENTE", "ACEPTADA"] },
        vigenteHasta: { gte: fechaDeIso(hoy) },
      },
      data: { estado: "CONVERTIDA" },
    });
    if (!tomada.count) {
      const c = await tx.cotizacion.findUnique({ where: { id } });
      if (!c) throw new ErrorServicio("Cotización no encontrada.", 404);
      if (c.estado === "CONVERTIDA")
        throw new ErrorServicio("Esta cotización ya fue convertida en pedido.", 409);
      throw new ErrorServicio("La cotización está vencida y no se puede convertir.", 409);
    }
    const c = await tx.cotizacion.findUniqueOrThrow({ where: { id }, include: { items: true } });
    const numero = await siguienteNumeroPedido(tx);
    const pedido = await tx.pedido.create({
      data: {
        numero,
        clienteId: c.clienteId,
        fechaEntrega: fechaDeIso(fechaEntrega),
        observaciones: c.observaciones,
        subtotal: c.subtotal,
        porcentajeDescuento: c.porcentajeDescuento,
        descuento: c.descuento,
        total: c.total,
        cotizacionId: c.id,
        creadoPorId: usuario.id,
        items: {
          create: c.items.map((i) => ({
            prendaId: i.prendaId,
            materialId: i.materialId,
            personalizacion: i.personalizacion,
            cantidad: i.cantidad,
            precioUnitario: i.precioUnitario,
          })),
        },
        historial: {
          create: { estadoAnterior: null, estadoNuevo: "REGISTRADO", usuarioId: usuario.id },
        },
      },
      select: { id: true, numero: true },
    });
    if (adelanto) await registrarPagoEnTx(tx, usuario, pedido.id, { ...adelanto, concepto: "ADELANTO" }, hoy);
    return pedido;
  });
}

export const POR_PAGINA_COTIZACIONES = 20;
const ESTADOS_COT = ["PENDIENTE", "ACEPTADA", "CONVERTIDA", "VENCIDA"] as const;

export async function listarCotizaciones(
  db: Db,
  usuario: UsuarioSesion,
  { q = "", estado = "", pagina = 1 }: { q?: string; estado?: string; pagina?: number },
  hoy = hoyLima(),
) {
  exigirPermiso(usuario, "cotizaciones");
  // El estado VENCIDA se calcula en la consulta (sin escribir antes de leer).
  const texto = q.trim().slice(0, 120);
  const fechaHoy = fechaDeIso(hoy);
  const porEstado = {
    PENDIENTE: { estado: "PENDIENTE" as const, vigenteHasta: { gte: fechaHoy } },
    ACEPTADA: { estado: "ACEPTADA" as const, vigenteHasta: { gte: fechaHoy } },
    CONVERTIDA: { estado: "CONVERTIDA" as const },
    VENCIDA: {
      OR: [
        { estado: "VENCIDA" as const },
        { estado: { in: ["PENDIENTE" as const, "ACEPTADA" as const] }, vigenteHasta: { lt: fechaHoy } },
      ],
    },
  };
  const busqueda = {
    ...(texto
      ? {
          OR: [
            { numero: { contains: texto.replace(/\D/g, "") || texto } },
            { cliente: { nombre: { contains: texto, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
  const filtro = ESTADOS_COT.includes(estado as (typeof ESTADOS_COT)[number])
    ? porEstado[estado as (typeof ESTADOS_COT)[number]]
    : {};
  const where = { AND: [busqueda, filtro] };
  const [filas, total, conteos] = await Promise.all([
    db.cotizacion.findMany({
      where,
      orderBy: { creadoEn: "desc" },
      take: POR_PAGINA_COTIZACIONES,
      skip: (Math.max(1, pagina) - 1) * POR_PAGINA_COTIZACIONES,
      include: {
        cliente: { select: { nombre: true } },
        items: { select: { cantidad: true, prenda: { select: { nombre: true } } }, orderBy: { id: "asc" } },
        pedido: { select: { id: true, numero: true } },
      },
    }),
    db.cotizacion.count({ where }),
    Promise.all(ESTADOS_COT.map((e) => db.cotizacion.count({ where: porEstado[e] }))),
  ]);
  return {
    total,
    conteo: Object.fromEntries(ESTADOS_COT.map((e, i) => [e, conteos[i]])) as Record<string, number>,
    filas: filas.map((c) => ({
      id: c.id,
      numero: c.numero,
      cliente: c.cliente.nombre,
      origen: c.origen,
      fecha: c.creadoEn,
      detalle:
        c.items.length === 1
          ? `${c.items[0].cantidad} × ${c.items[0].prenda.nombre}`
          : `${c.items.reduce((s, i) => s + i.cantidad, 0)} prendas (${c.items.length} tipos)`,
      totalCentimos: aCentimos(c.total),
      vigenteHasta: isoDeFecha(c.vigenteHasta),
      estado: estadoEfectivo(c.estado, isoDeFecha(c.vigenteHasta), hoy),
      pedido: c.pedido,
    })),
  };
}

export async function obtenerCotizacion(
  db: Db,
  usuario: UsuarioSesion,
  id: number,
  hoy = hoyLima(),
) {
  exigirPermiso(usuario, "cotizaciones");
  const c = await db.cotizacion.findUnique({
    where: { id },
    include: {
      cliente: true,
      creadoPor: { select: { nombre: true } },
      pedido: { select: { id: true, numero: true } },
      solicitud: { select: { id: true, codigo: true } },
      items: {
        orderBy: { id: "asc" },
        include: { prenda: { select: { nombre: true } }, material: { select: { nombre: true } } },
      },
    },
  });
  if (!c) return null;
  const vigenteHasta = isoDeFecha(c.vigenteHasta);
  const estado = estadoEfectivo(c.estado, vigenteHasta, hoy);
  return {
    id: c.id,
    numero: c.numero,
    estado,
    origen: c.origen,
    observaciones: c.observaciones,
    creadoEn: c.creadoEn,
    creadoPor: c.creadoPor.nombre,
    vigenteHasta,
    vencida: estaVencida(vigenteHasta, hoy),
    puedeConvertir: (estado === "PENDIENTE" || estado === "ACEPTADA"),
    pedido: c.pedido,
    solicitud: c.solicitud,
    cliente: { id: c.cliente.id, nombre: c.cliente.nombre, documento: c.cliente.documento, telefono: c.cliente.telefono },
    subtotal: aCentimos(c.subtotal),
    porcentajeDescuento: c.porcentajeDescuento,
    descuento: aCentimos(c.descuento),
    total: aCentimos(c.total),
    items: c.items.map((i) => ({
      id: i.id,
      prenda: i.prenda.nombre,
      material: i.material?.nombre ?? null,
      personalizacion: i.personalizacion,
      cantidad: i.cantidad,
      precioUnitarioCentimos: aCentimos(i.precioUnitario),
    })),
  };
}

const sinAcentos = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Datos para precargar una cotización a partir de una solicitud del catálogo. */
export async function prepararDesdeSolicitud(db: Db, usuario: UsuarioSesion, solicitudId: number) {
  exigirPermiso(usuario, "cotizaciones");
  const s = await db.solicitudCotizacion.findUnique({
    where: { id: solicitudId },
    include: { cotizacion: { select: { id: true } } },
  });
  if (!s) return null;
  const [prenda, materiales, cliente] = await Promise.all([
    db.prenda.findUnique({ where: { slug: s.prendaSlug }, select: { id: true } }),
    db.material.findMany({ where: { activo: true }, select: { id: true, nombre: true } }),
    db.cliente.findFirst({ where: { telefono: s.whatsapp }, select: { id: true, nombre: true, documento: true, tipo: true, telefono: true } }),
  ]);
  // "Algodón" del formulario público coincide con "Jersey algodón", etc.
  const buscado = sinAcentos(s.material);
  const material = materiales.find((m) => sinAcentos(m.nombre).includes(buscado));
  const etiquetas: Record<string, string> = {
    ESTAMPADO: "Estampado",
    SUBLIMACION: "Sublimación",
    BORDADO: "Bordado",
    NINGUNA: "",
  };
  return {
    solicitud: {
      id: s.id,
      codigo: s.codigo,
      abierta: (s.estado === "NUEVA" || s.estado === "CONTACTADA") && !s.cotizacion,
    },
    cliente,
    clienteNuevo: {
      tipo: s.tipoCliente === "INSTITUCION" ? "INSTITUCIONAL" : "INDIVIDUAL",
      nombre: s.nombre,
      telefono: s.whatsapp,
      email: s.email ?? "",
    },
    item: {
      prendaId: prenda?.id ?? null,
      materialId: material?.id ?? null,
      cantidad: s.cantidad,
      personalizacion: [etiquetas[s.personalizacion] ?? s.personalizacion, s.detalles]
        .filter(Boolean)
        .join(" · ")
        .slice(0, 500),
    },
  };
}
