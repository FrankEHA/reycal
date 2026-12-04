// Formulario de cliente (RF-01). Se usa en su página y en el alta rápida del pedido.
"use client";

import { useState } from "react";
import { Save, UserPlus } from "lucide-react";
import { Mensajes } from "@/features/usuarios/components/usuario-form";
import { actualizarClienteAction, crearClienteAction } from "../actions";

export type ClienteDatos = {
  tipo: "INDIVIDUAL" | "INSTITUCIONAL";
  nombre: string;
  documento?: string | null;
  telefono?: string | null;
  email?: string | null;
  direccion?: string | null;
};

export type ClienteOpcion = {
  id: number;
  nombre: string;
  documento: string | null;
  tipo: "INDIVIDUAL" | "INSTITUCIONAL";
  telefono: string | null;
};

export function ClienteForm({
  id,
  inicial,
  compacto = false,
  onGuardado,
}: {
  id?: number;
  inicial?: Partial<ClienteDatos>;
  compacto?: boolean;
  onGuardado?: (cliente: ClienteOpcion | null) => void;
}) {
  const [tipo, setTipo] = useState(inicial?.tipo ?? "INDIVIDUAL");
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const [mensaje, setMensaje] = useState("");

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    e.stopPropagation(); // puede estar dentro del formulario del pedido
    const f = new FormData(e.currentTarget);
    const datos = Object.fromEntries(
      ["tipo", "nombre", "documento", "telefono", "email", "direccion"].map((k) => [k, String(f.get(k) ?? "")]),
    );
    setEnviando(true);
    setErrores([]);
    setMensaje("");
    const r = id ? await actualizarClienteAction(id, datos) : await crearClienteAction(datos);
    setEnviando(false);
    if (!r.ok) return setErrores(r.errores.length ? r.errores : [r.error]);
    if (id) setMensaje("Cliente actualizado.");
    onGuardado?.(r.datos);
  }

  const institucional = tipo === "INSTITUCIONAL";
  return (
    <form className="ad-form" onSubmit={guardar}>
      <div className="ad-form-grid">
        <label>
          Tipo de cliente
          <select
            name="tipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as ClienteDatos["tipo"])}
          >
            <option value="INDIVIDUAL">Persona (individual)</option>
            <option value="INSTITUCIONAL">Institución, colegio o equipo</option>
          </select>
        </label>
        <label>
          {institucional ? "Razón social o nombre" : "Nombre completo"}
          <input name="nombre" required minLength={2} maxLength={160} defaultValue={inicial?.nombre ?? ""} />
        </label>
        <label>
          {institucional ? "RUC (opcional)" : "DNI o RUC (opcional)"}
          <input
            name="documento"
            inputMode="numeric"
            pattern={institucional ? "\\d{11}" : "\\d{8}|\\d{11}"}
            title={institucional ? "RUC de 11 dígitos" : "DNI de 8 dígitos o RUC de 11"}
            maxLength={11}
            defaultValue={inicial?.documento ?? ""}
          />
        </label>
        <label>
          Teléfono / WhatsApp
          <input name="telefono" inputMode="tel" maxLength={20} defaultValue={inicial?.telefono ?? ""} />
        </label>
        {!compacto && (
          <>
            <label>
              Correo (opcional)
              <input name="email" type="email" maxLength={254} defaultValue={inicial?.email ?? ""} />
            </label>
            <label>
              Dirección (opcional)
              <input name="direccion" maxLength={200} defaultValue={inicial?.direccion ?? ""} />
            </label>
          </>
        )}
        {compacto && <input type="hidden" name="email" defaultValue={inicial?.email ?? ""} />}
      </div>
      <Mensajes errores={errores} mensaje={mensaje} />
      <div className="ad-form-actions">
        <button type="submit" className="ad-btn ad-btn-primary" disabled={enviando}>
          {id ? <Save size={17} /> : <UserPlus size={17} />}
          {enviando ? "Guardando…" : id ? "Guardar cambios" : "Registrar cliente"}
        </button>
      </div>
    </form>
  );
}
