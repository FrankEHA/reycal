// Pedidos en almacén (RF-07) con aviso por WhatsApp y registro de entrega (RF-08, HU-09).
import Link from "next/link";
import { Search } from "lucide-react";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { soles } from "@/lib/format";
import { formatearFecha, hoyLima } from "@/lib/fechas";
import { listarAlmacen } from "@/features/almacen/servicio";
import { AvisoWhatsappButton } from "@/features/almacen/components/aviso-whatsapp-button";
import { RegistrarEntrega } from "@/features/almacen/components/entrega-form";
import { EstadoPagoBadge } from "@/features/pagos/components/resumen-saldo";
import { PageHead, Paginacion, Tarjeta, Vacio } from "@/features/admin/components/ui";

const txt = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function Page({ searchParams }: PageProps<"/panel/almacen">) {
  const usuario = await exigirPermisoPagina("entregas");
  const sp = await searchParams;
  const q = txt(sp.q);
  const pago = ["saldo", "pagado"].includes(txt(sp.pago)) ? txt(sp.pago) : "";
  const pagina = Math.max(1, Number(txt(sp.pagina)) || 1);
  const r = await listarAlmacen(prisma, usuario, { q, pago, pagina }, hoyLima());
  const pestanas = [
    ["", `Todos (${r.conSaldo + r.pagados})`],
    ["saldo", `Con saldo (${r.conSaldo})`],
    ["pagado", `Pagados (${r.pagados})`],
  ] as const;

  return (
    <div className="ad-page">
      <PageHead
        titulo="Almacén y entregas"
        descripcion="Pedidos terminados listos para recoger. Avisa al cliente por WhatsApp y registra la entrega."
      />
      <Tarjeta>
        <nav className="ad-tabs" aria-label="Filtrar por pago">
          {pestanas.map(([valor, texto]) => {
            const params = new URLSearchParams();
            if (valor) params.set("pago", valor);
            if (q) params.set("q", q);
            return (
              <Link
                key={valor}
                href={`/panel/almacen${params.size ? `?${params}` : ""}`}
                className={pago === valor ? "ad-tab-active" : ""}
                aria-current={pago === valor ? "page" : undefined}
              >
                {texto}
              </Link>
            );
          })}
        </nav>
        <form className="ad-filters" role="search">
          {pago && <input type="hidden" name="pago" value={pago} />}
          <label className="ad-search ad-search-inline">
            <Search size={17} />
            <span className="rc-sr-only">Buscar en almacén</span>
            <input name="q" type="search" defaultValue={q} placeholder="Cliente o N.° de pedido…" />
          </label>
          <button type="submit" className="ad-btn">Buscar</button>
        </form>
        {r.filas.length === 0 ? (
          <Vacio>No hay pedidos en almacén con ese filtro.</Vacio>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>N.° pedido</th>
                  <th>Cliente</th>
                  <th>Entrega</th>
                  <th>En almacén</th>
                  <th>Saldo</th>
                  <th>Aviso</th>
                  <th>Entrega</th>
                </tr>
              </thead>
              <tbody>
                {r.filas.map((f) => (
                  <tr key={f.id}>
                    <td>
                      <Link href={`/panel/pedidos/${f.id}`} className="ad-code">
                        #{f.numero}
                      </Link>
                    </td>
                    <td>{f.cliente}</td>
                    <td className="ad-nowrap">{formatearFecha(f.fechaEntrega)}</td>
                    <td className="ad-nowrap">
                      {f.diasEnAlmacen === null ? "—" : f.diasEnAlmacen === 0 ? "Hoy" : `${f.diasEnAlmacen} día(s)`}
                    </td>
                    <td className="ad-nowrap">
                      <EstadoPagoBadge estado={f.estadoPago} />
                      {f.saldoCentimos > 0 && <small className="ad-block ad-debt">{soles(f.saldoCentimos)}</small>}
                    </td>
                    <td>
                      <AvisoWhatsappButton pedidoId={f.id} enlace={f.enlaceAviso} />
                      {f.avisadoEl && (
                        <small className="ad-block ad-muted">Avisado el {formatearFecha(hoyLima(f.avisadoEl)).slice(0, 5)}</small>
                      )}
                    </td>
                    <td>
                      <RegistrarEntrega pedidoId={f.id} numero={f.numero} habilitado={f.puedeEntregar} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginacion pagina={r.pagina} paginas={r.paginas} total={r.total} base="/panel/almacen" params={{ q, pago }} />
      </Tarjeta>
    </div>
  );
}
