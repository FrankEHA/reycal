// Búsqueda de pedidos (RF-10): filtros, paginación en servidor (20) y orden por entrega.
// Los pedidos por vencer (HU-06) se resaltan en rojo; TALLER no ve importes.
import Link from "next/link";
import { AlertTriangle, Plus, Search, X } from "lucide-react";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { puede } from "@/config/permissions";
import { soles } from "@/lib/format";
import { formatearFecha, hoyLima } from "@/lib/fechas";
import { ESTADOS_PEDIDO, ETIQUETA_ESTADO, etiquetaVencimiento } from "@/lib/pedidos/estados";
import { buscarPedidos } from "@/features/pedidos/servicio";
import { EstadoPagoBadge } from "@/features/pagos/components/resumen-saldo";
import {
  EstadoPedidoBadge,
  PageHead,
  Paginacion,
  Tarjeta,
  Vacio,
  Vencimiento,
} from "@/features/admin/components/ui";

const txt = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function Page({ searchParams }: PageProps<"/panel/pedidos">) {
  const usuario = await exigirPermisoPagina("pedidosVer");
  const sp = await searchParams;
  const filtros = {
    cliente: txt(sp.cliente),
    numero: txt(sp.numero),
    estado: txt(sp.estado),
    desde: txt(sp.desde),
    hasta: txt(sp.hasta),
    porVencer: txt(sp.porVencer) === "1" ? "1" : "",
  };
  const pagina = Math.max(1, Number(txt(sp.pagina)) || 1);
  const hoy = hoyLima();
  const r = await buscarPedidos(
    prisma,
    usuario,
    { ...filtros, porVencer: filtros.porVencer === "1", pagina },
    hoy,
  );
  const hayFiltros = Object.values(filtros).some(Boolean);

  return (
    <div className="ad-page">
      <PageHead
        titulo="Pedidos"
        descripcion="Busca por cliente, número, estado o fecha de entrega."
        acciones={
          puede(usuario.rol, "pedidosEditar") && (
            <Link href="/panel/pedidos/nuevo" className="ad-btn ad-btn-primary">
              <Plus size={18} /> Nuevo pedido
            </Link>
          )
        }
      />
      <Tarjeta>
        <form className="ad-filters ad-filters-grid" role="search">
          <label>
            Cliente o N.°
            <input name="cliente" type="search" defaultValue={filtros.cliente} placeholder="Nombre o número" />
          </label>
          <label>
            N.° de pedido
            <input name="numero" inputMode="numeric" defaultValue={filtros.numero} placeholder="0128" />
          </label>
          <label>
            Estado
            <select name="estado" defaultValue={filtros.estado}>
              <option value="">Todos</option>
              {ESTADOS_PEDIDO.map((e) => (
                <option key={e} value={e}>
                  {ETIQUETA_ESTADO[e]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Entrega desde
            <input name="desde" type="date" defaultValue={filtros.desde} />
          </label>
          <label>
            Entrega hasta
            <input name="hasta" type="date" defaultValue={filtros.hasta} />
          </label>
          <label className="ad-check">
            <input type="checkbox" name="porVencer" value="1" defaultChecked={filtros.porVencer === "1"} />
            Solo por vencer
          </label>
          <div className="ad-filters-actions">
            <button type="submit" className="ad-btn ad-btn-primary">
              <Search size={16} /> Buscar
            </button>
            {hayFiltros && (
              <Link href="/panel/pedidos" className="ad-btn ad-btn-ghost">
                <X size={16} /> Limpiar
              </Link>
            )}
          </div>
        </form>

        {r.filas.length === 0 ? (
          <Vacio>{hayFiltros ? "No hay pedidos con esos filtros." : "Aún no hay pedidos registrados."}</Vacio>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>N.° pedido</th>
                  <th>Cliente</th>
                  <th>Prenda principal</th>
                  <th>Cant.</th>
                  <th>Entrega</th>
                  <th>Estado</th>
                  {r.verPrecios && <th>Total</th>}
                  {r.verPrecios && <th>Pago</th>}
                </tr>
              </thead>
              <tbody>
                {r.filas.map((p) => (
                  <tr key={p.id} className={p.porVencer ? "ad-fila-alerta" : ""}>
                    <td>
                      <Link href={`/panel/pedidos/${p.id}`} className="ad-code">
                        #{p.numero}
                      </Link>
                    </td>
                    <td>
                      <Link href={`/panel/pedidos/${p.id}`} className="ad-link">
                        {p.cliente}
                      </Link>
                    </td>
                    <td className="ad-muted">
                      {p.prendaPrincipal}
                      {p.otrasPrendas > 0 && ` +${p.otrasPrendas}`}
                    </td>
                    <td>{p.cantidad}</td>
                    <td className="ad-nowrap">
                      {formatearFecha(p.fechaEntrega)}
                      {p.porVencer && <Vencimiento texto={etiquetaVencimiento(p.fechaEntrega, hoy)} />}
                    </td>
                    <td>
                      <EstadoPedidoBadge estado={p.estado} />
                    </td>
                    {r.verPrecios && <td className="ad-nowrap">{soles(p.totalCentimos ?? 0)}</td>}
                    {r.verPrecios && (
                      <td>
                        {p.estadoPago && <EstadoPagoBadge estado={p.estadoPago} />}
                        {!!p.saldoCentimos && p.saldoCentimos > 0 && (
                          <small className="ad-block ad-muted">Saldo {soles(p.saldoCentimos)}</small>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginacion pagina={r.pagina} paginas={r.paginas} total={r.total} base="/panel/pedidos" params={filtros} />
        {filtros.porVencer && (
          <p className="ad-muted ad-nota-filtro">
            <AlertTriangle size={14} /> Por vencer: entrega en 3 días o menos (incluye atrasados) y aún en producción.
          </p>
        )}
      </Tarjeta>
    </div>
  );
}
