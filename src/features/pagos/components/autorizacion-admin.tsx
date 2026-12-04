// Autorización de un ADMIN para un adelanto menor al mínimo: si quien registra es
// ADMIN basta una confirmación; si no, un administrador escribe su usuario y contraseña.
"use client";

import { ShieldCheck } from "lucide-react";

export type Autorizacion = { confirmar: true } | { email: string; password: string };

export function AutorizacionAdmin({
  mensaje,
  esAdmin,
  valor,
  onChange,
}: {
  mensaje: string;
  esAdmin: boolean;
  valor: Autorizacion | null;
  onChange: (a: Autorizacion | null) => void;
}) {
  const cred = valor && "email" in valor ? valor : { email: "", password: "" };
  return (
    <div className="ad-autorizacion" role="alert">
      <p>
        <ShieldCheck size={18} /> {mensaje}
      </p>
      {esAdmin ? (
        <label className="ad-check">
          <input
            type="checkbox"
            checked={!!valor && "confirmar" in valor}
            onChange={(e) => onChange(e.target.checked ? { confirmar: true } : null)}
          />
          Autorizo este adelanto como administrador
        </label>
      ) : (
        <div className="ad-form-grid">
          <label>
            Correo del administrador
            <input
              type="email"
              autoComplete="off"
              value={cred.email}
              onChange={(e) => onChange({ ...cred, email: e.target.value })}
            />
          </label>
          <label>
            Contraseña del administrador
            <input
              type="password"
              autoComplete="off"
              value={cred.password}
              onChange={(e) => onChange({ ...cred, password: e.target.value })}
            />
          </label>
        </div>
      )}
    </div>
  );
}
