// Detalle del pedido: cliente, prendas con tallas o medidas, estado e historial (RF-10).
// El rol TALLER lo ve sin precios ni totales (se omiten en el servidor).
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Pencil } from "lucide-react";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { puede, ETIQUETA_ROL, esRol } from "@/config/permissions";
import { soles } from "@/lib/format";
import { formatearFecha, formatearFechaHora } from "@/lib/fechas";
import { ETIQUETA_ESTADO, etiquetaVencimiento } from "@/lib/pedidos/estados";
import { resumirTallas } from "@/lib/pedidos/tallas";
import { obtenerPedido } from "@/features/pedidos/servicio";
import { EstadoAcciones } from "@/features/pedidos/components/estado-acciones";
import { Suspense } from "react";
import { obtenerPagosPedido } from "@/features/pagos/servicio";
import { ResumenSaldo, EstadoPagoBadge } from "@/features/pagos/components/resumen-saldo";
import { PagoForm } from "@/features/pagos/components/pago-form";
import { PagosTable } from "@/features/pagos/components/pagos-table";
import type { UsuarioSesion } from "@/lib/servicio";
import {
  Aviso,
  EstadoPedidoBadge,
  PageHead,
  Tarjeta,
  Vencimiento,
} from "@/features/admin/components/ui";
import { hoyLima } from "@/lib/fechas";

const cm = (v: number | null) => (v == null ? "—" : String(v));

export default async function Page({ params, searchParams }: PageProps<"/panel/pedidos/[id]">) {
  const usuario = await exigirPermisoPagina("pedidosVer");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const num = Number(id);
  if (!Number.isSafeInteger(num) || num < 1) notFound();
  const p = await obtenerPedido(prisma, usuario, num);
  if (!p) notFound();
  const puedeEditar = puede(usuario.rol, "pedidosEditar") && p.editable;
  const sinTallas = p.items.some((i) => !i.aLaMedida && i.tallas.length === 0);

  return (
    <div className="ad-page">
      <PageHead
        titulo={`Pedido #${p.numero}`}
        descripcion={
          <>
            {p.cliente.nombre} · registrado el {formatearFecha(p.creadoEn.toISOString().slice(0, 10))} por{" "}
            {p.creadoPor}
            {p.cotizacion && (
              <>
                {" "}
                · desde la cotización{" "}
                {puede(usuario.rol, "cotizaciones") ? (
                  <Link className="ad-link" href={`/panel/cotizaciones/${p.cotizacion.id}`}>
                    COT-{p.cotizacion.numero}
                  </Link>
                ) : (
                  `COT-${p.cotizacion.numero}`
                )}
              </>
            )}
          </>
        }
        volver={{ href: "/panel/pedidos", texto: "Pedidos" }}
        acciones={
          puedeEditar && (
            <Link href={`/panel/pedidos/${p.id}/editar`} className="ad-btn">
              <Pencil size={16} /> {sinTallas ? "Editar / cargar tallas" : "Editar"}
            </Link>
          )
        }
      />
      {sp.nuevo && (
        <Aviso tono="exito">
          <strong>Pedido registrado correctamente.</strong> Número de pedido: <b>#{p.numero}</b>
        </Aviso>
      )}
      {sp.editado && <Aviso tono="exito">Cambios guardados.</Aviso>}
      {p.cotizacion && sinTallas && puedeEditar && !sp.nuevo && (
        <Aviso>
          Este pedido viene de una cotización. Usa <b>Editar / cargar tallas</b> para registrar la lista de personas.
        </Aviso>
      )}

      <div className="ad-grid ad-grid-rev">
        <Tarjeta titulo="Estado">
          <div className="ad-estado-actual">
            <EstadoPedidoBadge estado={p.estado} />
            <span className={`ad-entrega ${p.porVencer ? "ad-entrega-alerta" : ""}`}>
              <CalendarDays size={16} /> Entrega: <b>{formatearFecha(p.fechaEntrega)}</b>
              {p.porVencer && <Vencimiento texto={etiquetaVencimiento(p.fechaEntrega, hoyLima())} />}
            </span>
          </div>
          {p.precios && (
            <p className="ad-estado-pago">
              Pago: <EstadoPagoBadge estado={p.precios.estadoPago} />
              {p.precios.saldo > 0 && <span className="ad-muted"> · saldo {soles(p.precios.saldo)}</span>}
            </p>
          )}
          <EstadoAcciones
            pedidoId={p.id}
            numero={p.numero}
            estado={p.estado}
            puedeMover={puede(usuario.rol, "cambiarEstado")}
            entrega={
              puede(usuario.rol, "entregas") && p.precios
                ? { habilitado: p.precios.saldo <= 0 }
                : null
            }
          />
          {p.entrega && (
            <p className="ad-observaciones">
              Entregado el {formatearFechaHora(p.entrega.fecha)} a <b>{p.entrega.recibidoPor}</b>
              {p.entrega.dniRecibe && ` (DNI ${p.entrega.dniRecibe})`} · registró {p.entrega.usuario}
              {p.entrega.observacion && ` · ${p.entrega.observacion}`}
            </p>
          )}
          {p.observaciones && <p className="ad-observaciones">{p.observaciones}</p>}
        </Tarjeta>
        <Tarjeta titulo="Cliente">
          <dl className="ad-dl">
            <dt>Nombre</dt>
            <dd>{p.cliente.nombre}</dd>
            <dt>Tipo</dt>
            <dd>{p.cliente.tipo === "INSTITUCIONAL" ? "Institucional" : "Individual"}</dd>
            {p.cliente.documento && (
              <>
                <dt>{p.cliente.documento.length === 8 ? "DNI" : "RUC"}</dt>
                <dd>{p.cliente.documento}</dd>
              </>
            )}
            {p.cliente.telefono && (
              <>
                <dt>Teléfono</dt>
                <dd>{p.cliente.telefono}</dd>
              </>
            )}
          </dl>
        </Tarjeta>
      </div>

      <Tarjeta titulo="Prendas">
        <div className="ad-items">
          {p.items.map((i, n) => {
            const resumen = resumirTallas(i.tallas);
            return (
              <article key={i.id} className="ad-item">
                <header className="ad-item-head">
                  <strong>
                    {n + 1}. {i.prenda}
                    {i.material && <span className="ad-muted"> · {i.material}</span>}
                  </strong>
                  <span>
                    {i.cantidad} prenda(s)
                    {i.precioUnitarioCentimos != null && (
                      <span className="ad-muted">
                        {" "}
                        × {soles(i.precioUnitarioCentimos)} = <b>{soles(i.cantidad * i.precioUnitarioCentimos)}</b>
                      </span>
                    )}
                  </span>
                </header>
                {i.personalizacion && <p className="ad-muted">Personalización: {i.personalizacion}</p>}
                {i.aLaMedida ? (
                  i.medidas.length ? (
                    <div className="ad-table-wrap">
                      <table className="ad-table ad-table-compact">
                        <thead>
                          <tr>
                            <th>Nombre</th>
                            <th>Pecho</th>
                            <th>Cintura</th>
                            <th>Cadera</th>
                            <th>Largo</th>
                            <th>Manga</th>
                            <th>Observación</th>
                          </tr>
                        </thead>
                        <tbody>
                          {i.medidas.map((m, k) => (
                            <tr key={k}>
                              <td>{m.nombre}</td>
                              <td>{cm(m.pecho)}</td>
                              <td>{cm(m.cintura)}</td>
                              <td>{cm(m.cadera)}</td>
                              <td>{cm(m.largo)}</td>
                              <td>{cm(m.manga)}</td>
                              <td className="ad-muted">{m.observacion}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="ad-muted">A la medida · sin medidas registradas todavía.</p>
                  )
                ) : i.tallas.length ? (
                  <details className="ad-detalle-tallas">
                    <summary>
                      <span className="ad-resumen-tallas">
                        {Object.entries(resumen.porTalla).map(([t, c]) => (
                          <span key={t}>
                            <b>{t}</b> {c}
                          </span>
                        ))}
                        <span className="ad-resumen-total">
                          Total: <b>{resumen.total}</b>
                        </span>
                      </span>
                      Ver lista de personas
                    </summary>
                    <ol className="ad-lista-personas">
                      {i.tallas.map((t, k) => (
                        <li key={k}>
                          {t.nombre} <b>{t.talla}</b>
                        </li>
                      ))}
                    </ol>
                  </details>
                ) : (
                  <p className="ad-muted">Sin lista de tallas.</p>
                )}
              </article>
            );
          })}
        </div>
        {p.precios && (
          <dl className="ad-totales">
            <div>
              <dt>Subtotal</dt>
              <dd>{soles(p.precios.subtotal)}</dd>
            </div>
            {p.precios.porcentajeDescuento > 0 && (
              <div>
                <dt>Descuento ({p.precios.porcentajeDescuento} %)</dt>
                <dd>− {soles(p.precios.descuento)}</dd>
              </div>
            )}
            <div className="ad-total">
              <dt>Total</dt>
              <dd>{soles(p.precios.total)}</dd>
            </div>
          </dl>
        )}
      </Tarjeta>

      {puede(usuario.rol, "pagos") && (
        <Suspense fallback={<section className="ad-card ad-empty">Cargando pagos…</section>}>
          <SeccionPagos usuario={usuario} pedidoId={p.id} />
        </Suspense>
      )}

      <Tarjeta titulo="Historial de estados">
        <ol className="ad-timeline">
          {[...p.historial].reverse().map((h) => (
            <li key={h.id}>
              <strong>{ETIQUETA_ESTADO[h.estadoNuevo]}</strong> · {formatearFechaHora(h.fecha)} ·{" "}
              {esRol(h.rol) ? ETIQUETA_ROL[h.rol] : h.rol}: {h.usuario}
              {h.estadoAnterior && <span className="ad-muted"> (antes: {ETIQUETA_ESTADO[h.estadoAnterior]})</span>}
            </li>
          ))}
        </ol>
      </Tarjeta>
    </div>
  );
}

/** Pagos del pedido (RF-06): llega por streaming sin retrasar el resto del detalle. */
async function SeccionPagos({ usuario, pedidoId }: { usuario: UsuarioSesion; pedidoId: number }) {
  const d = await obtenerPagosPedido(prisma, usuario, pedidoId);
  if (!d) return null;
  return (
    <section className="ad-card" id="pagos">
      <div className="ad-card-head">
        <h2>Pagos</h2>
        <EstadoPagoBadge estado={d.estadoPago} />
      </div>
      <div className="ad-page">
        <ResumenSaldo total={d.total} pagado={d.pagado} saldo={d.saldo} porcentaje={d.porcentaje} />
        <PagosTable pedidoId={pedidoId} pagos={d.pagos} puedeAnular={puede(usuario.rol, "anularPagos")} />
        <h3 className="ad-subtitulo">Registrar pago</h3>
        <PagoForm
          pedidoId={pedidoId}
          total={d.total}
          saldo={d.saldo}
          esPrimerPago={d.esPrimerPago}
          porcentajeMinimo={d.adelantoMinimoPorcentaje}
          hoy={hoyLima()}
          esAdmin={usuario.rol === "ADMIN"}
        />
      </div>
    </section>
  );
}
