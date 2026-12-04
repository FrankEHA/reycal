// Correlativo de pedidos y cotizaciones: "0127" → "0128"; sin anterior → "0001".
// Pasado 9999 sigue creciendo ("10000"); el orden se resuelve por longitud y valor.

export function generarNumero(ultimo: string | null): string {
  if (ultimo === null) return "0001";
  if (!/^\d+$/.test(ultimo)) throw new Error(`Número anterior inválido: ${ultimo}`);
  return String(Number(ultimo) + 1).padStart(4, "0");
}
