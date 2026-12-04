// Ventana modal accesible: se cierra con Escape o el botón, enfoca su contenido.
"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export function Dialogo({
  titulo,
  abierto,
  onCerrar,
  children,
}: {
  titulo: string;
  abierto: boolean;
  onCerrar: () => void;
  children: ReactNode;
}) {
  const caja = useRef<HTMLDivElement>(null);
  // onCerrar suele ser una función nueva en cada render (() => setAbierto(false)).
  // Se guarda en una referencia para que el efecto dependa solo de "abierto": antes
  // se volvía a ejecutar con cada tecla y devolvía el foco al primer botón, cortando
  // lo que se escribía en la fecha o en los montos.
  const cerrar = useRef(onCerrar);
  useEffect(() => {
    cerrar.current = onCerrar;
  });

  useEffect(() => {
    if (!abierto) return;
    const previo = document.activeElement as HTMLElement | null;
    // Al abrir, el foco va al primer campo (no al botón de cerrar).
    const campo =
      caja.current?.querySelector<HTMLElement>(".ad-dialog-head ~ * input, .ad-dialog-head ~ * select, .ad-dialog-head ~ * textarea") ??
      caja.current?.querySelector<HTMLElement>("button");
    campo?.focus();
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar.current();
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("keydown", tecla);
      previo?.focus();
    };
  }, [abierto]);

  if (!abierto) return null;
  // Se monta dentro del panel para heredar sus estilos (incluido el modo oscuro).
  const destino = document.querySelector(".ad-shell") ?? document.body;
  return createPortal(
    <div className="ad-dialog-fondo" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="ad-dialog" role="dialog" aria-modal="true" aria-label={titulo} ref={caja}>
        <div className="ad-dialog-head">
          <h2>{titulo}</h2>
          <button type="button" className="ad-wa ad-wa-gray" aria-label="Cerrar" onClick={onCerrar}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    destino,
  );
}
