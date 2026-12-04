// Nueva cotización (RF-03): precio desde la lista (editable), descuento por volumen
// según la cantidad total y vigencia. El servidor recalcula todo al guardar.
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Save, Trash2 } from "lucide-react";
import { aCentimos, soles } from "@/lib/format";
import { formatearFecha, sumarDias } from "@/lib/fechas";
import { calcularCotizacion } from "@/lib/cotizaciones/calculo";
import type { CatalogoFormulario } from "@/features/catalogo/servicio";
import { ClienteSelector } from "@/features/clientes/components/cliente-selector";
import type { ClienteDatos, ClienteOpcion } from "@/features/clientes/components/cliente-form";
import { precioSugerido } from "@/features/pedidos/components/pedido-form";
import { Mensajes } from "@/features/usuarios/components/usuario-form";
import { crearCotizacionAction } from "../actions";

type Item = {
  key: number;
  prendaId: number | null;
  materialId: number | null;
  personalizacion: string;
  cantidad: string;
  precio: string;
  precioManual: boolean;
};

let k = 1;
const vacio = (): Item => ({
  key: k++,
  prendaId: null,
  materialId: null,
  personalizacion: "",
  cantidad: "1",
  precio: "",
  precioManual: false,
});

const centimos = (v: string) => {
  try {
    return aCentimos(v || "0");
  } catch {
    return NaN;
  }
};

export function CotizacionForm({
  catalogo,
  hoy,
  solicitudId = null,
  clienteInicial = null,
  sugerenciaCliente,
  itemInicial,
}: {
  catalogo: CatalogoFormulario;
  hoy: string;
  solicitudId?: number | null;
  clienteInicial?: ClienteOpcion | null;
  sugerenciaCliente?: Partial<ClienteDatos>;
  itemInicial?: Partial<Item>;
}) {
  const router = useRouter();
  const [cliente, setCliente] = useState<ClienteOpcion | null>(clienteInicial);
  const [observaciones, setObservaciones] = useState("");
  const [items, setItems] = useState<Item[]>(() => {
    const it = { ...vacio(), ...itemInicial };
    if (itemInicial?.prendaId) {
      const c = precioSugerido(catalogo, it.prendaId, it.materialId);
      it.precio = c == null ? "" : (c / 100).toFixed(2);
    }
    return [it];
  });
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);

  const editar = (key: number, cambios: Partial<Item>) =>
    setItems((prev) =>
      prev.map((it) => {
        if (it.key !== key) return it;
        const n = { ...it, ...cambios };
        if (("prendaId" in cambios || "materialId" in cambios) && !n.precioManual) {
          const c = precioSugerido(catalogo, n.prendaId, n.materialId);
          n.precio = c == null ? "" : (c / 100).toFixed(2);
        }
        return n;
      }),
    );

  const validos = items.every(
    (i) => Number.isInteger(Number(i.cantidad)) && Number(i.cantidad) > 0 && Number.isInteger(centimos(i.precio)) && centimos(i.precio) >= 0,
  );
  const calc = validos
    ? calcularCotizacion(
        items.map((i) => ({ cantidad: Number(i.cantidad), precioUnitarioCentimos: centimos(i.precio) })),
        catalogo.rangos,
      )
    : null;
  const vigenteHasta = sumarDias(hoy, catalogo.vigenciaDias);

  async function guardar() {
    const errs: string[] = [];
    if (!cliente) errs.push("Selecciona un cliente.");
    if (items.some((i) => !i.prendaId)) errs.push("Elige la prenda en cada fila.");
    if (!validos) errs.push("Revisa cantidades y precios.");
    if (errs.length) return setErrores(errs);
    setEnviando(true);
    setErrores([]);
    const r = await crearCotizacionAction({
      clienteId: cliente!.id,
      observaciones,
      solicitudId,
      items: items.map((i) => ({
        prendaId: i.prendaId,
        materialId: i.materialId,
        personalizacion: i.personalizacion,
        cantidad: Number(i.cantidad),
        precioUnitario: i.precio || "0",
      })),
    });
    setEnviando(false);
    if (!r.ok) return setErrores(r.errores.length ? r.errores : [r.error]);
    router.push(`/panel/cotizaciones/${r.datos.id}?nueva=1`);
  }

  return (
    <div className="ad-pedido-form">
      <section className="ad-card">
        <h2 className="ad-card-title">Cliente</h2>
        <ClienteSelector valor={cliente} onChange={setCliente} sugerenciaNuevo={sugerenciaCliente} />
      </section>

      <section className="ad-card">
        <div className="ad-card-head">
          <h2 className="ad-card-title">Prendas</h2>
          <button type="button" className="ad-btn ad-btn-sm" onClick={() => setItems([...items, vacio()])}>
            <Plus size={15} /> Agregar prenda
          </button>
        </div>
        <div className="ad-table-wrap">
          <table className="ad-table ad-cot-items">
            <thead>
              <tr>
                <th>Prenda</th>
                <th>Material</th>
                <th>Personalización</th>
                <th>Cantidad</th>
                <th>Precio unit. (S/)</th>
                <th>Importe</th>
                <th>
                  <span className="rc-sr-only">Quitar</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, n) => {
                const importe = Number(it.cantidad) * centimos(it.precio);
                return (
                  <tr key={it.key}>
                    <td>
                      <select
                        className="ad-input"
                        aria-label={`Prenda ${n + 1}`}
                        value={it.prendaId ?? ""}
                        onChange={(e) => editar(it.key, { prendaId: Number(e.target.value) || null })}
                      >
                        <option value="">Elegir…</option>
                        {catalogo.prendas.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        className="ad-input"
                        aria-label={`Material ${n + 1}`}
                        value={it.materialId ?? ""}
                        onChange={(e) => editar(it.key, { materialId: Number(e.target.value) || null })}
                      >
                        <option value="">Sin especificar</option>
                        {catalogo.materiales.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nombre}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        className="ad-input"
                        aria-label={`Personalización ${n + 1}`}
                        value={it.personalizacion}
                        maxLength={500}
                        placeholder="Logo, nombre, sublimado…"
                        onChange={(e) => editar(it.key, { personalizacion: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="ad-input ad-input-num"
                        type="number"
                        min={1}
                        max={10000}
                        aria-label={`Cantidad ${n + 1}`}
                        value={it.cantidad}
                        onChange={(e) => editar(it.key, { cantidad: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="ad-input ad-input-num"
                        inputMode="decimal"
                        aria-label={`Precio unitario ${n + 1}`}
                        value={it.precio}
                        placeholder="0.00"
                        onChange={(e) => editar(it.key, { precio: e.target.value, precioManual: true })}
                      />
                    </td>
                    <td className="ad-nowrap">{Number.isFinite(importe) ? soles(importe) : "—"}</td>
                    <td>
                      {items.length > 1 && (
                        <button
                          type="button"
                          className="ad-wa ad-wa-gray"
                          aria-label={`Quitar prenda ${n + 1}`}
                          onClick={() => setItems(items.filter((x) => x.key !== it.key))}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="ad-hint">
          Descuento por volumen:{" "}
          {catalogo.rangos.length
            ? catalogo.rangos.map((r) => `desde ${r.cantidadMinima} prendas ${r.porcentaje} %`).join(" · ")
            : "no hay rangos configurados"}
        </p>
        <label className="ad-form">
          Observaciones (opcional)
          <textarea rows={2} maxLength={2000} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} />
        </label>
      </section>

      <section className="ad-card ad-resumen">
        <dl className="ad-totales">
          <div>
            <dt>Subtotal</dt>
            <dd>{calc ? soles(calc.subtotal) : "—"}</dd>
          </div>
          <div>
            <dt>Descuento {calc && calc.porcentaje > 0 ? `(${calc.porcentaje} %)` : ""}</dt>
            <dd>{calc ? (calc.descuento ? `− ${soles(calc.descuento)}` : soles(0)) : "—"}</dd>
          </div>
          <div className="ad-total">
            <dt>Total</dt>
            <dd>{calc ? soles(calc.total) : "—"}</dd>
          </div>
        </dl>
        <p className="ad-vigencia">Vigente hasta {formatearFecha(vigenteHasta)}</p>
        <Mensajes errores={errores} />
        <div className="ad-form-actions">
          <button type="button" className="ad-btn ad-btn-primary" disabled={enviando} onClick={guardar}>
            <Save size={18} /> {enviando ? "Guardando…" : "Guardar cotización"}
          </button>
        </div>
      </section>
    </div>
  );
}
