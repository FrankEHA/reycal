// Pedidos: registro con tallas o medidas (HU-01/HU-02), edición, búsqueda (RF-10),
// detalle con historial y cambios de estado del taller (RF-04).
import { z } from "zod";
import { puede } from "@/config/permissions";
import { aCentimos, deCentimos } from "@/lib/format";
import {
  diasEntre,
  esFechaIso,
  fechaDeIso,
  hoyLima,
  isoDeFecha,
  sumarDias,
} from "@/lib/fechas";
import {
  DIAS_ALERTA,
  ESTADOS_CON_ALERTA,
  ESTADOS_PEDIDO,
  ETIQUETA_ESTADO,
  esEstadoPedido,
  estaPorVencer,
  puedeTransicionar,
  type EstadoPedido,
} from "@/lib/pedidos/estados";
import { generarNumero } from "@/lib/pedidos/numeracion";
import { normalizarTalla } from "@/lib/pedidos/tallas";
import { validarPedido, type DatosPedido } from "@/lib/pedidos/validar";
import {
  ErrorServicio,
  errorValidacion,
  exigirPermiso,
  type Db,
  type Tx,
  type UsuarioSesion,
} from "@/lib/servicio";
import { calcularSaldo, estadoPago } from "@/lib/pagos/saldo";
import { pagadoPorPedido, registrarPagoEnTx } from "@/features/pagos/servicio";

// ───────────── Entrada ─────────────

const numeroOpcional = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform((v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : NaN;
  });

const precio = z.union([z.string(), z.number()]).transform((v) => {
  try {
    return aCentimos(v === "" ? "0" : v);
  } catch {
    return NaN;
  }
});

const pedidoSchema = z.object({
  clienteId: numeroOpcional,
  fechaEntrega: z.string().nullable().optional().transform((v) => v || null),
  observaciones: z.string().trim().max(2000).optional().default(""),
  items: z
    .array(
      z.object({
        prendaId: numeroOpcional,
        materialId: numeroOpcional,
        personalizacion: z.string().trim().max(500).optional().default(""),
        cantidad: z.coerce.number(),
        precioUnitario: precio,
        aLaMedida: z.boolean().optional().default(false),
        tallas: z
          .array(z.object({ nombre: z.string().trim().max(120), talla: z.string().max(10) }))
          .max(2000)
          .optional()
          .default([]),
        medidas: z
          .array(
            z.object({
              nombre: z.string().trim().max(120),
              pecho: numeroOpcional,
              cintura: numeroOpcional,
              cadera: numeroOpcional,
              largo: numeroOpcional,
              manga: numeroOpcional,
              observacion: z.string().trim().max(300).optional().default(""),
            }),
          )
          .max(500)
          .optional()
          .default([]),
      }),
    )
    .max(50),
});

/** Convierte la entrada del formulario y aplica: con lista de tallas o medidas, su total es la cantidad. */
export function normalizarPedido(raw: unknown): DatosPedido {
  const r = pedidoSchema.safeParse(raw);
  if (!r.success) throw errorValidacion(["Revisa los datos del pedido."]);
  const d = r.data;
  return {
    clienteId: d.clienteId,
    fechaEntrega: d.fechaEntrega,
    observaciones: d.observaciones,
    items: d.items.map((i) => {
      const tallas = i.aLaMedida
        ? []
        : i.tallas.map((t) => ({ nombre: t.nombre.trim(), talla: normalizarTalla(t.talla) }));
      const medidas = i.aLaMedida ? i.medidas : [];
      const lista = i.aLaMedida ? medidas.length : tallas.length;
      return {
        prendaId: i.prendaId,
        materialId: i.materialId,
        personalizacion: i.personalizacion,
        cantidad: lista > 0 ? lista : i.cantidad,
        precioUnitarioCentimos: i.precioUnitario,
        aLaMedida: i.aLaMedida,
        tallas,
        medidas,
      };
    }),
  };
}

async function verificarReferencias(tx: Tx, d: DatosPedido) {
  const errores: string[] = [];
  if (!(await tx.cliente.findUnique({ where: { id: d.clienteId! }, select: { id: true } })))
    errores.push("El cliente seleccionado no existe.");
  const prendaIds = [...new Set(d.items.map((i) => i.prendaId!))];
  const materialIds = [
    ...new Set(d.items.map((i) => i.materialId).filter((m): m is number => !!m)),
  ];
  const [prendas, materiales] = await Promise.all([
    tx.prenda.count({ where: { id: { in: prendaIds } } }),
    tx.material.count({ where: { id: { in: materialIds } } }),
  ]);
  if (prendas !== prendaIds.length) errores.push("Alguna prenda seleccionada no existe.");
  if (materiales !== materialIds.length) errores.push("Algún material seleccionado no existe.");
  if (errores.length) throw errorValidacion(errores);
}

const subtotalDe = (d: DatosPedido) =>
  d.items.reduce((s, i) => s + i.cantidad * i.precioUnitarioCentimos, 0);

const decimalMedida = (v: number | null | undefined) =>
  v == null ? null : (Math.round(v * 10) / 10).toFixed(1);

function itemsCreate(d: DatosPedido) {
  return d.items.map((i) => ({
    prendaId: i.prendaId!,
    materialId: i.materialId ?? null,
    personalizacion: i.personalizacion ?? "",
    cantidad: i.cantidad,
    precioUnitario: deCentimos(i.precioUnitarioCentimos),
    aLaMedida: i.aLaMedida,
    tallas: { create: i.tallas.map((t, orden) => ({ orden, nombre: t.nombre, talla: t.talla })) },
    medidas: {
      create: i.medidas.map((m, orden) => ({
        orden,
        nombre: m.nombre.trim(),
        pecho: decimalMedida(m.pecho),
        cintura: decimalMedida(m.cintura),
        cadera: decimalMedida(m.cadera),
        largo: decimalMedida(m.largo),
        manga: decimalMedida(m.manga),
        observacion: m.observacion ?? "",
      })),
    },
  }));
}

/**
 * Siguiente número correlativo. El candado de transacción serializa a quienes
 * guardan a la vez; la restricción única de `numero` es la segunda barrera.
 */
export async function siguienteNumeroPedido(tx: Tx): Promise<string> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('pedido_numero', 0))`;
  const [ultimo] = await tx.$queryRaw<{ numero: string }[]>`
    SELECT "numero" FROM "Pedido" ORDER BY length("numero") DESC, "numero" DESC LIMIT 1`;
  return generarNumero(ultimo?.numero ?? null);
}

// ───────────── Escritura ─────────────

export async function crearPedido(
  db: Db,
  usuario: UsuarioSesion,
  raw: unknown,
  hoy = hoyLima(),
) {
  exigirPermiso(usuario, "pedidosEditar");
  const d = normalizarPedido(raw);
  const v = validarPedido(d, hoy);
  if (!v.ok) throw errorValidacion(v.errores);
  const subtotal = subtotalDe(d);
  const adelanto = adelantoDe(raw);
  if (adelanto) exigirPermiso(usuario, "pagos");

  return db.$transaction(async (tx) => {
    await verificarReferencias(tx, d);
    const numero = await siguienteNumeroPedido(tx);
    const pedido = await tx.pedido.create({
      data: {
        numero,
        clienteId: d.clienteId!,
        fechaEntrega: fechaDeIso(d.fechaEntrega!),
        observaciones: d.observaciones ?? "",
        subtotal: deCentimos(subtotal),
        total: deCentimos(subtotal),
        creadoPorId: usuario.id,
        items: { create: itemsCreate(d) },
        historial: {
          create: { estadoAnterior: null, estadoNuevo: "REGISTRADO", usuarioId: usuario.id },
        },
      },
      select: { id: true, numero: true },
    });
    // Adelanto opcional al registrar: mismas reglas que cualquier pago.
    if (adelanto) await registrarPagoEnTx(tx, usuario, pedido.id, { ...adelanto, concepto: "ADELANTO" }, hoy);
    return pedido;
  });
}

/** Adelanto opcional enviado junto con el pedido o la conversión de una cotización. */
export function adelantoDe(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || !("adelanto" in raw)) return null;
  const a = (raw as { adelanto: unknown }).adelanto;
  if (!a || typeof a !== "object") return null;
  const monto = (a as { monto?: unknown }).monto;
  if (monto === undefined || monto === null || monto === "" || Number(monto) === 0) return null;
  return a as Record<string, unknown>;
}

const ESTADOS_EDITABLES: EstadoPedido[] = ["REGISTRADO", "EN_CONFECCION", "CONTROL_CALIDAD"];

export async function actualizarPedido(
  db: Db,
  usuario: UsuarioSesion,
  id: number,
  raw: unknown,
  hoy = hoyLima(),
) {
  exigirPermiso(usuario, "pedidosEditar");
  const actual = await db.pedido.findUnique({ where: { id } });
  if (!actual) throw new ErrorServicio("Pedido no encontrado.", 404);
  if (!ESTADOS_EDITABLES.includes(actual.estado))
    throw new ErrorServicio("Un pedido en almacén o entregado ya no se puede editar.", 409);
  const d = normalizarPedido(raw);
  const v = validarPedido(d, hoy, isoDeFecha(actual.fechaEntrega));
  if (!v.ok) throw errorValidacion(v.errores);

  // El porcentaje heredado de una cotización se conserva al recalcular.
  const subtotal = subtotalDe(d);
  const descuento = Math.round((subtotal * actual.porcentajeDescuento) / 100);

  return db.$transaction(async (tx) => {
    await verificarReferencias(tx, d);
    const pagado = (await pagadoPorPedido(tx, [id])).get(id) ?? 0;
    if (subtotal - descuento < pagado)
      throw errorValidacion([
        `El nuevo total no puede ser menor que lo ya pagado (S/ ${deCentimos(pagado)}).`,
      ]);
    await tx.pedidoItem.deleteMany({ where: { pedidoId: id } });
    return tx.pedido.update({
      where: { id },
      data: {
        clienteId: d.clienteId!,
        fechaEntrega: fechaDeIso(d.fechaEntrega!),
        observaciones: d.observaciones ?? "",
        subtotal: deCentimos(subtotal),
        descuento: deCentimos(descuento),
        total: deCentimos(subtotal - descuento),
        items: { create: itemsCreate(d) },
      },
      select: { id: true, numero: true },
    });
  });
}

export async function cambiarEstado(
  db: Db,
  usuario: UsuarioSesion,
  id: number,
  hacia: unknown,
) {
  exigirPermiso(usuario, "cambiarEstado");
  if (!esEstadoPedido(hacia)) throw errorValidacion(["Estado inválido."]);
  return db.$transaction(async (tx) => {
    const pedido = await tx.pedido.findUnique({ where: { id }, select: { estado: true } });
    if (!pedido) throw new ErrorServicio("Pedido no encontrado.", 404);
    const desde = pedido.estado;
    if (!puedeTransicionar(desde, hacia)) {
      throw new ErrorServicio(
        desde === "EN_ALMACEN" && hacia === "ENTREGADO"
          ? "La entrega se registra con «Registrar entrega» (atención o administración)."
          : `No se puede pasar de ${ETIQUETA_ESTADO[desde]} a ${ETIQUETA_ESTADO[hacia]}.`,
        409,
      );
    }
    // Condición sobre el estado leído: si otro usuario lo cambió antes, no se aplica.
    const r = await tx.pedido.updateMany({ where: { id, estado: desde }, data: { estado: hacia } });
    if (!r.count)
      throw new ErrorServicio("El pedido cambió mientras tanto. Actualiza la página.", 409);
    await tx.historialEstado.create({
      data: { pedidoId: id, estadoAnterior: desde, estadoNuevo: hacia, usuarioId: usuario.id },
    });
    return { estado: hacia };
  });
}

// ───────────── Lectura ─────────────

export const POR_PAGINA_PEDIDOS = 20;

export type FiltrosPedidos = {
  cliente?: string;
  numero?: string;
  estado?: string;
  desde?: string;
  hasta?: string;
  porVencer?: boolean;
  /** Excluye los entregados. */
  activos?: boolean;
  pagina?: number;
};

function whereFiltros(f: FiltrosPedidos, hoy: string) {
  const and: object[] = [];
  // Un solo texto busca por nombre del cliente o por número de pedido ("robert", "#0128", "128").
  const cliente = f.cliente?.trim().slice(0, 120);
  if (cliente) {
    const digitos = cliente.replace(/^#/, "");
    and.push({
      OR: [
        { cliente: { nombre: { contains: cliente, mode: "insensitive" } } },
        ...(/^\d+$/.test(digitos) ? [{ numero: { contains: digitos } }] : []),
      ],
    });
  }
  const numero = f.numero?.replace(/\D/g, "").slice(0, 10);
  if (numero) and.push({ numero: { contains: numero } });
  if (esEstadoPedido(f.estado)) and.push({ estado: f.estado });
  if (f.activos) and.push({ estado: { not: "ENTREGADO" } });
  if (esFechaIso(f.desde)) and.push({ fechaEntrega: { gte: fechaDeIso(f.desde) } });
  if (esFechaIso(f.hasta)) and.push({ fechaEntrega: { lte: fechaDeIso(f.hasta) } });
  if (f.porVencer)
    and.push({
      estado: { in: ESTADOS_CON_ALERTA },
      fechaEntrega: { lte: fechaDeIso(sumarDias(hoy, DIAS_ALERTA)) },
    });
  return and.length ? { AND: and } : {};
}

function vencimiento(fecha: Date, estado: EstadoPedido, hoy: string) {
  const iso = isoDeFecha(fecha);
  return { fechaEntrega: iso, porVencer: estaPorVencer(iso, estado, hoy), dias: diasEntre(hoy, iso) };
}

export async function buscarPedidos(
  db: Db,
  usuario: UsuarioSesion,
  filtros: FiltrosPedidos,
  hoy = hoyLima(),
) {
  exigirPermiso(usuario, "pedidosVer");
  const verPrecios = puede(usuario.rol, "verPrecios");
  const where = whereFiltros(filtros, hoy);
  const pagina = Math.max(1, Math.floor(filtros.pagina ?? 1));
  const [filas, total] = await Promise.all([
    db.pedido.findMany({
      where,
      orderBy: [{ fechaEntrega: "asc" }, { id: "asc" }],
      take: POR_PAGINA_PEDIDOS,
      skip: (pagina - 1) * POR_PAGINA_PEDIDOS,
      select: {
        id: true,
        numero: true,
        fechaEntrega: true,
        estado: true,
        total: verPrecios,
        cliente: { select: { nombre: true } },
        items: { select: { cantidad: true, prenda: { select: { nombre: true } } }, orderBy: { id: "asc" } },
        // Pagos vigentes en la misma consulta (relationJoins): sin un segundo viaje a la base.
        pagos: verPrecios ? { where: { anulado: false }, select: { monto: true } } : false,
      },
    }),
    db.pedido.count({ where }),
  ]);
  return {
    total,
    pagina,
    paginas: Math.max(1, Math.ceil(total / POR_PAGINA_PEDIDOS)),
    verPrecios,
    filas: filas.map((p) => ({
      id: p.id,
      numero: p.numero,
      cliente: p.cliente.nombre,
      estado: p.estado,
      prendaPrincipal: p.items[0]?.prenda.nombre ?? "—",
      otrasPrendas: Math.max(0, p.items.length - 1),
      cantidad: p.items.reduce((s, i) => s + i.cantidad, 0),
      totalCentimos: verPrecios && p.total ? aCentimos(p.total) : null,
      ...(verPrecios && p.total
        ? (() => {
            const { saldo } = calcularSaldo(aCentimos(p.total), (p.pagos ?? []).map((g) => aCentimos(g.monto)));
            return { saldoCentimos: saldo as number | null, estadoPago: estadoPago(saldo) as ReturnType<typeof estadoPago> | null };
          })()
        : { saldoCentimos: null, estadoPago: null }),
      ...vencimiento(p.fechaEntrega, p.estado, hoy),
    })),
  };
}
export type FilaPedido = Awaited<ReturnType<typeof buscarPedidos>>["filas"][number];

export async function obtenerPedido(
  db: Db,
  usuario: UsuarioSesion,
  id: number,
  hoy = hoyLima(),
) {
  exigirPermiso(usuario, "pedidosVer");
  const verPrecios = puede(usuario.rol, "verPrecios");
  const p = await db.pedido.findUnique({
    where: { id },
    include: {
      cliente: { select: { id: true, nombre: true, tipo: true, documento: true, telefono: true, email: true } },
      entrega: { select: { recibidoPor: true, dniRecibe: true, observacion: true, creadoEn: true, usuario: { select: { nombre: true } } } },
      pagos: { where: { anulado: false }, select: { monto: true } },
      cotizacion: { select: { id: true, numero: true } },
      creadoPor: { select: { nombre: true } },
      items: {
        orderBy: { id: "asc" },
        include: {
          prenda: { select: { id: true, nombre: true } },
          material: { select: { id: true, nombre: true } },
          tallas: { orderBy: { orden: "asc" } },
          medidas: { orderBy: { orden: "asc" } },
        },
      },
      historial: {
        orderBy: { creadoEn: "asc" },
        include: { usuario: { select: { nombre: true, rol: true } } },
      },
    },
  });
  if (!p) return null;
  const num = (v: { toString(): string } | null) => (v == null ? null : Number(v.toString()));
  const saldo = verPrecios ? calcularSaldo(aCentimos(p.total), p.pagos.map((g) => aCentimos(g.monto))) : null;
  return {
    id: p.id,
    numero: p.numero,
    estado: p.estado,
    observaciones: p.observaciones,
    creadoEn: p.creadoEn,
    creadoPor: p.creadoPor.nombre,
    cotizacion: p.cotizacion,
    editable: ESTADOS_EDITABLES.includes(p.estado),
    ...vencimiento(p.fechaEntrega, p.estado, hoy),
    cliente: {
      id: p.cliente.id,
      nombre: p.cliente.nombre,
      tipo: p.cliente.tipo,
      documento: p.cliente.documento,
      telefono: p.cliente.telefono,
      email: p.cliente.email,
    },
    precios: verPrecios
      ? {
          subtotal: aCentimos(p.subtotal),
          porcentajeDescuento: p.porcentajeDescuento,
          descuento: aCentimos(p.descuento),
          total: aCentimos(p.total),
          pagado: saldo!.pagado,
          saldo: saldo!.saldo,
          porcentajePagado: saldo!.porcentaje,
          estadoPago: estadoPago(saldo!.saldo),
        }
      : null,
    entrega: p.entrega
      ? {
          recibidoPor: p.entrega.recibidoPor,
          dniRecibe: p.entrega.dniRecibe,
          observacion: p.entrega.observacion,
          fecha: p.entrega.creadoEn,
          usuario: p.entrega.usuario.nombre,
        }
      : null,
    items: p.items.map((i) => ({
      id: i.id,
      prendaId: i.prenda.id,
      prenda: i.prenda.nombre,
      materialId: i.material?.id ?? null,
      material: i.material?.nombre ?? null,
      personalizacion: i.personalizacion,
      cantidad: i.cantidad,
      aLaMedida: i.aLaMedida,
      precioUnitarioCentimos: verPrecios ? aCentimos(i.precioUnitario) : null,
      tallas: i.tallas.map((t) => ({ nombre: t.nombre, talla: t.talla })),
      medidas: i.medidas.map((m) => ({
        nombre: m.nombre,
        pecho: num(m.pecho),
        cintura: num(m.cintura),
        cadera: num(m.cadera),
        largo: num(m.largo),
        manga: num(m.manga),
        observacion: m.observacion,
      })),
    })),
    historial: p.historial.map((h) => ({
      id: h.id,
      estadoAnterior: h.estadoAnterior,
      estadoNuevo: h.estadoNuevo,
      fecha: h.creadoEn,
      usuario: h.usuario.nombre,
      rol: h.usuario.rol,
    })),
  };
}
export type DetallePedido = NonNullable<Awaited<ReturnType<typeof obtenerPedido>>>;

/** Tarjetas por columna del tablero; el resto se consulta en Pedidos con el filtro de estado. */
export const TARJETAS_POR_COLUMNA = 40;

/**
 * Tablero por estado (RF-04): tarjetas con número, cliente, prenda, cantidad y entrega.
 * Cada columna trae como máximo 40 tarjetas y su total con groupBy.
 */
export async function tableroPedidos(
  db: Db,
  usuario: UsuarioSesion,
  { soloPorVencer = false }: { soloPorVencer?: boolean } = {},
  hoy = hoyLima(),
) {
  exigirPermiso(usuario, "pedidosVer");
  const verPrecios = puede(usuario.rol, "verPrecios");
  const base = soloPorVencer ? whereFiltros({ porVencer: true }, hoy) : {};
  const select = {
    id: true,
    numero: true,
    estado: true,
    fechaEntrega: true,
    total: verPrecios,
    cliente: { select: { nombre: true } },
    items: { select: { cantidad: true, prenda: { select: { nombre: true } } }, orderBy: { id: "asc" as const } },
    pagos: verPrecios ? { where: { anulado: false }, select: { monto: true } } : (false as const),
  };
  const columnas = soloPorVencer ? ESTADOS_CON_ALERTA : ESTADOS_PEDIDO;
  const [listas, conteo, porVencer] = await Promise.all([
    Promise.all(
      columnas.map((estado) =>
        db.pedido.findMany({
          where: { ...base, estado },
          orderBy: estado === "ENTREGADO" ? [{ actualizadoEn: "desc" }] : [{ fechaEntrega: "asc" }, { id: "asc" }],
          take: TARJETAS_POR_COLUMNA,
          select,
        }),
      ),
    ),
    db.pedido.groupBy({ by: ["estado"], where: base, _count: { _all: true } }),
    contarPorVencer(db, hoy),
  ]);
  const filas = listas.flat();
  const tarjetas = filas.map((p) => ({
    id: p.id,
    numero: p.numero,
    estado: p.estado,
    cliente: p.cliente.nombre,
    prendaPrincipal: p.items[0]?.prenda.nombre ?? "—",
    cantidad: p.items.reduce((s, i) => s + i.cantidad, 0),
    saldoCentimos:
      verPrecios && p.estado === "EN_ALMACEN" && p.total
        ? calcularSaldo(aCentimos(p.total), (p.pagos ?? []).map((g) => aCentimos(g.monto))).saldo
        : null,
    ...vencimiento(p.fechaEntrega, p.estado, hoy),
  }));
  return {
    tarjetas,
    totales: Object.fromEntries(conteo.map((g) => [g.estado, g._count._all])) as Partial<Record<EstadoPedido, number>>,
    porVencer,
    puedeMover: puede(usuario.rol, "cambiarEstado"),
    puedeEntregar: puede(usuario.rol, "entregas"),
  };
}
export type TarjetaPedido = Awaited<ReturnType<typeof tableroPedidos>>["tarjetas"][number];

export function contarPorVencer(db: Db, hoy = hoyLima()) {
  return db.pedido.count({ where: whereFiltros({ porVencer: true }, hoy) });
}
