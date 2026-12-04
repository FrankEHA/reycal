// Lista de tallas por persona (HU-02): edición en pantalla, carga desde Excel,
// filas inválidas en rojo y resumen por talla con el total de prendas.
"use client";

import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Plus, Trash2 } from "lucide-react";
import {
  esFilaValida,
  resumirTallas,
  TALLAS_VALIDAS,
  type FilaTalla,
} from "@/lib/pedidos/tallas";
import { importarTallasAction } from "../actions";

export function TallasTable({
  filas,
  onChange,
}: {
  filas: FilaTalla[];
  onChange: (filas: FilaTalla[]) => void;
}) {
  const archivo = useRef<HTMLInputElement>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const resumen = resumirTallas(filas);

  async function cargar(file: File | undefined) {
    if (!file) return;
    setError("");
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setError("Solo se acepta un archivo Excel .xlsx.");
      return;
    }
    if (filas.length && !confirm(`Se reemplazarán las ${filas.length} personas actuales. ¿Continuar?`)) return;
    setCargando(true);
    const datos = new FormData();
    datos.set("archivo", file);
    const r = await importarTallasAction(datos);
    setCargando(false);
    if (archivo.current) archivo.current.value = "";
    if (!r.ok) return setError(r.error);
    onChange(r.datos);
  }

  const cambiar = (i: number, campo: keyof FilaTalla, valor: string) =>
    onChange(filas.map((f, j) => (j === i ? { ...f, [campo]: valor } : f)));

  return (
    <div className="ad-tallas">
      <div className="ad-tallas-bar">
        <input
          ref={archivo}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          hidden
          onChange={(e) => cargar(e.target.files?.[0])}
        />
        <button type="button" className="ad-btn ad-btn-sm" disabled={cargando} onClick={() => archivo.current?.click()}>
          <FileSpreadsheet size={15} /> {cargando ? "Leyendo…" : "Cargar desde Excel"}
        </button>
        <a href="/api/excel/plantilla-tallas" className="ad-btn ad-btn-sm ad-btn-ghost" download>
          <Download size={15} /> Plantilla
        </a>
        <button
          type="button"
          className="ad-btn ad-btn-sm ad-btn-ghost"
          onClick={() => onChange([...filas, { nombre: "", talla: "" }])}
        >
          <Plus size={15} /> Agregar persona
        </button>
        {filas.length > 0 && (
          <button
            type="button"
            className="ad-btn ad-btn-sm ad-btn-ghost"
            onClick={() => confirm("¿Quitar toda la lista de tallas?") && onChange([])}
          >
            <Trash2 size={15} /> Vaciar
          </button>
        )}
      </div>
      {error && (
        <p className="ad-errores" role="alert">
          {error}
        </p>
      )}

      {filas.length > 0 && (
        <>
          <div className="ad-resumen-tallas" aria-live="polite">
            {Object.entries(resumen.porTalla).map(([t, n]) => (
              <span key={t}>
                <b>{t}</b> {n}
              </span>
            ))}
            <span className="ad-resumen-total">
              Total: <b>{resumen.total}</b> prendas
            </span>
            {resumen.invalidas.length > 0 && (
              <span className="ad-resumen-error">{resumen.invalidas.length} por corregir</span>
            )}
          </div>
          <div className="ad-table-wrap ad-tallas-scroll">
            <table className="ad-table ad-table-compact">
              <thead>
                <tr>
                  <th>N.°</th>
                  <th>Nombre</th>
                  <th>Talla</th>
                  <th>
                    <span className="rc-sr-only">Quitar</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f, i) => {
                  const valida = esFilaValida(f);
                  return (
                    <tr key={i} className={valida ? "" : "ad-fila-invalida"}>
                      <td>{i + 1}</td>
                      <td>
                        <input
                          className="ad-input"
                          value={f.nombre}
                          maxLength={120}
                          aria-label={`Nombre de la persona ${i + 1}`}
                          aria-invalid={!f.nombre.trim()}
                          onChange={(e) => cambiar(i, "nombre", e.target.value)}
                        />
                      </td>
                      <td>
                        <select
                          className="ad-input"
                          value={(TALLAS_VALIDAS as readonly string[]).includes(f.talla) ? f.talla : ""}
                          aria-label={`Talla de la persona ${i + 1}`}
                          aria-invalid={!valida}
                          onChange={(e) => cambiar(i, "talla", e.target.value)}
                        >
                          <option value="">{f.talla ? `${f.talla} (inválida)` : "Elegir…"}</option>
                          {TALLAS_VALIDAS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="ad-wa ad-wa-gray"
                          aria-label={`Quitar a la persona ${i + 1}`}
                          onClick={() => onChange(filas.filter((_, j) => j !== i))}
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
