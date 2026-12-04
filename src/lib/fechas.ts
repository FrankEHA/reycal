// Fechas de calendario como texto ISO (aaaa-mm-dd) calculadas en America/Lima.
// Trabajar con texto evita desfases de zona horaria al comparar días.

export const ZONA_HORARIA = "America/Lima";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Día actual en Lima, en formato aaaa-mm-dd. */
export function hoyLima(ahora = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(ahora);
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)!.value;
  return `${valor("year")}-${valor("month")}-${valor("day")}`;
}

/** true si el texto es una fecha de calendario real (rechaza 2026-02-30). */
export function esFechaIso(valor: unknown): valor is string {
  if (typeof valor !== "string" || !ISO.test(valor)) return false;
  const fecha = new Date(`${valor}T00:00:00Z`);
  return (
    Number.isFinite(fecha.getTime()) &&
    fecha.toISOString().slice(0, 10) === valor
  );
}

/** Convierte un campo @db.Date de Prisma (medianoche UTC) a aaaa-mm-dd. */
export function isoDeFecha(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}

/** Convierte aaaa-mm-dd al Date que Prisma espera para @db.Date. */
export function fechaDeIso(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function sumarDias(iso: string, dias: number): string {
  const fecha = fechaDeIso(iso);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return isoDeFecha(fecha);
}

/** Días de calendario desde `desde` hasta `hasta` (negativo si ya pasó). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round(
    (fechaDeIso(hasta).getTime() - fechaDeIso(desde).getTime()) / 86_400_000,
  );
}

/** dd/mm/aaaa a partir de aaaa-mm-dd o de un campo @db.Date. */
export function formatearFecha(valor: string | Date): string {
  const iso = typeof valor === "string" ? valor : isoDeFecha(valor);
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

/** dd/mm/aaaa hh:mm en hora de Lima, para marcas de tiempo (historial). */
export function formatearFechaHora(fecha: Date): string {
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONA_HORARIA,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(fecha);
  const v = (tipo: string) => partes.find((p) => p.type === tipo)!.value;
  return `${v("day")}/${v("month")}/${v("year")} ${v("hour")}:${v("minute")}`;
}
