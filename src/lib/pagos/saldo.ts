// Saldo y reglas de pago (RF-06, HU-07). Montos en céntimos enteros.
// Es la única fuente del cálculo de saldo: la usan todas las pantallas y reportes.

export type EstadoPago = "PENDIENTE" | "PAGADO";

/** pagado = suma de pagos no anulados; saldo = total − pagado; porcentaje pagado (0–100). */
export function calcularSaldo(
  total: number,
  pagos: number[],
): { pagado: number; saldo: number; porcentaje: number } {
  const pagado = pagos.reduce((s, p) => s + p, 0);
  const saldo = total - pagado;
  const porcentaje =
    total <= 0 ? 100 : saldo <= 0 ? 100 : Math.floor((pagado * 100) / total);
  return { pagado, saldo, porcentaje };
}

export function estadoPago(saldo: number): EstadoPago {
  return saldo > 0 ? "PENDIENTE" : "PAGADO";
}

/** Rechaza montos de 0, negativos, no enteros o mayores que el saldo pendiente. */
export function validarPago(monto: number, saldo: number): { ok: boolean; error?: string } {
  if (!Number.isInteger(monto) || monto <= 0)
    return { ok: false, error: "El monto debe ser mayor que S/ 0.00." };
  if (saldo <= 0) return { ok: false, error: "El pedido ya está pagado." };
  if (monto > saldo)
    return {
      ok: false,
      error: `El monto no puede ser mayor que el saldo pendiente (S/ ${(saldo / 100).toFixed(2)}).`,
    };
  return { ok: true };
}

/** El primer pago (adelanto) por debajo del porcentaje mínimo requiere autorización de un ADMIN. */
export function requiereAutorizacion(adelanto: number, total: number, porcentajeMinimo: number): boolean {
  return adelanto * 100 < total * porcentajeMinimo;
}

/** Monto mínimo del adelanto, en céntimos (redondeado hacia arriba). */
export function adelantoMinimo(total: number, porcentajeMinimo: number): number {
  return Math.ceil((total * porcentajeMinimo) / 100);
}
