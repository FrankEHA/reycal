// Registro de un pago del pedido (RF-06). El servidor valida monto, saldo y adelanto mínimo.
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { aCentimos, soles } from "@/lib/format";
import { requiereAutorizacion, validarPago, adelantoMinimo } from "@/lib/pagos/saldo";
import { Mensajes } from "@/features/usuarios/components/usuario-form";
import { registrarPagoAction } from "../actions";
import { AutorizacionAdmin, type Autorizacion } from "./autorizacion-admin";

const CONCEPTOS = [
  ["ADELANTO", "Adelanto"],
  ["PAGO_PARCIAL", "Pago parcial"],
  ["CANCELACION", "Cancelación"],
] as const;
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

export function PagoForm({
  pedidoId,
  total,
  saldo,
  esPrimerPago,
  porcentajeMinimo,
  hoy,
  esAdmin,
}: {
  pedidoId: number;
  total: number;
  saldo: number;
  esPrimerPago: boolean;
  porcentajeMinimo: number;
  hoy: string;
  esAdmin: boolean;
}) {
  const router = useRouter();
  const [monto, setMonto] = useState("");
  const [concepto, setConcepto] = useState<string>(esPrimerPago ? "ADELANTO" : "PAGO_PARCIAL");
  const [medio, setMedio] = useState("EFECTIVO");
  const [fecha, setFecha] = useState(hoy);
  const [observacion, setObservacion] = useState("");
  const [autorizacion, setAutorizacion] = useState<Autorizacion | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const [mensaje, setMensaje] = useState("");

  const c = centimos(monto);
  const necesitaAutorizacion =
    esPrimerPago && Number.isInteger(c) && c > 0 && c < saldo && requiereAutorizacion(c, total, porcentajeMinimo);

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMensaje("");
    const v = validarPago(c, saldo);
    if (!v.ok) return setErrores([v.error!]);
    if (necesitaAutorizacion && !autorizacion)
      return setErrores(["Este adelanto necesita la autorización de un administrador."]);
    setEnviando(true);
    setErrores([]);
    const r = await registrarPagoAction(pedidoId, {
      monto,
      concepto,
      medio,
      fecha,
      observacion,
      ...(necesitaAutorizacion && autorizacion ? { autorizacion } : {}),
    });
    setEnviando(false);
    if (!r.ok) return setErrores(r.errores.length ? r.errores : [r.error]);
    setMonto("");
    setObservacion("");
    setAutorizacion(null);
    setMensaje("Pago registrado.");
    router.refresh();
  }

  if (saldo <= 0) return <p className="ad-ok">El pedido está pagado. No hay saldo pendiente.</p>;

  return (
    <form className="ad-form" onSubmit={guardar}>
      <div className="ad-form-grid ad-form-grid-4">
        <label>
          Fecha
          <input type="date" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} required />
        </label>
        <label>
          Concepto
          <select value={concepto} onChange={(e) => setConcepto(e.target.value)}>
            {CONCEPTOS.map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label>
          Monto (S/)
          <input
            inputMode="decimal"
            value={monto}
            placeholder={(saldo / 100).toFixed(2)}
            onChange={(e) => {
              setMonto(e.target.value);
              setAutorizacion(null);
            }}
            required
          />
          <small className="ad-hint">
            Saldo: {soles(saldo)}{" "}
            <button
              type="button"
              className="ad-enlace-boton"
              onClick={() => {
                setMonto((saldo / 100).toFixed(2));
                setConcepto("CANCELACION");
              }}
            >
              Pagar todo
            </button>
          </small>
        </label>
        <label>
          Medio
          <select value={medio} onChange={(e) => setMedio(e.target.value)}>
            {MEDIOS.map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Observación (opcional)
        <input value={observacion} maxLength={300} onChange={(e) => setObservacion(e.target.value)} placeholder="N.° de operación, quién pagó…" />
      </label>
      {necesitaAutorizacion && (
        <AutorizacionAdmin
          mensaje={`El adelanto es menor al ${porcentajeMinimo} % del total (mínimo ${soles(adelantoMinimo(total, porcentajeMinimo))}). Requiere autorización de un administrador.`}
          esAdmin={esAdmin}
          valor={autorizacion}
          onChange={setAutorizacion}
        />
      )}
      <Mensajes errores={errores} mensaje={mensaje} />
      <div className="ad-form-actions">
        <button type="submit" className="ad-btn ad-btn-primary" disabled={enviando}>
          <Plus size={17} /> {enviando ? "Registrando…" : "Registrar pago"}
        </button>
      </div>
    </form>
  );
}
