// Materiales del catálogo: alta y activación (solo ADMIN).
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Mensajes } from "@/features/usuarios/components/usuario-form";
import { cambiarActivoAction, crearMaterialAction } from "../actions";

export function MaterialesTable({ materiales }: { materiales: { id: number; nombre: string; activo: boolean }[] }) {
  const router = useRouter();
  const [errores, setErrores] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);

  async function crear(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setEnviando(true);
    const r = await crearMaterialAction({ nombre: String(new FormData(form).get("nombre") ?? "") });
    setEnviando(false);
    if (!r.ok) return setErrores(r.errores.length ? r.errores : [r.error]);
    setErrores([]);
    form.reset();
    router.refresh();
  }

  async function alternar(id: number, activo: boolean) {
    const r = await cambiarActivoAction("material", id, activo);
    if (!r.ok) setErrores([r.error]);
    else router.refresh();
  }

  return (
    <>
      <form className="ad-form ad-form-inline" onSubmit={crear}>
        <label>
          Nuevo material
          <input name="nombre" required minLength={2} maxLength={80} placeholder="Ej.: Microfibra" />
        </label>
        <button type="submit" className="ad-btn" disabled={enviando}>
          <Plus size={16} /> Agregar
        </button>
      </form>
      <Mensajes errores={errores} />
      <ul className="ad-rules">
        {materiales.map((m) => (
          <li key={m.id}>
            <span className={m.activo ? "" : "ad-muted"}>{m.nombre}</span>
            <label className="ad-switch">
              <span className="rc-sr-only">Material {m.nombre} activo</span>
              <input type="checkbox" role="switch" checked={m.activo} onChange={(e) => alternar(m.id, e.target.checked)} />
              <i aria-hidden="true" />
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}
