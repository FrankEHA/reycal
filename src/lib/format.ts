// Dinero en céntimos enteros (nunca punto flotante) y su presentación en soles.
// Prisma devuelve Decimal: se convierte desde su texto para no perder precisión.

const MONTO = /^(-)?(\d+)(?:\.(\d+))?$/;

/** Convierte un Decimal de Prisma, texto "22.50" o número a céntimos enteros. */
export function aCentimos(valor: { toString(): string } | string | number): number {
  if (typeof valor === "number") {
    if (!Number.isFinite(valor)) throw new Error("Monto inválido");
    return Math.round(valor * 100);
  }
  const texto = valor.toString().trim().replace(",", ".");
  const m = MONTO.exec(texto);
  if (!m) throw new Error("Monto inválido");
  const decimales = (m[3] ?? "").padEnd(3, "0");
  // Redondeo al céntimo más cercano usando el tercer decimal.
  let centimos = Number(m[2]) * 100 + Number(decimales.slice(0, 2));
  if (Number(decimales[2]) >= 5) centimos += 1;
  return m[1] ? -centimos : centimos;
}

/** Céntimos a texto con 2 decimales ("1320.00"), aceptado por Prisma Decimal. */
export function deCentimos(centimos: number): string {
  if (!Number.isInteger(centimos)) throw new Error("Céntimos inválidos");
  const signo = centimos < 0 ? "-" : "";
  const abs = Math.abs(centimos);
  return `${signo}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

const formatoSoles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Muestra céntimos como "S/ 1,320.00" (formato es-PE). */
export function soles(centimos: number): string {
  return formatoSoles.format(centimos / 100);
}

export { formatearFecha, formatearFechaHora } from "./fechas";
