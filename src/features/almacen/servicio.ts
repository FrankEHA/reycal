// Pedidos en almacén (RF-07), aviso por WhatsApp y registro de entrega (RF-08, HU-09).
import { z } from "zod";
import { aCentimos } from "@/lib/format";
import { diasEntre, hoyLima, isoDeFecha } from "@/lib/fechas";
import { calcularSaldo, estadoPago } from "@/lib/pagos/saldo";
import {
  enlaceWhatsapp,
  generarMensajeAviso,
  normalizarTelefono,
  PLANTILLA_AVISO_POR_DEFECTO,
  puedeEntregarse,
} from "@/lib/whatsapp";
import {
  ErrorServicio,
  errorValidacion,
  exigirPermiso,
  type Db,
  type Tx,
  type UsuarioSesion,
} from "@/lib/servicio";
import { pagadoPorPedido } from "@/features/pagos/servicio";

export async function obtenerConfigEntrega(db: Db | Tx) {
  const c = await db.configuracion.findUnique({
    where: { id: 1 },
    select: { plantillaAviso: true, permitirEntregaConSaldo: true },
  });
  return {
    plantillaAviso: c?.plantillaAviso ?? PLANTILLA_AVISO_POR_DEFECTO,
    permitirEntregaConSaldo: c?.permitirEntregaConSaldo ?? false,
  };
}

/** Fecha de Lima (aaaa-mm-dd) de una marca de tiempo. */
const diaLima = (d: Date) => hoyLima(d);

export const POR_PAGINA_ALMACEN = 20;

export async function listarAlmacen(
  db: Db,
  usuario: UsuarioSesion,
  { q = "", pago = "", pagina = 1 }: { q?: string; pago?: string; pagina?: number },
  hoy = hoyLima(),
) {
  exigirPermiso(usuario, "entregas");
  const texto = q.trim().slice(0, 120);
  const numero = texto.replace(/\D/g, "");
  const where = {
    estado: "EN_ALMACEN" as const,
    ...(texto
      ? {
          OR: [
            { cliente: { nombre: { contains: texto, mode: "insensitive" as const } } },
            ...(numero ? [{ numero: { contains: numero } }] : []),
          ],
        }
      : {}),
  };
  const [pedidos, config] = await Promise.all([
    db.pedido.findMany({
      where,
      orderBy: [{ fechaEntrega: "asc" }, { id: "asc" }],
      take: 1000,
      // Todo en una sola consulta (relationJoins): pagos, llegada a almacén y último aviso.
      select: {
        id: true,
        numero: true,
        fechaEntrega: true,
        total: true,
        cliente: { select: { nombre: true, telefono: true } },
        pagos: { where: { anulado: false }, select: { monto: true } },
        historial: {
          where: { estadoNuevo: "EN_ALMACEN" },
          orderBy: { creadoEn: "desc" },
          take: 1,
          select: { creadoEn: true },
        },
        avisos: { orderBy: { creadoEn: "desc" }, take: 1, select: { creadoEn: true } },
      },
    }),
    obtenerConfigEntrega(db),
  ]);

  const todas = pedidos.map((p) => {
    const total = aCentimos(p.total);
    const { saldo } = calcularSaldo(total, p.pagos.map((g) => aCentimos(g.monto)));
    const desde = p.historial[0]?.creadoEn;
    const telefono = normalizarTelefono(p.cliente.telefono);
    const mensaje = generarMensajeAviso(
      { cliente: p.cliente.nombre, numero: p.numero, saldoCentimos: saldo },
      config.plantillaAviso,
    );
    return {
      id: p.id,
      numero: p.numero,
      cliente: p.cliente.nombre,
      fechaEntrega: isoDeFecha(p.fechaEntrega),
      totalCentimos: total,
      saldoCentimos: saldo,
      estadoPago: estadoPago(saldo),
      diasEnAlmacen: desde ? Math.max(0, diasEntre(diaLima(desde), hoy)) : null,
      avisadoEl: p.avisos[0]?.creadoEn ?? null,
      enlaceAviso: telefono ? enlaceWhatsapp(telefono, mensaje) : null,
      puedeEntregar: puedeEntregarse(saldo, config.permitirEntregaConSaldo),
    };
  });
  const filtradas =
    pago === "saldo" ? todas.filter((f) => f.saldoCentimos > 0) : pago === "pagado" ? todas.filter((f) => f.saldoCentimos <= 0) : todas;
  const p = Math.max(1, pagina);
  return {
    total: filtradas.length,
    pagina: p,
    paginas: Math.max(1, Math.ceil(filtradas.length / POR_PAGINA_ALMACEN)),
    conSaldo: todas.filter((f) => f.saldoCentimos > 0).length,
    pagados: todas.filter((f) => f.saldoCentimos <= 0).length,
    filas: filtradas.slice((p - 1) * POR_PAGINA_ALMACEN, p * POR_PAGINA_ALMACEN),
  };
}
export type FilaAlmacen = Awaited<ReturnType<typeof listarAlmacen>>["filas"][number];

/** Registra que se abrió el aviso por WhatsApp (fecha, hora y usuario). */
export async function registrarAviso(db: Db, usuario: UsuarioSesion, pedidoId: number) {
  exigirPermiso(usuario, "entregas");
  const p = await db.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } });
  if (!p) throw new ErrorServicio("Pedido no encontrado.", 404);
  return db.avisoWhatsapp.create({ data: { pedidoId, usuarioId: usuario.id }, select: { creadoEn: true } });
}

const entregaSchema = z.object({
  recibidoPor: z.string().trim().min(3, "Indica el nombre de quien recoge.").max(120),
  dniRecibe: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^\d{8}$/.test(v), "El DNI debe tener 8 dígitos."),
  observacion: z.string().trim().max(500).optional().default(""),
});

/**
 * Registra la entrega: el pedido pasa de EN_ALMACEN a ENTREGADO y se guarda el historial.
 * Solo si el saldo es 0 (salvo que la configuración permita entregar con saldo).
 */
export async function registrarEntrega(db: Db, usuario: UsuarioSesion, pedidoId: number, raw: unknown) {
  exigirPermiso(usuario, "entregas");
  const r = entregaSchema.safeParse(raw);
  if (!r.success) throw errorValidacion(r.error.issues.map((i) => i.message));
  return db.$transaction(async (tx) => {
    const [pedido] = await tx.$queryRaw<{ estado: string; total: string }[]>`
      SELECT "estado"::text AS estado, "total"::text AS total FROM "Pedido" WHERE "id" = ${pedidoId} FOR UPDATE`;
    if (!pedido) throw new ErrorServicio("Pedido no encontrado.", 404);
    if (pedido.estado !== "EN_ALMACEN")
      throw new ErrorServicio("Solo se entrega un pedido que está en almacén.", 409);
    const [pagado, config] = await Promise.all([pagadoPorPedido(tx, [pedidoId]), obtenerConfigEntrega(tx)]);
    const { saldo } = calcularSaldo(aCentimos(pedido.total), [pagado.get(pedidoId) ?? 0]);
    if (!puedeEntregarse(saldo, config.permitirEntregaConSaldo))
      throw new ErrorServicio("Requiere pago del saldo.", 409, undefined, "REQUIERE_PAGO");
    await tx.entrega.create({ data: { pedidoId, usuarioId: usuario.id, ...r.data } });
    await tx.pedido.update({ where: { id: pedidoId }, data: { estado: "ENTREGADO" } });
    await tx.historialEstado.create({
      data: { pedidoId, estadoAnterior: "EN_ALMACEN", estadoNuevo: "ENTREGADO", usuarioId: usuario.id },
    });
    return { estado: "ENTREGADO" as const };
  });
}
