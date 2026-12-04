// Cálculos de reportes (RF-09). Las pantallas y las descargas usan estas mismas
// fórmulas; el servicio obtiene los agregados desde la base de datos.

/** Suma en céntimos de los pagos no anulados con fecha dentro de [desde, hasta] (aaaa-mm-dd). */
export function calcularIngresos(
  pagos: { monto: number; fecha: string; anulado: boolean }[],
  desde: string,
  hasta: string,
): number {
  return pagos
    .filter((p) => !p.anulado && p.fecha >= desde && p.fecha <= hasta)
    .reduce((s, p) => s + p.monto, 0);
}

/** Porcentaje entero de a·100/b; 0 si no hay base. */
export function porcentaje(parte: number, total: number): number {
  return total > 0 ? Math.round((parte * 100) / total) : 0;
}

/** Entregados a tiempo: entregados en o antes de su fecha de entrega (fechas aaaa-mm-dd en Lima). */
export function porcentajeATiempo(
  pedidosEntregados: { fechaEntrega: string; entregadoEl: string }[],
): number {
  const aTiempo = pedidosEntregados.filter((p) => p.entregadoEl <= p.fechaEntrega).length;
  return porcentaje(aTiempo, pedidosEntregados.length);
}
