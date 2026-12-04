// Pagos del pedido (RF-06, HU-07): adelantos, pagos parciales y cancelación.
// Los pagos no se borran (solo ADMIN los anula). El taller no accede a nada de esto.
import { compare } from "bcryptjs";
import { z } from "zod";
import { aCentimos, deCentimos } from "@/lib/format";
import { esFechaIso, fechaDeIso, hoyLima, isoDeFecha } from "@/lib/fechas";
import {
  adelantoMinimo,
  calcularSaldo,
  estadoPago,
  requiereAutorizacion,
  validarPago,
} from "@/lib/pagos/saldo";
import {
  ErrorServicio,
  errorValidacion,
  exigirPermiso,
  type Db,
  type Tx,
  type UsuarioSesion,
} from "@/lib/servicio";

export const CONCEPTOS = ["ADELANTO", "PAGO_PARCIAL", "CANCELACION"] as const;
export const MEDIOS = ["EFECTIVO", "YAPE", "PLIN", "TRANSFERENCIA"] as const;
export const ETIQUETA_CONCEPTO = { ADELANTO: "Adelanto", PAGO_PARCIAL: "Pago parcial", CANCELACION: "Cancelación" } as const;
export const ETIQUETA_MEDIO = { EFECTIVO: "Efectivo", YAPE: "Yape", PLIN: "Plin", TRANSFERENCIA: "Transferencia" } as const;
export const ADELANTO_MINIMO_POR_DEFECTO = 40;

const autorizacionSchema = z
  .union([
    z.object({ confirmar: z.literal(true) }),
    z.object({ email: z.string().trim().toLowerCase().max(254), password: z.string().max(128) }),
  ])
  .optional();

export const pagoSchema = z.object({
  monto: z.union([z.string(), z.number()]).transform((v, ctx) => {
    try {
      return aCentimos(v === "" ? "0" : v);
    } catch {
      ctx.addIssue({ code: "custom", message: "Monto inválido." });
      return z.NEVER;
    }
  }),
  concepto: z.enum(CONCEPTOS, { error: "Elige el concepto del pago." }).optional(),
  medio: z.enum(MEDIOS, { error: "Elige el medio de pago." }),
  fecha: z.string().optional(),
  observacion: z.string().trim().max(300).optional().default(""),
  autorizacion: autorizacionSchema,
});
export type PagoInput = z.input<typeof pagoSchema>;

export async function obtenerAdelantoMinimo(db: Db | Tx): Promise<number> {
  const c = await db.configuracion.findUnique({
    where: { id: 1 },
    select: { adelantoMinimoPorcentaje: true },
  });
  return c?.adelantoMinimoPorcentaje ?? ADELANTO_MINIMO_POR_DEFECTO;
}

/** Pagado (céntimos, sin anulados) por pedido, en una sola consulta agregada. */
export async function pagadoPorPedido(db: Db | Tx, ids: number[]): Promise<Map<number, number>> {
  if (!ids.length) return new Map();
  const filas = await db.pago.groupBy({
    by: ["pedidoId"],
    where: { pedidoId: { in: ids }, anulado: false },
    _sum: { monto: true },
  });
  return new Map(filas.map((f) => [f.pedidoId, f._sum.monto ? aCentimos(f._sum.monto) : 0]));
}

async function verificarAutorizacion(
  tx: Tx,
  usuario: UsuarioSesion,
  autorizacion: z.infer<typeof autorizacionSchema>,
): Promise<string | null> {
  if (!autorizacion) return null;
  if ("confirmar" in autorizacion) return usuario.rol === "ADMIN" ? usuario.id : null;
  const admin = await tx.usuarioPersonal.findUnique({ where: { email: autorizacion.email } });
  const valido = await compare(
    autorizacion.password,
    admin?.passwordHash ?? "$2b$12$kCejLkyvYZ0YOD.tLSaS3OIk6tCcE1mDLJaImLeE54Zew5bWSWczu",
  );
  if (!admin || !valido || !admin.activo || admin.rol !== "ADMIN")
    throw new ErrorServicio("Usuario o contraseña de administrador incorrectos.", 403, undefined, "AUTORIZACION_INVALIDA");
  return admin.id;
}

/**
 * Registra un pago dentro de una transacción ya abierta. Bloquea la fila del pedido
 * para que dos pagos simultáneos no superen el saldo.
 */
export async function registrarPagoEnTx(
  tx: Tx,
  usuario: UsuarioSesion,
  pedidoId: number,
  raw: unknown,
  hoy = hoyLima(),
) {
  const r = pagoSchema.safeParse(raw);
  if (!r.success) throw errorValidacion(r.error.issues.map((i) => i.message));
  const d = r.data;
  const fecha = d.fecha || hoy;
  if (!esFechaIso(fecha)) throw errorValidacion(["La fecha del pago no es válida."]);
  if (fecha > hoy) throw errorValidacion(["La fecha del pago no puede ser posterior a hoy."]);

  const [pedido] = await tx.$queryRaw<{ total: string }[]>`
    SELECT "total"::text AS total FROM "Pedido" WHERE "id" = ${pedidoId} FOR UPDATE`;
  if (!pedido) throw new ErrorServicio("Pedido no encontrado.", 404);
  const total = aCentimos(pedido.total);
  const pagos = await tx.pago.findMany({
    where: { pedidoId, anulado: false },
    select: { monto: true },
  });
  const { saldo } = calcularSaldo(total, pagos.map((p) => aCentimos(p.monto)));
  const v = validarPago(d.monto, saldo);
  if (!v.ok) throw errorValidacion([v.error!]);

  const esPrimero = pagos.length === 0;
  let autorizadoPorId: string | null = null;
  if (esPrimero) {
    const minimo = await obtenerAdelantoMinimo(tx);
    // Si el adelanto cubre todo el pedido no hace falta autorización.
    if (d.monto < saldo && requiereAutorizacion(d.monto, total, minimo)) {
      autorizadoPorId = await verificarAutorizacion(tx, usuario, d.autorizacion);
      if (!autorizadoPorId)
        throw new ErrorServicio(
          `El adelanto es menor al ${minimo} % del total (mínimo S/ ${deCentimos(adelantoMinimo(total, minimo))}). Requiere autorización de un administrador.`,
          409,
          undefined,
          "REQUIERE_AUTORIZACION",
        );
    }
  }
  const concepto =
    d.concepto ?? (esPrimero ? "ADELANTO" : d.monto === saldo ? "CANCELACION" : "PAGO_PARCIAL");
  return tx.pago.create({
    data: {
      pedidoId,
      monto: deCentimos(d.monto),
      concepto,
      medio: d.medio,
      fecha: fechaDeIso(fecha),
      observacion: d.observacion,
      registradoPorId: usuario.id,
      autorizadoPorId,
    },
    select: { id: true },
  });
}

export async function registrarPago(
  db: Db,
  usuario: UsuarioSesion,
  pedidoId: number,
  raw: unknown,
  hoy = hoyLima(),
) {
  exigirPermiso(usuario, "pagos");
  return db.$transaction((tx) => registrarPagoEnTx(tx, usuario, pedidoId, raw, hoy));
}

export async function anularPago(db: Db, usuario: UsuarioSesion, pagoId: number, motivo: unknown) {
  exigirPermiso(usuario, "anularPagos");
  const texto = typeof motivo === "string" ? motivo.trim() : "";
  if (texto.length < 5) throw errorValidacion(["Indica el motivo de la anulación (mínimo 5 caracteres)."]);
  const r = await db.pago.updateMany({
    where: { id: pagoId, anulado: false },
    data: {
      anulado: true,
      motivoAnulacion: texto.slice(0, 300),
      anuladoPorId: usuario.id,
      anuladoEn: new Date(),
    },
  });
  if (!r.count) throw new ErrorServicio("El pago no existe o ya estaba anulado.", 409);
}

/** Resumen de pagos de un pedido para su pantalla (total, pagado, saldo e historial). */
export async function obtenerPagosPedido(db: Db, usuario: UsuarioSesion, pedidoId: number) {
  exigirPermiso(usuario, "pagos");
  const [pedido, pagos, minimo] = await Promise.all([
    db.pedido.findUnique({
      where: { id: pedidoId },
      select: { id: true, numero: true, total: true, estado: true, cliente: { select: { nombre: true } } },
    }),
    db.pago.findMany({
      where: { pedidoId },
      orderBy: [{ fecha: "asc" }, { id: "asc" }],
      select: {
        id: true,
        monto: true,
        concepto: true,
        medio: true,
        fecha: true,
        observacion: true,
        anulado: true,
        motivoAnulacion: true,
        anuladoEn: true,
        creadoEn: true,
        registradoPor: { select: { nombre: true } },
        autorizadoPor: { select: { nombre: true } },
        anuladoPor: { select: { nombre: true } },
      },
    }),
    obtenerAdelantoMinimo(db),
  ]);
  if (!pedido) return null;
  const total = aCentimos(pedido.total);
  const resumen = calcularSaldo(
    total,
    pagos.filter((p) => !p.anulado).map((p) => aCentimos(p.monto)),
  );
  return {
    pedido: { id: pedido.id, numero: pedido.numero, estado: pedido.estado, cliente: pedido.cliente.nombre },
    total,
    ...resumen,
    estadoPago: estadoPago(resumen.saldo),
    adelantoMinimoPorcentaje: minimo,
    esPrimerPago: !pagos.some((p) => !p.anulado),
    pagos: pagos.map((p) => ({
      id: p.id,
      montoCentimos: aCentimos(p.monto),
      concepto: p.concepto,
      medio: p.medio,
      fecha: isoDeFecha(p.fecha),
      observacion: p.observacion,
      anulado: p.anulado,
      motivoAnulacion: p.motivoAnulacion,
      registradoPor: p.registradoPor.nombre,
      autorizadoPor: p.autorizadoPor?.nombre ?? null,
      anuladoPor: p.anuladoPor?.nombre ?? null,
      creadoEn: p.creadoEn,
    })),
  };
}
export type PagosPedido = NonNullable<Awaited<ReturnType<typeof obtenerPagosPedido>>>;

export const POR_PAGINA_PAGOS = 20;

/** Pagos recientes de todos los pedidos (pantalla Pagos y caja). */
export async function listarPagos(
  db: Db,
  usuario: UsuarioSesion,
  { desde, hasta, pagina = 1 }: { desde?: string; hasta?: string; pagina?: number },
  hoy = hoyLima(),
) {
  exigirPermiso(usuario, "pagos");
  const d = esFechaIso(desde) ? desde : hoy;
  const h = esFechaIso(hasta) ? hasta : hoy;
  const where = { fecha: { gte: fechaDeIso(d), lte: fechaDeIso(h) } };
  const [filas, total, porMedio] = await Promise.all([
    db.pago.findMany({
      where,
      orderBy: [{ fecha: "desc" }, { id: "desc" }],
      take: POR_PAGINA_PAGOS,
      skip: (Math.max(1, pagina) - 1) * POR_PAGINA_PAGOS,
      select: {
        id: true,
        monto: true,
        concepto: true,
        medio: true,
        fecha: true,
        anulado: true,
        pedido: { select: { id: true, numero: true, cliente: { select: { nombre: true } } } },
        registradoPor: { select: { nombre: true } },
      },
    }),
    db.pago.count({ where }),
    db.pago.groupBy({ by: ["medio"], where: { ...where, anulado: false }, _sum: { monto: true }, _count: { _all: true } }),
  ]);
  return {
    desde: d,
    hasta: h,
    total,
    pagina: Math.max(1, pagina),
    paginas: Math.max(1, Math.ceil(total / POR_PAGINA_PAGOS)),
    porMedio: MEDIOS.map((m) => {
      const g = porMedio.find((x) => x.medio === m);
      return { medio: m, centimos: g?._sum.monto ? aCentimos(g._sum.monto) : 0, cantidad: g?._count._all ?? 0 };
    }),
    filas: filas.map((p) => ({
      id: p.id,
      montoCentimos: aCentimos(p.monto),
      concepto: p.concepto,
      medio: p.medio,
      fecha: isoDeFecha(p.fecha),
      anulado: p.anulado,
      pedidoId: p.pedido.id,
      numero: p.pedido.numero,
      cliente: p.pedido.cliente.nombre,
      registradoPor: p.registradoPor.nombre,
    })),
  };
}
