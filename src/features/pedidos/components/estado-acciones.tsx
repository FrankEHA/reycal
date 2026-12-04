// Botones de cambio de estado (RF-04): solo transiciones permitidas; el servidor valida.
// En almacén → Entregado se hace con el registro de entrega (RF-08).
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, PackageCheck, RotateCcw } from "lucide-react";
import { ETIQUETA_ESTADO, TRANSICIONES, type EstadoPedido } from "@/lib/pedidos/estados";
import { RegistrarEntrega } from "@/features/almacen/components/entrega-form";
import { cambiarEstadoAction } from "../actions";

export function EstadoAcciones({
  pedidoId,
  numero,
  estado,
  puedeMover,
  entrega,
  compacto = false,
}: {
  pedidoId: number;
  numero: string;
  estado: EstadoPedido;
  puedeMover: boolean;
  /** null si el rol no registra entregas; habilitado según el saldo. */
  entrega: { habilitado: boolean } | null;
  compacto?: boolean;
}) {
  const router = useRouter();
  const [pendiente, startTransition] = useTransition();
  const [error, setError] = useState("");
  const destinos = puedeMover ? TRANSICIONES[estado] : [];

  function mover(hacia: EstadoPedido) {
    setError("");
    startTransition(async () => {
      const r = await cambiarEstadoAction(pedidoId, hacia);
      if (!r.ok) setError(r.error);
      else router.refresh();
    });
  }

  const enAlmacen = estado === "EN_ALMACEN";
  if (!destinos.length && !enAlmacen) return null;
  return (
    <div className={compacto ? "ad-job-actions" : "ad-estado-acciones"}>
      {destinos.map((hacia) => {
        const retrocede = estado === "CONTROL_CALIDAD" && hacia === "EN_CONFECCION";
        return (
          <button
            key={hacia}
            type="button"
            className={`ad-btn ad-btn-sm ${retrocede ? "ad-btn-ghost" : "ad-btn-primary"}`}
            disabled={pendiente}
            onClick={() => mover(hacia)}
            title={retrocede ? "No pasó el control de calidad: volver a confección" : undefined}
          >
            {retrocede ? <RotateCcw size={14} /> : <ArrowRight size={14} />}
            {retrocede ? (compacto ? "Corregir" : "Volver a confección") : ETIQUETA_ESTADO[hacia]}
          </button>
        );
      })}
      {enAlmacen &&
        (entrega ? (
          <RegistrarEntrega pedidoId={pedidoId} numero={numero} habilitado={entrega.habilitado} compacto={compacto} />
        ) : (
          <button type="button" className="ad-btn ad-btn-sm" disabled title="La entrega la registra atención o administración">
            <PackageCheck size={14} /> Entrega: la registra atención
          </button>
        ))}
      {error && (
        <p className="ad-errores" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
