// Medidas por persona para prendas a la medida (centímetros).
"use client";

import { Plus, Trash2 } from "lucide-react";
import type { MedidaInput } from "@/lib/pedidos/validar";

export type MedidaFila = {
  nombre: string;
  pecho: string;
  cintura: string;
  cadera: string;
  largo: string;
  manga: string;
  observacion: string;
};

export const medidaVacia = (): MedidaFila => ({
  nombre: "",
  pecho: "",
  cintura: "",
  cadera: "",
  largo: "",
  manga: "",
  observacion: "",
});

const CAMPOS = ["pecho", "cintura", "cadera", "largo", "manga"] as const;

/** Convierte las filas del formulario al formato que valida el servidor. */
export function aMedidas(filas: MedidaFila[]): MedidaInput[] {
  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
  return filas.map((f) => ({
    nombre: f.nombre,
    pecho: num(f.pecho),
    cintura: num(f.cintura),
    cadera: num(f.cadera),
    largo: num(f.largo),
    manga: num(f.manga),
    observacion: f.observacion,
  }));
}

export function MedidasForm({
  filas,
  onChange,
}: {
  filas: MedidaFila[];
  onChange: (filas: MedidaFila[]) => void;
}) {
  const cambiar = (i: number, campo: keyof MedidaFila, valor: string) =>
    onChange(filas.map((f, j) => (j === i ? { ...f, [campo]: valor } : f)));
  return (
    <div className="ad-tallas">
      <div className="ad-tallas-bar">
        <span className="ad-muted">Medidas en centímetros. Una fila por persona.</span>
        <button type="button" className="ad-btn ad-btn-sm" onClick={() => onChange([...filas, medidaVacia()])}>
          <Plus size={15} /> Agregar persona
        </button>
      </div>
      {filas.length > 0 && (
        <div className="ad-table-wrap">
          <table className="ad-table ad-table-compact ad-medidas">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Pecho</th>
                <th>Cintura</th>
                <th>Cadera</th>
                <th>Largo</th>
                <th>Manga</th>
                <th>Observación</th>
                <th>
                  <span className="rc-sr-only">Quitar</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f, i) => (
                <tr key={i} className={f.nombre.trim() ? "" : "ad-fila-invalida"}>
                  <td>
                    <input
                      className="ad-input"
                      value={f.nombre}
                      maxLength={120}
                      aria-label={`Nombre de la persona ${i + 1}`}
                      onChange={(e) => cambiar(i, "nombre", e.target.value)}
                    />
                  </td>
                  {CAMPOS.map((c) => (
                    <td key={c}>
                      <input
                        className="ad-input ad-input-num"
                        inputMode="decimal"
                        value={f[c]}
                        aria-label={`${c} de la persona ${i + 1}`}
                        onChange={(e) => cambiar(i, c, e.target.value)}
                      />
                    </td>
                  ))}
                  <td>
                    <input
                      className="ad-input"
                      value={f.observacion}
                      maxLength={300}
                      aria-label={`Observación de la persona ${i + 1}`}
                      onChange={(e) => cambiar(i, "observacion", e.target.value)}
                    />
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
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
