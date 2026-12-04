// Botón Avisar (RF-08): abre WhatsApp con el mensaje escrito y registra el aviso.
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { registrarAvisoAction } from "../actions";

export function AvisoWhatsappButton({ pedidoId, enlace }: { pedidoId: number; enlace: string | null }) {
  const router = useRouter();
  const [error, setError] = useState("");
  if (!enlace)
    return (
      <span className="ad-entrega-bloqueada">
        <button type="button" className="ad-btn ad-btn-sm" disabled title="El cliente no tiene teléfono registrado">
          <MessageCircle size={14} /> Avisar
        </button>
        <small>El cliente no tiene teléfono registrado</small>
      </span>
    );
  return (
    <>
      {/* Enlace real (no window.open tras await) para que el navegador no lo bloquee. */}
      <a
        href={enlace}
        target="_blank"
        rel="noopener noreferrer"
        className="ad-btn ad-btn-sm ad-btn-wa"
        onClick={() => {
          registrarAvisoAction(pedidoId).then((r) => {
            if (!r.ok) setError(r.error);
            else router.refresh();
          });
        }}
      >
        <MessageCircle size={14} /> Avisar
      </a>
      {error && <small className="ad-anulado">{error}</small>}
    </>
  );
}
