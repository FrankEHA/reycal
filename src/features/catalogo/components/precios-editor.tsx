// Lista de precios: precio unitario por combinación prenda + material (solo ADMIN).
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Plus, Save } from "lucide-react";
import { soles } from "@/lib/format";
import { Mensajes } from "@/features/usuarios/components/usuario-form";
import { cambiarActivoAction, crearPrendaAction, guardarPreciosAction } from "../actions";

type Prenda = { id: number; nombre: string; categoria: string; activo: boolean; precioDesdeCentimos: number };
type Material = { id: number; nombre: string; activo: boolean };
type Precio = { prendaId: number; materialId: number; centimos: number };

const clave = (p: number, m: number) => `${p}-${m}`;

export function PreciosEditor({
  prendas,
  materiales,
  precios,
}: {
  prendas: Prenda[];
  materiales: Material[];
  precios: Precio[];
}) {
  const router = useRouter();
  const inicial = Object.fromEntries(precios.map((p) => [clave(p.prendaId, p.materialId), (p.centimos / 100).toFixed(2)]));
  const [valores, setValores] = useState<Record<string, string>>(inicial);
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const [mensaje, setMensaje] = useState("");
  const columnas = materiales.filter((m) => m.activo);
  const cambiados = Object.keys({ ...inicial, ...valores }).filter((k) => (inicial[k] ?? "") !== (valores[k] ?? ""));

  async function guardar() {
    setEnviando(true);
    setErrores([]);
    setMensaje("");
    const filas = cambiados.map((k) => {
      const [prendaId, materialId] = k.split("-").map(Number);
      const v = (valores[k] ?? "").trim();
      return { prendaId, materialId, precio: v === "" ? null : v };
    });
    const r = await guardarPreciosAction(filas);
    setEnviando(false);
    if (!r.ok) return setErrores(r.errores.length ? r.errores : [r.error]);
    setMensaje(`${filas.length} precio(s) guardados.`);
    router.refresh();
  }

  async function alternar(p: Prenda) {
    const r = await cambiarActivoAction("prenda", p.id, !p.activo);
    if (!r.ok) setErrores([r.error]);
    else router.refresh();
  }

  return (
    <>
      <div className="ad-table-wrap">
        <table className="ad-table ad-table-compact ad-precios">
          <thead>
            <tr>
              <th>Prenda</th>
              <th>Desde</th>
              {columnas.map((m) => (
                <th key={m.id}>{m.nombre}</th>
              ))}
              <th>
                <span className="rc-sr-only">Visible</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {prendas.map((p) => (
              <tr key={p.id} className={p.activo ? "" : "ad-fila-inactiva"}>
                <td>
                  <strong>{p.nombre}</strong>
                  <small className="ad-block ad-muted">{p.categoria}</small>
                </td>
                <td className="ad-nowrap ad-muted">{soles(p.precioDesdeCentimos)}</td>
                {columnas.map((m) => {
                  const k = clave(p.id, m.id);
                  return (
                    <td key={m.id}>
                      <input
                        className={`ad-input ad-input-num ${(inicial[k] ?? "") !== (valores[k] ?? "") ? "ad-input-cambiado" : ""}`}
                        inputMode="decimal"
                        placeholder="—"
                        aria-label={`Precio de ${p.nombre} en ${m.nombre}`}
                        value={valores[k] ?? ""}
                        onChange={(e) => setValores({ ...valores, [k]: e.target.value })}
                      />
                    </td>
                  );
                })}
                <td>
                  <button
                    type="button"
                    className="ad-wa ad-wa-gray"
                    title={p.activo ? "Ocultar en formularios" : "Volver a mostrar"}
                    aria-label={p.activo ? `Desactivar ${p.nombre}` : `Activar ${p.nombre}`}
                    onClick={() => alternar(p)}
                  >
                    {p.activo ? <Eye size={16} /> : <EyeOff size={16} />}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="ad-hint">Deja una celda vacía si esa combinación no se ofrece. Los cambios se resaltan hasta guardarlos.</p>
      <Mensajes errores={errores} mensaje={mensaje} />
      <div className="ad-form-actions">
        <button type="button" className="ad-btn ad-btn-primary" disabled={enviando || !cambiados.length} onClick={guardar}>
          <Save size={17} /> {enviando ? "Guardando…" : `Guardar precios${cambiados.length ? ` (${cambiados.length})` : ""}`}
        </button>
      </div>
    </>
  );
}

export function NuevaPrenda() {
  const router = useRouter();
  const [errores, setErrores] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  async function crear(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setEnviando(true);
    const r = await crearPrendaAction({
      nombre: String(f.get("nombre") ?? ""),
      categoria: String(f.get("categoria") ?? ""),
      precioDesde: String(f.get("precioDesde") ?? ""),
    });
    setEnviando(false);
    if (!r.ok) return setErrores(r.errores.length ? r.errores : [r.error]);
    setErrores([]);
    form.reset();
    router.refresh();
  }
  return (
    <form className="ad-form ad-form-inline" onSubmit={crear}>
      <label>
        Nombre de la prenda
        <input name="nombre" required minLength={2} maxLength={120} />
      </label>
      <label>
        Categoría
        <input name="categoria" required minLength={2} maxLength={60} placeholder="polos, buzos…" />
      </label>
      <label>
        Precio desde (S/)
        <input name="precioDesde" required inputMode="decimal" placeholder="0.00" />
      </label>
      <button type="submit" className="ad-btn" disabled={enviando}>
        <Plus size={16} /> Agregar prenda
      </button>
      <Mensajes errores={errores} />
    </form>
  );
}
