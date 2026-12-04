// Descuento por volumen: tabla editable de rangos (cantidad mínima → porcentaje).
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Save, Trash2 } from "lucide-react";
import { Mensajes } from "@/features/usuarios/components/usuario-form";
import { guardarDescuentosAction } from "../actions";

type Rango = { cantidadMinima: string; porcentaje: string };

export function DescuentosForm({ rangos }: { rangos: { cantidadMinima: number; porcentaje: number }[] }) {
  const router = useRouter();
  const [filas, setFilas] = useState<Rango[]>(
    rangos.map((r) => ({ cantidadMinima: String(r.cantidadMinima), porcentaje: String(r.porcentaje) })),
  );
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const [mensaje, setMensaje] = useState("");

  const cambiar = (i: number, campo: keyof Rango, v: string) =>
    setFilas(filas.map((f, j) => (j === i ? { ...f, [campo]: v } : f)));

  async function guardar() {
    setEnviando(true);
    setErrores([]);
    setMensaje("");
    const r = await guardarDescuentosAction(
      filas.map((f) => ({ cantidadMinima: Number(f.cantidadMinima), porcentaje: Number(f.porcentaje) })),
    );
    setEnviando(false);
    if (!r.ok) return setErrores(r.errores.length ? r.errores : [r.error]);
    setMensaje("Descuentos guardados. Se aplican a las nuevas cotizaciones y al estimado del catálogo.");
    router.refresh();
  }

  const ordenadas = [...filas]
    .filter((f) => Number(f.cantidadMinima) > 0)
    .sort((a, b) => Number(a.cantidadMinima) - Number(b.cantidadMinima));

  return (
    <div className="ad-form">
      <div className="ad-table-wrap">
        <table className="ad-table ad-table-compact">
          <thead>
            <tr>
              <th>Desde (prendas)</th>
              <th>Descuento (%)</th>
              <th>
                <span className="rc-sr-only">Quitar</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={i}>
                <td>
                  <input
                    className="ad-input ad-input-num"
                    type="number"
                    min={2}
                    max={10000}
                    aria-label={`Cantidad mínima del rango ${i + 1}`}
                    value={f.cantidadMinima}
                    onChange={(e) => cambiar(i, "cantidadMinima", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    className="ad-input ad-input-num"
                    type="number"
                    min={1}
                    max={90}
                    aria-label={`Porcentaje del rango ${i + 1}`}
                    value={f.porcentaje}
                    onChange={(e) => cambiar(i, "porcentaje", e.target.value)}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="ad-wa ad-wa-gray"
                    aria-label={`Quitar rango ${i + 1}`}
                    onClick={() => setFilas(filas.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {ordenadas.length > 0 && (
        <p className="ad-hint">
          Vista previa:{" "}
          {ordenadas.map((f) => `desde ${f.cantidadMinima} prendas → ${f.porcentaje} %`).join(" · ")}. Se aplica el rango
          más alto alcanzado por la cantidad total.
        </p>
      )}
      <Mensajes errores={errores} mensaje={mensaje} />
      <div className="ad-form-actions">
        <button
          type="button"
          className="ad-btn"
          onClick={() => setFilas([...filas, { cantidadMinima: "", porcentaje: "" }])}
        >
          <Plus size={16} /> Agregar rango
        </button>
        <button type="button" className="ad-btn ad-btn-primary" disabled={enviando} onClick={guardar}>
          <Save size={17} /> {enviando ? "Guardando…" : "Guardar descuentos"}
        </button>
      </div>
    </div>
  );
}
