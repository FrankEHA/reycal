// Selector de cliente con búsqueda y alta rápida sin salir del formulario (RF-01).
"use client";

import { useEffect, useState } from "react";
import { Building2, Search, User, UserPlus, X } from "lucide-react";
import { Dialogo } from "@/features/admin/components/dialogo";
import { buscarClientesAction } from "../actions";
import { ClienteForm, type ClienteDatos, type ClienteOpcion } from "./cliente-form";

export function ClienteSelector({
  valor,
  onChange,
  sugerenciaNuevo,
  invalido = false,
}: {
  valor: ClienteOpcion | null;
  onChange: (c: ClienteOpcion | null) => void;
  sugerenciaNuevo?: Partial<ClienteDatos>;
  invalido?: boolean;
}) {
  const [q, setQ] = useState("");
  const [opciones, setOpciones] = useState<ClienteOpcion[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [nuevo, setNuevo] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (valor || !abierto) return;
    let vigente = true;
    const t = setTimeout(async () => {
      const r = await buscarClientesAction(q);
      if (!vigente) return;
      if (r.ok) {
        setOpciones(r.datos);
        setError("");
      } else setError(r.error);
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [q, abierto, valor]);

  if (valor)
    return (
      <div className="ad-cliente-elegido">
        {valor.tipo === "INSTITUCIONAL" ? <Building2 size={20} /> : <User size={20} />}
        <div>
          <strong>{valor.nombre}</strong>
          <small>
            {[valor.documento, valor.telefono].filter(Boolean).join(" · ") || "Sin documento"}
          </small>
        </div>
        <button type="button" className="ad-btn ad-btn-sm" onClick={() => onChange(null)}>
          <X size={14} /> Cambiar
        </button>
      </div>
    );

  return (
    <div className="ad-combo">
      <div className="ad-combo-row">
        <label className={`ad-search ad-search-inline ${invalido ? "ad-invalido" : ""}`}>
          <Search size={17} />
          <span className="rc-sr-only">Buscar cliente</span>
          <input
            type="search"
            value={q}
            placeholder="Buscar por nombre, DNI, RUC o teléfono…"
            onChange={(e) => setQ(e.target.value)}
            onFocus={() => setAbierto(true)}
            onBlur={() => setTimeout(() => setAbierto(false), 150)}
            role="combobox"
            aria-expanded={abierto}
            aria-controls="clientes-opciones"
            aria-autocomplete="list"
          />
        </label>
        <button type="button" className="ad-btn" onClick={() => setNuevo(true)}>
          <UserPlus size={17} /> Cliente nuevo
        </button>
      </div>
      {abierto && (
        <ul className="ad-combo-list" id="clientes-opciones" role="listbox">
          {error && <li className="ad-combo-vacio">{error}</li>}
          {!error && opciones.length === 0 && (
            <li className="ad-combo-vacio">Sin resultados. Usa “Cliente nuevo” para registrarlo.</li>
          )}
          {opciones.map((c) => (
            <li key={c.id} role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(c);
                  setAbierto(false);
                }}
              >
                <strong>{c.nombre}</strong>
                <small>{[c.documento, c.telefono].filter(Boolean).join(" · ")}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialogo titulo="Registrar cliente nuevo" abierto={nuevo} onCerrar={() => setNuevo(false)}>
        <ClienteForm
          compacto
          inicial={{ ...sugerenciaNuevo, nombre: q || sugerenciaNuevo?.nombre || "" }}
          onGuardado={(c) => {
            if (c) onChange(c);
            setNuevo(false);
          }}
        />
      </Dialogo>
    </div>
  );
}
