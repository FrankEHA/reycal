// Registro y edición de pedidos (HU-01): cliente, entrega, prendas con material,
// personalización, cantidad y precio; lista de tallas (o medidas si es a la medida).
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Ruler, Save, Shirt, Trash2 } from "lucide-react";
import { aCentimos, soles } from "@/lib/format";
import { formatearFecha } from "@/lib/fechas";
import { validarPedido, type DatosPedido } from "@/lib/pedidos/validar";
import type { FilaTalla } from "@/lib/pedidos/tallas";
import type { CatalogoFormulario } from "@/features/catalogo/servicio";
import { ClienteSelector } from "@/features/clientes/components/cliente-selector";
import type { ClienteOpcion } from "@/features/clientes/components/cliente-form";
import { Mensajes } from "@/features/usuarios/components/usuario-form";
import { actualizarPedidoAction, crearPedidoAction } from "../actions";
import { TallasTable } from "./tallas-table";
import { MedidasForm, aMedidas, medidaVacia, type MedidaFila } from "./medidas-form";
import {
  AdelantoCampos,
  adelantoParaEnviar,
  adelantoPendiente,
  type AdelantoForm,
} from "@/features/pagos/components/adelanto-campos";

export type ItemForm = {
  key: number;
  prendaId: number | null;
  materialId: number | null;
  personalizacion: string;
  cantidad: string;
  precio: string;
  precioManual: boolean;
  aLaMedida: boolean;
  tallas: FilaTalla[];
  medidas: MedidaFila[];
};

let siguienteKey = 1;
export const itemVacio = (): ItemForm => ({
  key: siguienteKey++,
  prendaId: null,
  materialId: null,
  personalizacion: "",
  cantidad: "1",
  precio: "",
  precioManual: false,
  aLaMedida: false,
  tallas: [],
  medidas: [],
});

/** Precio de la lista para prenda + material; si no hay, el precio "desde" de la prenda. */
export function precioSugerido(cat: CatalogoFormulario, prendaId: number | null, materialId: number | null) {
  if (!prendaId) return null;
  const lista = cat.precios.find((p) => p.prendaId === prendaId && p.materialId === materialId);
  if (lista) return lista.centimos;
  return cat.prendas.find((p) => p.id === prendaId)?.precioDesdeCentimos ?? null;
}

const aTexto = (centimos: number | null) => (centimos == null ? "" : (centimos / 100).toFixed(2));

function centimosSeguros(v: string) {
  try {
    return aCentimos(v || "0");
  } catch {
    return NaN;
  }
}

export function PedidoForm({
  catalogo,
  hoy,
  pedidoId,
  clienteInicial = null,
  itemsIniciales,
  fechaInicial = "",
  observacionesIniciales = "",
  porcentajeDescuento = 0,
  adelantoConfig,
}: {
  catalogo: CatalogoFormulario;
  hoy: string;
  pedidoId?: number;
  clienteInicial?: ClienteOpcion | null;
  itemsIniciales?: ItemForm[];
  fechaInicial?: string;
  observacionesIniciales?: string;
  porcentajeDescuento?: number;
  /** Solo al registrar y si el rol puede cobrar. */
  adelantoConfig?: { porcentajeMinimo: number; esAdmin: boolean };
}) {
  const router = useRouter();
  const [cliente, setCliente] = useState<ClienteOpcion | null>(clienteInicial);
  const [fecha, setFecha] = useState(fechaInicial);
  const [observaciones, setObservaciones] = useState(observacionesIniciales);
  const [items, setItems] = useState<ItemForm[]>(itemsIniciales?.length ? itemsIniciales : [itemVacio()]);
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const [intentado, setIntentado] = useState(false);
  const [adelanto, setAdelanto] = useState<AdelantoForm>({ monto: "", medio: "EFECTIVO", autorizacion: null });

  const editar = (key: number, cambios: Partial<ItemForm>) =>
    setItems((prev) =>
      prev.map((it) => {
        if (it.key !== key) return it;
        const nuevo = { ...it, ...cambios };
        // El precio se completa desde la lista mientras no se haya ajustado a mano.
        if (("prendaId" in cambios || "materialId" in cambios) && !nuevo.precioManual)
          nuevo.precio = aTexto(precioSugerido(catalogo, nuevo.prendaId, nuevo.materialId));
        if ("prendaId" in cambios && !("aLaMedida" in cambios)) {
          const prenda = catalogo.prendas.find((p) => p.id === nuevo.prendaId);
          if (prenda?.aLaMedida && !nuevo.tallas.length) nuevo.aLaMedida = true;
        }
        return nuevo;
      }),
    );

  const cantidadDe = (it: ItemForm) =>
    it.aLaMedida && it.medidas.length
      ? it.medidas.length
      : !it.aLaMedida && it.tallas.length
        ? it.tallas.length
        : Number(it.cantidad);

  const datos: DatosPedido = {
    clienteId: cliente?.id ?? null,
    fechaEntrega: fecha || null,
    observaciones,
    items: items.map((it) => ({
      prendaId: it.prendaId,
      materialId: it.materialId,
      personalizacion: it.personalizacion,
      cantidad: cantidadDe(it),
      precioUnitarioCentimos: centimosSeguros(it.precio),
      aLaMedida: it.aLaMedida,
      tallas: it.aLaMedida ? [] : it.tallas,
      medidas: it.aLaMedida ? aMedidas(it.medidas) : [],
    })),
  };
  const subtotal = datos.items.reduce(
    (s, i) => s + (Number.isFinite(i.cantidad * i.precioUnitarioCentimos) ? i.cantidad * i.precioUnitarioCentimos : 0),
    0,
  );
  const descuento = Math.round((subtotal * porcentajeDescuento) / 100);
  const prendasTotal = datos.items.reduce((s, i) => s + (Number.isFinite(i.cantidad) ? i.cantidad : 0), 0);

  async function guardar() {
    setIntentado(true);
    // Validación inmediata con las mismas reglas que aplica el servidor.
    const v = validarPedido(datos, hoy, pedidoId ? fechaInicial : undefined);
    if (!v.ok) {
      setErrores(v.errores);
      return;
    }
    const errAdelanto = adelantoConfig
      ? adelantoPendiente(adelanto, subtotal - descuento, adelantoConfig.porcentajeMinimo)
      : null;
    if (errAdelanto) {
      setErrores([errAdelanto]);
      return;
    }
    setEnviando(true);
    setErrores([]);
    const envio = {
      ...datos,
      items: datos.items.map((i, n) => ({ ...i, precioUnitario: items[n].precio || "0" })),
      ...(adelantoConfig && adelantoParaEnviar(adelanto) ? { adelanto: adelantoParaEnviar(adelanto) } : {}),
    };
    const r = pedidoId ? await actualizarPedidoAction(pedidoId, envio) : await crearPedidoAction(envio);
    setEnviando(false);
    if (!r.ok) {
      setErrores(r.errores.length ? r.errores : [r.error]);
      return;
    }
    router.push(`/panel/pedidos/${r.datos.id}?${pedidoId ? "editado" : "nuevo"}=1`);
  }

  return (
    <div className="ad-pedido-form">
      <section className="ad-card">
        <h2 className="ad-card-title">1. Datos del cliente</h2>
        <ClienteSelector valor={cliente} onChange={setCliente} invalido={intentado && !cliente} />
      </section>

      <section className="ad-card">
        <h2 className="ad-card-title">2. Entrega</h2>
        <div className="ad-form ad-form-grid">
          <label>
            Fecha de entrega
            <input
              type="date"
              value={fecha}
              min={pedidoId && fechaInicial < hoy ? fechaInicial : hoy}
              required
              aria-invalid={intentado && !fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
            {fecha && <small className="ad-hint">{formatearFecha(fecha)}</small>}
          </label>
          <label>
            Observaciones (opcional)
            <textarea
              rows={2}
              maxLength={2000}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Detalles para el taller, colores, ubicación del logo…"
            />
          </label>
        </div>
      </section>

      <section className="ad-card">
        <div className="ad-card-head">
          <h2 className="ad-card-title">3. Detalle del pedido</h2>
          <button type="button" className="ad-btn ad-btn-sm" onClick={() => setItems([...items, itemVacio()])}>
            <Plus size={15} /> Agregar prenda
          </button>
        </div>
        <div className="ad-items">
          {items.map((it, n) => {
            const conLista = it.aLaMedida ? it.medidas.length > 0 : it.tallas.length > 0;
            return (
              <article key={it.key} className="ad-item">
                <header className="ad-item-head">
                  <strong>Prenda {n + 1}</strong>
                  {items.length > 1 && (
                    <button
                      type="button"
                      className="ad-btn ad-btn-sm ad-btn-ghost"
                      onClick={() => setItems(items.filter((x) => x.key !== it.key))}
                    >
                      <Trash2 size={14} /> Quitar
                    </button>
                  )}
                </header>
                <div className="ad-form ad-item-grid">
                  <label>
                    Prenda
                    <select
                      value={it.prendaId ?? ""}
                      aria-invalid={intentado && !it.prendaId}
                      onChange={(e) => editar(it.key, { prendaId: Number(e.target.value) || null })}
                    >
                      <option value="">Elegir prenda…</option>
                      {catalogo.prendas.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Material
                    <select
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
                  </label>
                  <label className="ad-item-wide">
                    Personalización
                    <input
                      value={it.personalizacion}
                      maxLength={500}
                      placeholder="Logo bordado, nombre y número, sublimado…"
                      onChange={(e) => editar(it.key, { personalizacion: e.target.value })}
                    />
                  </label>
                  <label>
                    Cantidad
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={conLista ? cantidadDe(it) : it.cantidad}
                      readOnly={conLista}
                      title={conLista ? "Se calcula con la lista de personas" : undefined}
                      onChange={(e) => editar(it.key, { cantidad: e.target.value })}
                    />
                    {conLista && <small className="ad-hint">Según la lista de personas</small>}
                  </label>
                  <label>
                    Precio unitario (S/)
                    <input
                      inputMode="decimal"
                      value={it.precio}
                      placeholder="0.00"
                      onChange={(e) => editar(it.key, { precio: e.target.value, precioManual: true })}
                    />
                  </label>
                  <label className="ad-check ad-item-wide">
                    <input
                      type="checkbox"
                      checked={it.aLaMedida}
                      onChange={(e) =>
                        editar(it.key, {
                          aLaMedida: e.target.checked,
                          medidas: e.target.checked && !it.medidas.length ? [medidaVacia()] : it.medidas,
                        })
                      }
                    />
                    Prenda a la medida (registrar medidas en lugar de tallas)
                  </label>
                </div>
                <div className="ad-item-lista">
                  <h3>
                    {it.aLaMedida ? <Ruler size={16} /> : <Shirt size={16} />}
                    {it.aLaMedida ? "Medidas por persona" : "Lista de tallas"}
                  </h3>
                  {it.aLaMedida ? (
                    <MedidasForm filas={it.medidas} onChange={(medidas) => editar(it.key, { medidas })} />
                  ) : (
                    <TallasTable filas={it.tallas} onChange={(tallas) => editar(it.key, { tallas })} />
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {adelantoConfig && (
        <section className="ad-card">
          <h2 className="ad-card-title">4. Adelanto (opcional)</h2>
          <AdelantoCampos
            valor={adelanto}
            onChange={setAdelanto}
            total={subtotal - descuento}
            porcentajeMinimo={adelantoConfig.porcentajeMinimo}
            esAdmin={adelantoConfig.esAdmin}
          />
        </section>
      )}

      <section className="ad-card ad-resumen">
        <dl className="ad-totales">
          <div>
            <dt>Total de prendas</dt>
            <dd>{prendasTotal}</dd>
          </div>
          <div>
            <dt>Subtotal</dt>
            <dd>{soles(subtotal)}</dd>
          </div>
          {porcentajeDescuento > 0 && (
            <div>
              <dt>Descuento de la cotización ({porcentajeDescuento} %)</dt>
              <dd>− {soles(descuento)}</dd>
            </div>
          )}
          <div className="ad-total">
            <dt>Total</dt>
            <dd>{soles(subtotal - descuento)}</dd>
          </div>
        </dl>
        <Mensajes errores={errores} />
        <div className="ad-form-actions">
          <button type="button" className="ad-btn ad-btn-primary" disabled={enviando} onClick={guardar}>
            <Save size={18} /> {enviando ? "Guardando…" : pedidoId ? "Guardar cambios" : "Registrar pedido"}
          </button>
        </div>
      </section>
    </div>
  );
}
