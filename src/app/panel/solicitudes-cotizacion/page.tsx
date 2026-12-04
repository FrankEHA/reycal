// Solicitudes enviadas desde el catálogo público, con búsqueda, estado y paginación.
import Link from "next/link";
import { Search } from "lucide-react";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { listarSolicitudes } from "@/features/solicitudes-cotizacion/queries";
import { estados } from "@/features/solicitudes-cotizacion/schemas";
import { soles } from "@/lib/format";
import { formatearFecha, hoyLima } from "@/lib/fechas";
import { EstadoSolicitud } from "@/features/solicitudes-cotizacion/components/estado-solicitud";
import { PageHead, Paginacion, Tarjeta, Vacio } from "@/features/admin/components/ui";

const ETIQUETA = { NUEVA: "Nuevas", CONTACTADA: "Contactadas", CONVERTIDA: "Convertidas", DESCARTADA: "Descartadas" };

export default async function Page({ searchParams }: PageProps<"/panel/solicitudes-cotizacion">) {
  await exigirPermisoPagina("solicitudes");
  const params = await searchParams;
  const buscar = (typeof params.buscar === "string" ? params.buscar : "").slice(0, 120);
  const estado = estados.includes(params.estado as (typeof estados)[number]) ? (params.estado as string) : "";
  const pagina = Math.floor(Math.max(1, Math.min(100000, Number(params.pagina) || 1)));
  const { rows, total } = await listarSolicitudes(buscar, estado, pagina);

  return (
    <div className="ad-page">
      <PageHead
        titulo="Solicitudes web"
        descripcion="Pedidos de cotización enviados desde el catálogo público. Desde cada una puedes crear la cotización."
      />
      <Tarjeta>
        <nav className="ad-tabs" aria-label="Filtrar por estado">
          {["", ...estados].map((e) => {
            const q = new URLSearchParams();
            if (e) q.set("estado", e);
            if (buscar) q.set("buscar", buscar);
            return (
              <Link
                key={e}
                href={`/panel/solicitudes-cotizacion${q.size ? `?${q}` : ""}`}
                className={estado === e ? "ad-tab-active" : ""}
              >
                {e ? ETIQUETA[e as keyof typeof ETIQUETA] : "Todas"}
              </Link>
            );
          })}
        </nav>
        <form className="ad-filters" role="search">
          {estado && <input type="hidden" name="estado" value={estado} />}
          <label className="ad-search ad-search-inline">
            <Search size={17} />
            <span className="rc-sr-only">Buscar solicitudes</span>
            <input name="buscar" defaultValue={buscar} maxLength={120} placeholder="Código, nombre, celular o prenda" />
          </label>
          <button type="submit" className="ad-btn">Buscar</button>
        </form>
        {rows.length === 0 ? (
          <Vacio>No hay solicitudes con ese filtro.</Vacio>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Fecha</th>
                  <th>Solicitante</th>
                  <th>Prenda</th>
                  <th>Cant.</th>
                  <th>Referencial</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link href={`/panel/solicitudes-cotizacion/${r.id}`} className="ad-code">
                        {r.codigo}
                      </Link>
                    </td>
                    <td className="ad-nowrap">{formatearFecha(hoyLima(r.creadoEn))}</td>
                    <td>
                      {r.nombre}
                      <small className="ad-block ad-muted">+51 {r.whatsapp}</small>
                    </td>
                    <td className="ad-muted">{r.prendaNombre}</td>
                    <td>{r.cantidad}</td>
                    <td className="ad-nowrap">{soles(r.totalCentimos)}</td>
                    <td>
                      <EstadoSolicitud estado={r.estado} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginacion
          pagina={pagina}
          paginas={Math.max(1, Math.ceil(total / 25))}
          total={total}
          base="/panel/solicitudes-cotizacion"
          params={{ buscar, estado }}
        />
      </Tarjeta>
    </div>
  );
}
