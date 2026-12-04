// Cotizaciones (RF-03): las vencidas se marcan como VENCIDA al listar.
import Link from "next/link";
import { after } from "next/server";
import { Plus, Search } from "lucide-react";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { soles } from "@/lib/format";
import { formatearFecha } from "@/lib/fechas";
import { listarCotizaciones, marcarVencidas, POR_PAGINA_COTIZACIONES } from "@/features/cotizaciones/servicio";
import { EstadoCotizacionBadge } from "@/features/cotizaciones/components/estado-cotizacion";
import { Badge, PageHead, Paginacion, Tarjeta, Vacio } from "@/features/admin/components/ui";

const txt = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const PESTANAS = [
  ["", "Todas"],
  ["PENDIENTE", "Pendientes"],
  ["ACEPTADA", "Aceptadas"],
  ["CONVERTIDA", "Convertidas"],
  ["VENCIDA", "Vencidas"],
] as const;

export default async function Page({ searchParams }: PageProps<"/panel/cotizaciones">) {
  const usuario = await exigirPermisoPagina("cotizaciones");
  const sp = await searchParams;
  const q = txt(sp.q);
  const estado = txt(sp.estado);
  const pagina = Math.max(1, Number(txt(sp.pagina)) || 1);
  const r = await listarCotizaciones(prisma, usuario, { q, estado, pagina });
  // Persiste el estado VENCIDA después de responder, sin retrasar la pantalla.
  after(() => marcarVencidas(prisma).catch(() => {}));
  const totalTodas = Object.values(r.conteo).reduce((s, n) => s + n, 0);

  return (
    <div className="ad-page">
      <PageHead
        titulo="Cotizaciones"
        descripcion="Precios con descuento por volumen y vigencia. Las vigentes se convierten en pedido."
        acciones={
          <Link href="/panel/cotizaciones/nueva" className="ad-btn ad-btn-primary">
            <Plus size={18} /> Nueva cotización
          </Link>
        }
      />
      <Tarjeta>
        <nav className="ad-tabs" aria-label="Filtrar por estado">
          {PESTANAS.map(([valor, etiqueta]) => {
            const params = new URLSearchParams();
            if (valor) params.set("estado", valor);
            if (q) params.set("q", q);
            return (
              <Link
                key={valor}
                href={`/panel/cotizaciones${params.size ? `?${params}` : ""}`}
                className={estado === valor ? "ad-tab-active" : ""}
                aria-current={estado === valor ? "page" : undefined}
              >
                {etiqueta} <small>{valor ? (r.conteo[valor] ?? 0) : totalTodas}</small>
              </Link>
            );
          })}
        </nav>
        <form className="ad-filters" role="search">
          {estado && <input type="hidden" name="estado" value={estado} />}
          <label className="ad-search ad-search-inline">
            <Search size={17} />
            <span className="rc-sr-only">Buscar cotizaciones</span>
            <input name="q" type="search" defaultValue={q} placeholder="Número o cliente…" />
          </label>
          <button type="submit" className="ad-btn">Buscar</button>
        </form>
        {r.filas.length === 0 ? (
          <Vacio>No hay cotizaciones con ese filtro.</Vacio>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>N.°</th>
                  <th>Cliente</th>
                  <th>Detalle</th>
                  <th>Fecha</th>
                  <th>Vigente hasta</th>
                  <th>Total</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {r.filas.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link href={`/panel/cotizaciones/${c.id}`} className="ad-code">
                        COT-{c.numero}
                      </Link>
                    </td>
                    <td>
                      {c.cliente}
                      {c.origen === "CATALOGO" && (
                        <>
                          {" "}
                          <Badge tono="violet">Web</Badge>
                        </>
                      )}
                    </td>
                    <td className="ad-muted">{c.detalle}</td>
                    <td className="ad-nowrap">{formatearFecha(c.fecha.toISOString().slice(0, 10))}</td>
                    <td className="ad-nowrap">{formatearFecha(c.vigenteHasta)}</td>
                    <td className="ad-nowrap">
                      <strong>{soles(c.totalCentimos)}</strong>
                    </td>
                    <td>
                      <EstadoCotizacionBadge estado={c.estado} />
                      {c.pedido && (
                        <Link href={`/panel/pedidos/${c.pedido.id}`} className="ad-link ad-mini">
                          {" "}
                          → #{c.pedido.numero}
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginacion
          pagina={pagina}
          paginas={Math.max(1, Math.ceil(r.total / POR_PAGINA_COTIZACIONES))}
          total={r.total}
          base="/panel/cotizaciones"
          params={{ q, estado }}
        />
      </Tarjeta>
    </div>
  );
}
