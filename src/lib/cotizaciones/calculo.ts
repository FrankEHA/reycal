// Cálculo de cotizaciones en céntimos enteros (RF-03) y vigencia.

export type RangoDescuento = { cantidadMinima: number; porcentaje: number };
export type ItemCalculo = { cantidad: number; precioUnitarioCentimos: number };

/** Porcentaje del rango más alto cuya cantidad mínima se alcanza. */
export function porcentajeParaCantidad(
  cantidadTotal: number,
  rangos: RangoDescuento[],
): number {
  let porcentaje = 0;
  let mejorMinimo = -1;
  for (const r of rangos) {
    if (cantidadTotal >= r.cantidadMinima && r.cantidadMinima > mejorMinimo) {
      mejorMinimo = r.cantidadMinima;
      porcentaje = r.porcentaje;
    }
  }
  return porcentaje;
}

/**
 * Subtotal, porcentaje según la cantidad total, descuento y total, en céntimos.
 * Ej.: 60 × S/ 22,00 con {12→5 %, 50→10 %} → 132000, 10, 13200, 118800.
 */
export function calcularCotizacion(
  items: ItemCalculo[],
  rangosDescuento: RangoDescuento[],
): { subtotal: number; porcentaje: number; descuento: number; total: number } {
  for (const i of items) {
    if (!Number.isInteger(i.cantidad) || i.cantidad < 1)
      throw new Error("Cantidad inválida");
    if (!Number.isInteger(i.precioUnitarioCentimos) || i.precioUnitarioCentimos < 0)
      throw new Error("Precio inválido");
  }
  const subtotal = items.reduce(
    (s, i) => s + i.cantidad * i.precioUnitarioCentimos,
    0,
  );
  const cantidad = items.reduce((s, i) => s + i.cantidad, 0);
  const porcentaje = porcentajeParaCantidad(cantidad, rangosDescuento);
  const descuento = Math.round((subtotal * porcentaje) / 100);
  return { subtotal, porcentaje, descuento, total: subtotal - descuento };
}

/** Vencida si el último día de vigencia ya pasó (fechas aaaa-mm-dd en Lima). */
export function estaVencida(vigenteHasta: string, hoy: string): boolean {
  return vigenteHasta < hoy;
}

export type EstadoCotizacion = "PENDIENTE" | "ACEPTADA" | "CONVERTIDA" | "VENCIDA";

/** Estado a mostrar: una PENDIENTE o ACEPTADA fuera de vigencia se ve VENCIDA. */
export function estadoEfectivo(
  estado: EstadoCotizacion,
  vigenteHasta: string,
  hoy: string,
): EstadoCotizacion {
  if ((estado === "PENDIENTE" || estado === "ACEPTADA") && estaVencida(vigenteHasta, hoy))
    return "VENCIDA";
  return estado;
}
