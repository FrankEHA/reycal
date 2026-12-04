// Adelanto opcional al registrar un pedido o al convertir una cotización (RF-06).
"use client";

import { aCentimos, soles } from "@/lib/format";
import { adelantoMinimo, requiereAutorizacion } from "@/lib/pagos/saldo";
import { AutorizacionAdmin, type Autorizacion } from "./autorizacion-admin";

export type AdelantoForm = { monto: string; medio: string; autorizacion: Autorizacion | null };

const MEDIOS = [
  ["EFECTIVO", "Efectivo"],
  ["YAPE", "Yape"],
  ["PLIN", "Plin"],
  ["TRANSFERENCIA", "Transferencia"],
] as const;

function centimos(v: string) {
  try {
    return aCentimos(v || "0");
  } catch {
    return NaN;
  }
}

function necesitaAutorizacion(a: AdelantoForm, total: number, minimo: number) {
  const c = centimos(a.monto);
  return Number.isInteger(c) && c > 0 && c < total && requiereAutorizacion(c, total, minimo);
}

/** Mensaje de error si el adelanto no se puede enviar todavía; null si está bien o vacío. */
export function adelantoPendiente(a: AdelantoForm, total: number, minimo: number): string | null {
  if (!a.monto.trim()) return null;
  const c = centimos(a.monto);
  if (!Number.isInteger(c) || c <= 0) return "El adelanto debe ser mayor que S/ 0.00.";
  if (c > total) return "El adelanto no puede ser mayor que el total.";
  if (necesitaAutorizacion(a, total, minimo) && !a.autorizacion)
    return "El adelanto es menor al mínimo: necesita la autorización de un administrador.";
  return null;
}

/** Datos del adelanto para enviar al servidor, o undefined si está vacío. */
export function adelantoParaEnviar(a: AdelantoForm) {
  if (!a.monto.trim()) return undefined;
  return { monto: a.monto, medio: a.medio, ...(a.autorizacion ? { autorizacion: a.autorizacion } : {}) };
}

export function AdelantoCampos({
  valor,
  onChange,
  total,
  porcentajeMinimo,
  esAdmin,
}: {
  valor: AdelantoForm;
  onChange: (a: AdelantoForm) => void;
  total: number;
  porcentajeMinimo: number;
  esAdmin: boolean;
}) {
  return (
    <div className="ad-form">
      <div className="ad-form-grid">
        <label>
          Monto del adelanto (S/)
          <input
            inputMode="decimal"
            value={valor.monto}
            placeholder={total > 0 ? (adelantoMinimo(total, porcentajeMinimo) / 100).toFixed(2) : "0.00"}
            onChange={(e) => onChange({ ...valor, monto: e.target.value, autorizacion: null })}
          />
          <small className="ad-hint">
            Mínimo sugerido: {porcentajeMinimo} % ({soles(adelantoMinimo(total, porcentajeMinimo))}). Déjalo vacío si
            aún no paga.
          </small>
        </label>
        <label>
          Medio de pago
          <select value={valor.medio} onChange={(e) => onChange({ ...valor, medio: e.target.value })}>
            {MEDIOS.map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
      </div>
      {necesitaAutorizacion(valor, total, porcentajeMinimo) && (
        <AutorizacionAdmin
          mensaje={`El adelanto es menor al ${porcentajeMinimo} % del total. Requiere autorización de un administrador.`}
          esAdmin={esAdmin}
          valor={valor.autorizacion}
          onChange={(autorizacion) => onChange({ ...valor, autorizacion })}
        />
      )}
    </div>
  );
}
