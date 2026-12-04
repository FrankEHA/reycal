// Historial de pagos del pedido; solo un ADMIN puede anular, indicando el motivo.
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban } from "lucide-react";
import { soles } from "@/lib/format";
import { formatearFecha } from "@/lib/fechas";
import { Dialogo } from "@/features/admin/components/dialogo";
import { Mensajes } from "@/features/usuarios/components/usuario-form";
import type { PagosPedido } from "../servicio";
import { anularPagoAction } from "../actions";

const CONCEPTO = { ADELANTO: "Adelanto", PAGO_PARCIAL: "Pago parcial", CANCELACION: "Cancelación" } as const;
const MEDIO = { EFECTIVO: "Efectivo", YAPE: "Yape", PLIN: "Plin", TRANSFERENCIA: "Transferencia" } as const;

export function PagosTable({
  pedidoId,
  pagos,
  puedeAnular,
}: {
  pedidoId: number;
  pagos: PagosPedido["pagos"];
  puedeAnular: boolean;
}) {
  const router = useRouter();
  const [anulando, setAnulando] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");
  const [errores, setErrores] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);

  async function anular() {
    if (anulando == null) return;
    setEnviando(true);
    const r = await anularPagoAction(anulando, pedidoId, motivo);
    setEnviando(false);
    if (!r.ok) return setErrores(r.errores.length ? r.errores : [r.error]);
    setAnulando(null);
    setMotivo("");
    router.refresh();
  }

  if (!pagos.length) return <p className="ad-empty">Todavía no hay pagos registrados.</p>;
  return (
    <>
      <div className="ad-table-wrap">
        <table className="ad-table ad-table-compact">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Concepto</th>
              <th>Monto</th>
              <th>Medio</th>
              <th>Registró</th>
              {puedeAnular && (
                <th>
                  <span className="rc-sr-only">Anular</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {pagos.map((p) => (
              <tr key={p.id} className={p.anulado ? "ad-fila-anulada" : ""}>
                <td className="ad-nowrap">{formatearFecha(p.fecha)}</td>
                <td>
                  {CONCEPTO[p.concepto]}
                  {p.autorizadoPor && <small className="ad-block ad-muted">Autorizó: {p.autorizadoPor}</small>}
                  {p.anulado && (
                    <small className="ad-block ad-anulado">
                      Anulado por {p.anuladoPor}: {p.motivoAnulacion}
                    </small>
                  )}
                </td>
                <td className="ad-nowrap">
                  <strong>{soles(p.montoCentimos)}</strong>
                </td>
                <td>{MEDIO[p.medio]}</td>
                <td className="ad-muted">{p.registradoPor}</td>
                {puedeAnular && (
                  <td>
                    {!p.anulado && (
                      <button
                        type="button"
                        className="ad-btn ad-btn-sm ad-btn-ghost ad-btn-danger"
                        onClick={() => {
                          setErrores([]);
                          setAnulando(p.id);
                        }}
                      >
                        <Ban size={14} /> Anular
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialogo titulo="Anular pago" abierto={anulando != null} onCerrar={() => setAnulando(null)}>
        <div className="ad-form">
          <p className="ad-muted">El pago no se borra: queda anulado con tu usuario y el motivo, y el saldo se recalcula.</p>
          <label>
            Motivo de la anulación
            <textarea rows={3} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </label>
          <Mensajes errores={errores} />
          <div className="ad-form-actions">
            <button type="button" className="ad-btn" onClick={() => setAnulando(null)}>
              Cancelar
            </button>
            <button type="button" className="ad-btn ad-btn-primary" disabled={enviando} onClick={anular}>
              <Ban size={16} /> {enviando ? "Anulando…" : "Anular pago"}
            </button>
          </div>
        </div>
      </Dialogo>
    </>
  );
}
