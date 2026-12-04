// Reportes (RF-09, solo ADMIN). Todo se calcula en PostgreSQL con agregados; la
// pantalla, el Excel y el PDF usan esta misma función, así los totales coinciden.
import { aCentimos } from "@/lib/format";
import { esFechaIso, fechaDeIso, hoyLima, isoDeFecha, sumarDias } from "@/lib/fechas";
import { calcularSaldo, estadoPago } from "@/lib/pagos/saldo";
import { porcentaje } from "@/lib/reportes/calculos";
import { ESTADOS_PEDIDO, type EstadoPedido } from "@/lib/pedidos/estados";
import { errorValidacion, exigirPermiso, type Db, type UsuarioSesion } from "@/lib/servicio";

/** Lima no tiene horario de verano: medianoche local = 05:00 UTC. */
const inicioDiaLima = (iso: string) => new Date(`${iso}T05:00:00Z`);

/** Periodo por defecto: el mes actual en Lima. */
export function periodoPorDefecto(hoy = hoyLima()) {
  const [a, m] = hoy.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return { desde: `${hoy.slice(0, 7)}-01`, hasta: `${hoy.slice(0, 7)}-${String(ultimo).padStart(2, "0")}` };
}

export function normalizarPeriodo(desde?: string, hasta?: string, hoy = hoyLima()) {
  const def = periodoPorDefecto(hoy);
  const d = esFechaIso(desde) ? desde : def.desde;
  const h = esFechaIso(hasta) ? hasta : def.hasta;
  if (d > h) throw errorValidacion(["La fecha inicial no puede ser posterior a la final."]);
  if (fechaDeIso(h).getTime() - fechaDeIso(d).getTime() > 366 * 86_400_000)
    throw errorValidacion(["El periodo máximo es de un año."]);
  return { desde: d, hasta: h };
}

export const MAX_FILAS_SALDOS = 300;

export async function obtenerReporte(
  db: Db,
  usuario: UsuarioSesion,
  periodo: { desde?: string; hasta?: string },
  hoy = hoyLima(),
) {
  exigirPermiso(usuario, "reportes");
  const { desde, hasta } = normalizarPeriodo(periodo.desde, periodo.hasta, hoy);
  const creadoEn = { gte: inicioDiaLima(desde), lt: inicioDiaLima(sumarDias(hasta, 1)) };
  const fechaPago = { gte: fechaDeIso(desde), lte: fechaDeIso(hasta) };

  const [pedidosPeriodo, porEstado, ingresos, semanas, saldoTotal, saldos, entregas] = await Promise.all([
    db.pedido.count({ where: { creadoEn } }),
    db.pedido.groupBy({ by: ["estado"], where: { creadoEn }, _count: { _all: true } }),
    db.pago.aggregate({ where: { anulado: false, fecha: fechaPago }, _sum: { monto: true }, _count: { _all: true } }),
    db.$queryRaw<{ semana: Date; total: string }[]>`
      SELECT date_trunc('week', "fecha")::date AS semana, SUM("monto")::text AS total
      FROM "Pago"
      WHERE NOT "anulado" AND "fecha" BETWEEN ${fechaDeIso(desde)}::date AND ${fechaDeIso(hasta)}::date
      GROUP BY 1 ORDER BY 1`,
    // Saldos pendientes al día de hoy: pedidos (entregados o no) cuyo saldo es mayor que 0.
    db.$queryRaw<{ total: string | null; cantidad: number }[]>`
      SELECT SUM(p."total" - COALESCE(g.pagado, 0))::text AS total, COUNT(*)::int AS cantidad
      FROM "Pedido" p
      LEFT JOIN (SELECT "pedidoId", SUM("monto") AS pagado FROM "Pago" WHERE NOT "anulado" GROUP BY 1) g
        ON g."pedidoId" = p."id"
      WHERE p."total" - COALESCE(g.pagado, 0) > 0`,
    db.$queryRaw<
      { id: number; numero: string; cliente: string; telefono: string | null; fechaEntrega: Date; estado: EstadoPedido; total: string; pagado: string }[]
    >`
      SELECT p."id", p."numero", c."nombre" AS cliente, c."telefono", p."fechaEntrega", p."estado",
             p."total"::text AS total, COALESCE(g.pagado, 0)::text AS pagado
      FROM "Pedido" p
      JOIN "Cliente" c ON c."id" = p."clienteId"
      LEFT JOIN (SELECT "pedidoId", SUM("monto") AS pagado FROM "Pago" WHERE NOT "anulado" GROUP BY 1) g
        ON g."pedidoId" = p."id"
      WHERE p."total" - COALESCE(g.pagado, 0) > 0
      ORDER BY p."fechaEntrega" ASC, p."id" ASC
      LIMIT ${MAX_FILAS_SALDOS}`,
    // Entregas del periodo y cuántas fueron a tiempo (día de entrega en Lima ≤ fecha comprometida).
    db.$queryRaw<{ total: number; a_tiempo: number }[]>`
      SELECT COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE (e."creadoEn" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Lima')::date <= p."fechaEntrega")::int AS a_tiempo
      FROM "Entrega" e JOIN "Pedido" p ON p."id" = e."pedidoId"
      WHERE e."creadoEn" >= ${inicioDiaLima(desde)} AND e."creadoEn" < ${inicioDiaLima(sumarDias(hasta, 1))}`,
  ]);

  const conteo = Object.fromEntries(porEstado.map((g) => [g.estado, g._count._all])) as Partial<Record<EstadoPedido, number>>;
  const entregados = entregas[0] ?? { total: 0, a_tiempo: 0 };
  return {
    desde,
    hasta,
    generadoEl: new Date(),
    indicadores: {
      pedidos: pedidosPeriodo,
      ingresosCentimos: ingresos._sum.monto ? aCentimos(ingresos._sum.monto) : 0,
      pagos: ingresos._count._all,
      saldosPendientesCentimos: saldoTotal[0]?.total ? aCentimos(saldoTotal[0].total) : 0,
      pedidosConSaldo: saldoTotal[0]?.cantidad ?? 0,
      entregados: entregados.total,
      entregadosATiempo: entregados.a_tiempo,
      porcentajeATiempo: porcentaje(entregados.a_tiempo, entregados.total),
    },
    porEstado: ESTADOS_PEDIDO.map((estado) => ({ estado, cantidad: conteo[estado] ?? 0 })),
    ingresosPorSemana: semanas.map((s) => ({ semana: isoDeFecha(s.semana), centimos: aCentimos(s.total) })),
    saldos: saldos.map((f) => {
      const total = aCentimos(f.total);
      const { saldo } = calcularSaldo(total, [aCentimos(f.pagado)]);
      return {
        id: f.id,
        numero: f.numero,
        cliente: f.cliente,
        fechaEntrega: isoDeFecha(f.fechaEntrega),
        estado: f.estado,
        totalCentimos: total,
        saldoCentimos: saldo,
        estadoPago: estadoPago(saldo),
      };
    }),
  };
}
export type Reporte = Awaited<ReturnType<typeof obtenerReporte>>;
