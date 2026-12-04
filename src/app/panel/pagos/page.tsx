// Pagos y caja (RF-06): pagos del día o de un rango, con totales por medio de pago.
import Link from "next/link";
import { Search } from "lucide-react";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { soles } from "@/lib/format";
import { formatearFecha, hoyLima } from "@/lib/fechas";
import { ETIQUETA_CONCEPTO, ETIQUETA_MEDIO, listarPagos } from "@/features/pagos/servicio";
import { Kpi, Nota, PageHead, Paginacion, Tarjeta, Vacio } from "@/features/admin/components/ui";
import { Banknote, Landmark, Smartphone, Wallet } from "lucide-react";

const txt = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function Page({ searchParams }: PageProps<"/panel/pagos">) {
  const usuario = await exigirPermisoPagina("pagos");
  const sp = await searchParams;
  const hoy = hoyLima();
  const r = await listarPagos(
    prisma,
    usuario,
    { desde: txt(sp.desde), hasta: txt(sp.hasta), pagina: Math.max(1, Number(txt(sp.pagina)) || 1) },
    hoy,
  );
  const totalPeriodo = r.porMedio.reduce((s, m) => s + m.centimos, 0);
  const esHoy = r.desde === hoy && r.hasta === hoy;

  return (
    <div className="ad-page">
      <PageHead
        titulo="Pagos y caja"
        descripcion={
          esHoy ? `Pagos registrados hoy, ${formatearFecha(hoy)}.` : `Pagos del ${formatearFecha(r.desde)} al ${formatearFecha(r.hasta)}.`
        }
      />
      <Tarjeta>
        <form className="ad-filters ad-filters-grid" role="search">
          <label>
            Desde
            <input type="date" name="desde" defaultValue={r.desde} max={hoy} />
          </label>
          <label>
            Hasta
            <input type="date" name="hasta" defaultValue={r.hasta} max={hoy} />
          </label>
          <div className="ad-filters-actions">
            <button type="submit" className="ad-btn ad-btn-primary">
              <Search size={16} /> Ver
            </button>
            {!esHoy && (
              <Link href="/panel/pagos" className="ad-btn ad-btn-ghost">
                Hoy
              </Link>
            )}
          </div>
        </form>
      </Tarjeta>
      <section className="ad-kpis" aria-label="Totales por medio de pago">
        <Kpi titulo="Total cobrado" valor={soles(totalPeriodo)} Icon={Wallet} tono="green">
          <Nota>Sin pagos anulados</Nota>
        </Kpi>
        {[
          ["Efectivo", ["EFECTIVO"], Banknote],
          ["Yape / Plin", ["YAPE", "PLIN"], Smartphone],
          ["Transferencia", ["TRANSFERENCIA"], Landmark],
        ].map(([titulo, medios, Icono]) => {
          const grupo = r.porMedio.filter((m) => (medios as string[]).includes(m.medio));
          return (
            <Kpi
              key={titulo as string}
              titulo={titulo as string}
              valor={soles(grupo.reduce((s, m) => s + m.centimos, 0))}
              Icon={Icono as typeof Banknote}
              tono="gray"
            >
              <Nota>{grupo.reduce((s, m) => s + m.cantidad, 0)} pago(s)</Nota>
            </Kpi>
          );
        })}
      </section>
      <Tarjeta titulo="Movimientos">
        {r.filas.length === 0 ? (
          <Vacio>No hay pagos en este periodo.</Vacio>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Pedido</th>
                  <th>Cliente</th>
                  <th>Concepto</th>
                  <th>Medio</th>
                  <th>Monto</th>
                  <th>Registró</th>
                </tr>
              </thead>
              <tbody>
                {r.filas.map((p) => (
                  <tr key={p.id} className={p.anulado ? "ad-fila-anulada" : ""}>
                    <td className="ad-nowrap">{formatearFecha(p.fecha)}</td>
                    <td>
                      <Link href={`/panel/pedidos/${p.pedidoId}#pagos`} className="ad-code">
                        #{p.numero}
                      </Link>
                    </td>
                    <td>{p.cliente}</td>
                    <td>
                      {ETIQUETA_CONCEPTO[p.concepto]}
                      {p.anulado && <small className="ad-block ad-anulado">Anulado</small>}
                    </td>
                    <td>{ETIQUETA_MEDIO[p.medio]}</td>
                    <td className="ad-nowrap">
                      <strong>{soles(p.montoCentimos)}</strong>
                    </td>
                    <td className="ad-muted">{p.registradoPor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginacion
          pagina={r.pagina}
          paginas={r.paginas}
          total={r.total}
          base="/panel/pagos"
          params={{ desde: esHoy ? "" : r.desde, hasta: esHoy ? "" : r.hasta }}
        />
      </Tarjeta>
    </div>
  );
}
