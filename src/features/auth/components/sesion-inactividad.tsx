// RNF-07: cierra la sesión tras N minutos sin uso. La última actividad se comparte
// entre pestañas (localStorage); el servidor además vence el token por su cuenta.
"use client";

import { useEffect } from "react";
import { signOut } from "next-auth/react";

const CLAVE = "reycal-ultima-actividad";
const EVENTOS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

function leer(): number {
  try {
    return Number(localStorage.getItem(CLAVE)) || Date.now();
  } catch {
    return Date.now();
  }
}

export function SesionInactividad({ minutos }: { minutos: number }) {
  useEffect(() => {
    const limite = minutos * 60_000;
    let ultima = Date.now();
    let cerrando = false;
    const registrar = () => {
      ultima = Date.now();
      try {
        localStorage.setItem(CLAVE, String(ultima));
      } catch {}
    };
    const revisar = () => {
      if (cerrando) return;
      const inactivo = Date.now() - Math.max(ultima, leer());
      if (inactivo >= limite) {
        cerrando = true;
        signOut({ callbackUrl: "/login?motivo=inactividad" });
      }
    };
    registrar();
    EVENTOS.forEach((e) => window.addEventListener(e, registrar, { passive: true }));
    document.addEventListener("visibilitychange", revisar);
    const intervalo = window.setInterval(revisar, Math.min(30_000, limite / 4));
    return () => {
      EVENTOS.forEach((e) => window.removeEventListener(e, registrar));
      document.removeEventListener("visibilitychange", revisar);
      window.clearInterval(intervalo);
    };
  }, [minutos]);
  return null;
}
