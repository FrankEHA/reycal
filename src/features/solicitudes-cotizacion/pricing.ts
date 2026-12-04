// Cálculo entero en céntimos; el cliente nunca decide el importe guardado.
// El descuento sale de la misma tabla DescuentoVolumen que usan las cotizaciones.
import { prendas } from "@/features/sitio/catalogo";
import {
  porcentajeParaCantidad,
  type RangoDescuento,
} from "@/lib/cotizaciones/calculo";

export function calcularEstimado(
  slug: string,
  cantidad: number,
  rangos: RangoDescuento[],
) {
  const prenda = prendas.find((p) => p.slug === slug);
  if (
    !prenda ||
    !Number.isInteger(cantidad) ||
    cantidad < 1 ||
    cantidad > 10000
  )
    throw new Error("Cotización inválida");
  const precioBaseCentimos = Math.round(prenda.price * 100);
  const subtotalCentimos = precioBaseCentimos * cantidad;
  const descuentoPorcentaje = porcentajeParaCantidad(cantidad, rangos);
  const totalCentimos = Math.round(
    (subtotalCentimos * (100 - descuentoPorcentaje)) / 100,
  );
  return {
    precioBaseCentimos,
    subtotalCentimos,
    descuentoPorcentaje,
    totalCentimos,
  };
}
export function moneda(centimos: number) {
  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
  }).format(centimos / 100);
}
export function codigoSolicitud(id: number) {
  return `SC-${String(id).padStart(6, "0")}`;
}

/** Texto del descuento para el formulario público según los rangos vigentes. */
export function textoDescuento(rangos: RangoDescuento[], porcentaje: number) {
  if (!rangos.length) return "Precio referencial sin descuento por volumen";
  const lista = [...rangos]
    .sort((a, b) => a.cantidadMinima - b.cantidadMinima)
    .map((r) => `${r.porcentaje} % desde ${r.cantidadMinima}`)
    .join(" · ");
  return porcentaje
    ? `Incluye ${porcentaje} % de descuento por volumen (${lista})`
    : `Descuento por volumen: ${lista} prendas`;
}
