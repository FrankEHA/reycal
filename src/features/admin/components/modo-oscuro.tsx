// Botón de modo oscuro del navbar: aplica el tema a todo el panel, navbar incluido.
// La preferencia se recuerda en este navegador.
"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const CLAVE = "reycal-admin-oscuro";

function aplicar(activo: boolean) {
  document.querySelector(".ad-tema")?.classList.toggle("ad-dark", activo);
}

export function ModoOscuroBoton() {
  // Se lee después de montar para que el HTML del servidor y del cliente coincidan.
  const [oscuro, setOscuro] = useState<boolean | null>(null);

  useEffect(() => {
    let guardado = false;
    try {
      guardado = localStorage.getItem(CLAVE) === "1";
    } catch {}
    aplicar(guardado);
    // Sincroniza el estado del botón con lo que ya se aplicó en el DOM.
    const id = requestAnimationFrame(() => setOscuro(guardado));
    return () => cancelAnimationFrame(id);
  }, []);

  function cambiar() {
    const nuevo = !oscuro;
    setOscuro(nuevo);
    aplicar(nuevo);
    try {
      localStorage.setItem(CLAVE, nuevo ? "1" : "0");
    } catch {}
  }

  return (
    <button
      type="button"
      className="rc-modo-oscuro"
      role="switch"
      aria-checked={!!oscuro}
      aria-label="Modo oscuro"
      title={oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      onClick={cambiar}
    >
      {oscuro ? <Sun size={18} /> : <Moon size={18} />}
      <span>{oscuro ? "Modo claro" : "Modo oscuro"}</span>
    </button>
  );
}
