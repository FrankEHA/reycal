// Reportes (RF-09, solo ADMIN): indicadores, gráficos, clientes con saldo y descargas.
import Link from "next/link";
import { CalendarCheck, ClipboardList, FileDown, FileSpreadsheet, Search, Wallet, TrendingUp } from "lucide-react";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { soles } from "@/lib/format";
import { formatearFecha, hoyLima } from "@/lib/fechas";
import { ETIQUETA_ESTADO } from "@/lib/pedidos/estados";
import { ErrorServicio } from "@/lib/servicio";
import { MAX_FILAS_SALDOS, obtenerReporte, periodoPorDefecto } from "@/features/reportes/servicio";
import { PedidosPorEtapaChart } from "@/features/reportes/components/pedidos-por-etapa-chart";
import { IngresosChart } from "@/features/reportes/components/ingresos-chart";
import { EstadoPedidoBadge, Aviso, Kpi, Nota, PageHead, Tarjeta, Vacio } from "@/features/admin/components/ui";

const txt = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
// Etiquetas cortas solo para el eje del gráfico (el tooltip y la tabla usan las completas).
const CORTO = { REGISTRADO: "Registrado", EN_CONFECCION: "Confección", CONTROL_CALIDAD: "Calidad", EN_ALMACEN: "Almacén", ENTREGADO: "Entregado" } as const;

export default async function Page({ searchParams }: PageProps<"/panel/reportes">) {
  const usuario = await exigirPermisoPagina("reportes");
  const sp = await searchParams;
  const hoy = hoyLima();
  // Selector de mes (aaaa-mm) o rango libre.
  const mes = /^\d{4}-\d{2}$/.test(txt(sp.mes)) ? txt(sp.mes) : "";
  const periodo = mes ? periodoPorDefecto(`${mes}-01`) : { desde: txt(sp.desde), hasta: txt(sp.hasta) };

  let r;
  try {
    r = await obtenerReporte(prisma, usuario, periodo, hoy);
  } catch (e) {
    if (!(e instanceof ErrorServicio)) throw e;
    return (
      <div className="ad-page">
        <PageHead titulo="Reportes" />
        <Aviso tono="alerta">{e.message}</Aviso>
        <Link href="/panel/reportes" className="ad-btn">Volver al mes actual</Link>
      </div>
    );
  }
  const i = r.indicadores;
  const q = `desde=${r.desde}&hasta=${r.hasta}`;
  const totalSemanas = r.ingresosPorSemana.reduce((s, x) => s + x.centimos, 0);

  return (
    <div className="ad-page">
      <PageHead
        titulo="Reportes"
        descripcion={`Del ${formatearFecha(r.desde)} al ${formatearFecha(r.hasta)}.`}
        acciones={
          <>
            <a href={`/api/excel/reportes?${q}`} className="ad-btn" download>
              <FileSpreadsheet size={17} /> Exportar Excel
            </a>
            <a href={`/api/pdf/reporte?${q}`} className="ad-btn" download>
              <FileDown size={17} /> Exportar PDF
            </a>
          </>
        }
      />
      <Tarjeta>
        <form className="ad-filters ad-filters-grid" role="search">
          <label>
            Mes
            <input type="month" name="mes" defaultValue={mes || r.desde.slice(0, 7)} max={hoy.slice(0, 7)} />
          </label>
          <div className="ad-filters-actions">
            <button type="submit" className="ad-btn ad-btn-primary">
              <Search size={16} /> Ver mes
            </button>
          </div>
        </form>
        <form className="ad-filters ad-filters-grid ad-filtros-rango" role="search">
          <label>
            Desde
            <input type="date" name="desde" defaultValue={r.desde} />
          </label>
          <label>
            Hasta
            <input type="date" name="hasta" defaultValue={r.hasta} />
          </label>
          <div className="ad-filters-actions">
            <button type="submit" className="ad-btn">Ver rango</button>
          </div>
        </form>
      </Tarjeta>

      <section className="ad-kpis" aria-label="Indicadores del periodo">
        <Kpi titulo="Pedidos del periodo" valor={String(i.pedidos)} Icon={ClipboardList} tono="green">
          <Nota>Registrados en el periodo</Nota>
        </Kpi>
        <Kpi titulo="Ingresos cobrados" valor={soles(i.ingresosCentimos)} Icon={TrendingUp} tono="lime">
          <Nota>{i.pagos} pago(s), sin anulados</Nota>
        </Kpi>
        <Kpi titulo="Saldos pendientes" valor={soles(i.saldosPendientesCentimos)} Icon={Wallet} tono="red">
          <Nota>{i.pedidosConSaldo} pedido(s) · al día de hoy</Nota>
        </Kpi>
        <Kpi titulo="Entregas a tiempo" valor={`${i.porcentajeATiempo} %`} Icon={CalendarCheck} tono="sky">
          <Nota>
            {i.entregadosATiempo} de {i.entregados} entregados en el periodo
          </Nota>
        </Kpi>
      </section>

      <div className="ad-grid ad-grid-even">
        <Tarjeta titulo="Pedidos por estado">
          <PedidosPorEtapaChart datos={r.porEstado.map((e) => ({ etapa: CORTO[e.estado], completo: ETIQUETA_ESTADO[e.estado], pedidos: e.cantidad }))} />
          <details className="ad-tabla-datos">
            <summary>Ver como tabla</summary>
            <table className="ad-table ad-table-compact">
              <tbody>
                {r.porEstado.map((e) => (
                  <tr key={e.estado}>
                    <td>{ETIQUETA_ESTADO[e.estado]}</td>
                    <td>{e.cantidad}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </Tarjeta>
        <Tarjeta titulo="Ingresos por semana">
          {r.ingresosPorSemana.length === 0 ? (
            <Vacio>No hay pagos en el periodo.</Vacio>
          ) : (
            <IngresosChart datos={r.ingresosPorSemana.map((s) => ({ semana: formatearFecha(s.semana).slice(0, 5), soles: s.centimos / 100 }))} />
          )}
          <details className="ad-tabla-datos">
            <summary>Ver como tabla</summary>
            <table className="ad-table ad-table-compact">
              <tbody>
                {r.ingresosPorSemana.map((s) => (
                  <tr key={s.semana}>
                    <td>Semana del {formatearFecha(s.semana)}</td>
                    <td>{soles(s.centimos)}</td>
                  </tr>
                ))}
                <tr>
                  <td>
                    <b>Total</b>
                  </td>
                  <td>
                    <b>{soles(totalSemanas)}</b>
                  </td>
                </tr>
              </tbody>
            </table>
          </details>
        </Tarjeta>
      </div>

      <Tarjeta titulo={`Clientes con saldo pendiente (${i.pedidosConSaldo})`}>
        {r.saldos.length === 0 ? (
          <Vacio>No hay saldos pendientes.</Vacio>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>N.° pedido</th>
                  <th>Cliente</th>
                  <th>Entrega</th>
                  <th>Estado</th>
                  <th>Saldo</th>
                </tr>
              </thead>
              <tbody>
                {r.saldos.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/panel/pedidos/${s.id}#pagos`} className="ad-code">
                        #{s.numero}
                      </Link>
                    </td>
                    <td>{s.cliente}</td>
                    <td className="ad-nowrap">{formatearFecha(s.fechaEntrega)}</td>
                    <td>
                      <EstadoPedidoBadge estado={s.estado} />
                    </td>
                    <td className="ad-nowrap ad-debt">{soles(s.saldoCentimos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {i.pedidosConSaldo > MAX_FILAS_SALDOS && (
          <p className="ad-hint">
            Se muestran los {MAX_FILAS_SALDOS} con entrega más próxima; el Excel incluye la misma lista y el total
            completo.
          </p>
        )}
      </Tarjeta>
    </div>
  );
}
