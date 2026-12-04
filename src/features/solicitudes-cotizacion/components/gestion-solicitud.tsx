// Cambios privados confirmados por el servidor antes de abrir WhatsApp o actualizar la vista.
"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { estados } from "../schemas";

export function GestionSolicitud({
  id,
  estado,
  initialNotes,
}: {
  id: number;
  estado: (typeof estados)[number];
  initialNotes: string;
}) {
  const router = useRouter();
  const [notes, setNotes] = useState(initialNotes),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const closed = estado === "CONVERTIDA" || estado === "DESCARTADA";
  async function update(
    accion: "CONTACTAR" | "CONVERTIR" | "DESCARTAR" | "NOTAS",
  ) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/panel/solicitudes-cotizacion/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accion,
          ...(accion === "NOTAS" ? { notasInternas: notes } : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.error || "No se pudo guardar el cambio");
        return;
      }
      setMessage("Cambio guardado");
      router.refresh();
      if (accion === "CONTACTAR" && result.whatsappUrl)
        window.location.assign(result.whatsappUrl);
    } catch {
      setMessage("No se pudo conectar. Inténtalo nuevamente.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ad-form">
      <div className="ad-form-actions ad-form-actions-start">
        <button
          type="button"
          className="ad-btn ad-btn-primary"
          disabled={busy || closed}
          onClick={() => update("CONTACTAR")}
        >
          Escribir por WhatsApp
        </button>
        <button
          type="button"
          className="ad-btn ad-btn-danger"
          disabled={busy || closed}
          onClick={() => update("DESCARTAR")}
        >
          Descartar
        </button>
      </div>
      <p className="ad-hint">
        Al crear la cotización desde esta solicitud, queda marcada como cotizada automáticamente.
      </p>
      <form
        className="ad-form"
        onSubmit={(event) => {
          event.preventDefault();
          update("NOTAS");
        }}
      >
        <label htmlFor="internal-notes">
          Notas internas
          <textarea
            id="internal-notes"
            value={notes}
            maxLength={5000}
            rows={5}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
        <div className="ad-form-actions ad-form-actions-start">
          <button type="submit" className="ad-btn" disabled={busy}>
            Guardar notas
          </button>
        </div>
      </form>
      {message && (
        <p role="status" className="ad-ok">
          {message}
        </p>
      )}
    </div>
  );
}
