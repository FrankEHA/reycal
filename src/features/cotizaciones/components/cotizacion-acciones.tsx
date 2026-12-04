// Aceptar o convertir en pedido una cotización vigente (pide la fecha de entrega).
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, PackagePlus } from "lucide-react";
import { formatearFecha } from "@/lib/fechas";
import { Dialogo } from "@/features/admin/components/dialogo";
import { Mensajes } from "@/features/usuarios/components/usuario-form";
import { aceptarCotizacionAction, convertirCotizacionAction } from "../actions";
import {
  AdelantoCampos,
  adelantoParaEnviar,
  adelantoPendiente,
  type AdelantoForm,
} from "@/features/pagos/components/adelanto-campos";

export function CotizacionAcciones({
  id,
  estado,
  hoy,
  puedeConvertir,
  total,
  adelantoConfig,
}: {
  id: number;
  estado: string;
  hoy: string;
  puedeConvertir: boolean;
  total: number;
  /** Solo si el rol puede registrar pagos. */
  adelantoConfig?: { porcentajeMinimo: number; esAdmin: boolean };
}) {
  const router = useRouter();
  const [pendiente, start] = useTransition();
  const [abierto, setAbierto] = useState(false);
  const [fecha, setFecha] = useState("");
  const [errores, setErrores] = useState<string[]>([]);
  const [adelanto, setAdelanto] = useState<AdelantoForm>({ monto: "", medio: "EFECTIVO", autorizacion: null });

  const aceptar = () =>
    start(async () => {
      const r = await aceptarCotizacionAction(id);
      if (!r.ok) setErrores([r.error]);
      else router.refresh();
    });

  const convertir = () => {
    if (!fecha) return setErrores(["Indica la fecha de entrega."]);
    if (fecha < hoy) return setErrores(["La fecha de entrega no puede ser anterior a hoy."]);
    const errAdelanto = adelantoConfig ? adelantoPendiente(adelanto, total, adelantoConfig.porcentajeMinimo) : null;
    if (errAdelanto) return setErrores([errAdelanto]);
    start(async () => {
      const r = await convertirCotizacionAction(id, fecha, adelantoConfig ? adelantoParaEnviar(adelanto) : undefined);
      if (!r.ok) return setErrores(r.errores.length ? r.errores : [r.error]);
      router.push(`/panel/pedidos/${r.datos.id}?nuevo=1`);
    });
  };

  return (
    <div className="ad-head-actions">
      {estado === "PENDIENTE" && (
        <button type="button" className="ad-btn" disabled={pendiente} onClick={aceptar}>
          <Check size={17} /> Marcar como aceptada
        </button>
      )}
      {puedeConvertir && (
        <button
          type="button"
          className="ad-btn ad-btn-primary"
          disabled={pendiente}
          onClick={() => {
            setErrores([]);
            setAbierto(true);
          }}
        >
          <PackagePlus size={17} /> Convertir en pedido
        </button>
      )}
      {!abierto && <Mensajes errores={errores} />}
      <Dialogo titulo="Convertir en pedido" abierto={abierto} onCerrar={() => setAbierto(false)}>
        <div className="ad-form">
          <p className="ad-muted">
            Se creará un pedido REGISTRADO con las mismas prendas, cantidades y precios. Después podrás cargar la
            lista de tallas.
          </p>
          <label>
            Fecha de entrega
            <input type="date" min={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} required />
            {fecha && <small className="ad-hint">{formatearFecha(fecha)}</small>}
          </label>
          {adelantoConfig && (
            <>
              <h3 className="ad-subtitulo">Adelanto (opcional)</h3>
              <AdelantoCampos
                valor={adelanto}
                onChange={setAdelanto}
                total={total}
                porcentajeMinimo={adelantoConfig.porcentajeMinimo}
                esAdmin={adelantoConfig.esAdmin}
              />
            </>
          )}
          <Mensajes errores={errores} />
          <div className="ad-form-actions">
            <button type="button" className="ad-btn" onClick={() => setAbierto(false)}>
              Cancelar
            </button>
            <button type="button" className="ad-btn ad-btn-primary" disabled={pendiente} onClick={convertir}>
              <PackagePlus size={17} /> {pendiente ? "Creando pedido…" : "Crear pedido"}
            </button>
          </div>
        </div>
      </Dialogo>
    </div>
  );
}
