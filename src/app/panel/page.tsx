// Inicio del panel: pedidos por etapa, por vencer y próximas entregas (datos reales).
// Cada sección llega por streaming en su propio Suspense.
import { Suspense } from "react";
import Link from "next/link";
import { AlertTriangle, ClipboardList, FileText, Inbox, Plus, Scissors } from "lucide-react";
import { exigirPersonal } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { puede } from "@/config/permissions";
import { soles } from "@/lib/format";
import { fechaDeIso, formatearFecha, hoyLima } from "@/lib/fechas";
import { ESTADOS_PEDIDO, ETIQUETA_ESTADO, etiquetaVencimiento, type EstadoPedido } from "@/lib/pedidos/estados";
import { buscarPedidos, contarPorVencer } from "@/features/pedidos/servicio";
import type { UsuarioSesion } from "@/lib/servicio";
import { Aviso, EstadoPedidoBadge, Kpi, Nota, PageHead, Tarjeta, Vacio, Vencimiento } from "@/features/admin/components/ui";

const COLORES: Record<EstadoPedido, string> = {
  REGISTRADO: "#cbd5e1",
  EN_CONFECCION: "#16a34a",
  CONTROL_CALIDAD: "#f97316",
  EN_ALMACEN: "#bef264",
  ENTREGADO: "#0ea5e9",
};

function Bloque({ alto = 140 }: { alto?: number }) {
  return <section className="ad-card" aria-hidden="true"><span className="ad-sk" style={{ height: alto, width: "100%" }} /></section>;
}

export default async function Page({ searchParams }: PageProps<"/panel">) {
  const [usuario, sp] = await Promise.all([exigirPersonal(), searchParams]);
  return (
    <div className="ad-page">
      <PageHead
        titulo={`¡Hola, ${usuario.nombre.split(" ")[0]}!`}
        descripcion="Resumen de la producción de hoy."
        acciones={
          puede(usuario.rol, "pedidosEditar") && (
            <Link href="/panel/pedidos/nuevo" className="ad-btn ad-btn-primary">
              <Plus size={18} /> Nuevo pedido
            </Link>
          )
        }
      />
      {sp["sin-permiso"] && <Aviso tono="alerta">Tu rol no tiene acceso a esa sección.</Aviso>}
      <Suspense fallback={<Bloque alto={130} />}>
        <Indicadores usuario={usuario} />
      </Suspense>
      <div className="ad-grid">
        <Suspense fallback={<Bloque alto={360} />}>
          <Etapas />
        </Suspense>
        <Suspense fallback={<Bloque alto={360} />}>
          <Proximas usuario={usuario} />
        </Suspense>
      </div>
    </div>
  );
}

async function Indicadores({ usuario }: { usuario: UsuarioSesion }) {
  const hoy = hoyLima();
  const verCotizaciones = puede(usuario.rol, "cotizaciones");
  const [porEstado, porVencer, abiertas, solicitudes] = await Promise.all([
    prisma.pedido.groupBy({ by: ["estado"], _count: { _all: true } }),
    contarPorVencer(prisma, hoy),
    verCotizaciones
      ? prisma.cotizacion.count({
          where: { estado: { in: ["PENDIENTE", "ACEPTADA"] }, vigenteHasta: { gte: fechaDeIso(hoy) } },
        })
      : 0,
    verCotizaciones ? prisma.solicitudCotizacion.count({ where: { estado: "NUEVA" } }) : 0,
  ]);
  const c = Object.fromEntries(porEstado.map((g) => [g.estado, g._count._all])) as Partial<Record<EstadoPedido, number>>;
  const activos = ESTADOS_PEDIDO.filter((e) => e !== "ENTREGADO").reduce((s, e) => s + (c[e] ?? 0), 0);
  return (
    <>
      {porVencer > 0 && (
        <Link href="/panel/taller?porVencer=1" className="ad-aviso ad-aviso-alerta ad-aviso-link">
          <AlertTriangle size={18} />
          <div>
            <strong>
              {porVencer === 1 ? "1 pedido vence en los próximos 3 días" : `${porVencer} pedidos vencen en los próximos 3 días`}
            </strong>{" "}
            · Ver en el tablero
          </div>
        </Link>
      )}
      <section className="ad-kpis" aria-label="Indicadores">
        <Kpi titulo="Pedidos activos" valor={String(activos)} Icon={ClipboardList} tono="green" href="/panel/pedidos">
          <Nota>Sin contar entregados</Nota>
        </Kpi>
        <Kpi
          titulo="En taller"
          valor={String((c.EN_CONFECCION ?? 0) + (c.CONTROL_CALIDAD ?? 0))}
          Icon={Scissors}
          tono="lime"
          href="/panel/taller"
        >
          <Nota>Confección y control de calidad</Nota>
        </Kpi>
        <Kpi titulo="Por vencer" valor={String(porVencer)} Icon={AlertTriangle} tono={porVencer ? "red" : "gray"} href="/panel/pedidos?porVencer=1">
          <Nota>Entrega en 3 días o menos</Nota>
        </Kpi>
        {verCotizaciones ? (
          <Kpi titulo="Cotizaciones abiertas" valor={String(abiertas)} Icon={FileText} tono="sky" href="/panel/cotizaciones">
            <Nota>
              {solicitudes > 0 ? (
                <>
                  <Inbox size={13} /> {solicitudes} solicitud(es) web nuevas
                </>
              ) : (
                "Pendientes o aceptadas"
              )}
            </Nota>
          </Kpi>
        ) : (
          <Kpi titulo="Registrados" valor={String(c.REGISTRADO ?? 0)} Icon={FileText} tono="sky" href="/panel/taller">
            <Nota>Listos para empezar</Nota>
          </Kpi>
        )}
      </section>
    </>
  );
}

async function Etapas() {
  const porEstado = await prisma.pedido.groupBy({ by: ["estado"], _count: { _all: true } });
  const c = Object.fromEntries(porEstado.map((g) => [g.estado, g._count._all])) as Partial<Record<EstadoPedido, number>>;
  const total = ESTADOS_PEDIDO.reduce((s, e) => s + (c[e] ?? 0), 0);
  const activos = total - (c.ENTREGADO ?? 0);
  const r = 70;
  const circ = 2 * Math.PI * r;
  const largos = ESTADOS_PEDIDO.map((e) => (total ? ((c[e] ?? 0) / total) * circ : 0));
  const inicios = largos.map((_, i) => largos.slice(0, i).reduce((s, l) => s + l, 0));
  return (
    <Tarjeta titulo="Pedidos por etapa" verMas="/panel/taller">
      <ul className="ad-legend">
        {ESTADOS_PEDIDO.map((e) => (
          <li key={e}>
            <i style={{ background: COLORES[e] }} />
            <span>{ETIQUETA_ESTADO[e]}</span>
            <strong>{c[e] ?? 0}</strong>
          </li>
        ))}
      </ul>
      <div className="ad-donut">
        <svg viewBox="0 0 200 200" role="img" aria-label="Distribución de pedidos por etapa">
          <circle cx="100" cy="100" r={r} fill="none" stroke="var(--ad-soft)" strokeWidth="34" />
          {ESTADOS_PEDIDO.map((e, i) =>
            largos[i] > 0 ? (
              <circle
                key={e}
                cx="100"
                cy="100"
                r={r}
                fill="none"
                stroke={COLORES[e]}
                strokeWidth="34"
                strokeDasharray={`${Math.max(0, largos[i] - (largos[i] < circ ? 2 : 0))} ${circ}`}
                strokeDashoffset={-inicios[i]}
                transform="rotate(-90 100 100)"
              />
            ) : null,
          )}
        </svg>
        <div className="ad-donut-center">
          <span>Pedidos activos</span>
          <strong>{activos}</strong>
        </div>
      </div>
    </Tarjeta>
  );
}

async function Proximas({ usuario }: { usuario: UsuarioSesion }) {
  const hoy = hoyLima();
  const r = await buscarPedidos(prisma, usuario, { activos: true }, hoy);
  const proximos = r.filas.slice(0, 6);
  return (
    <Tarjeta titulo="Próximas entregas" verMas="/panel/pedidos">
      {proximos.length === 0 ? (
        <Vacio>No hay pedidos activos.</Vacio>
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>N.° pedido</th>
                <th>Cliente</th>
                <th>Entrega</th>
                <th>Estado</th>
                {r.verPrecios && <th>Saldo</th>}
              </tr>
            </thead>
            <tbody>
              {proximos.map((p) => (
                <tr key={p.id} className={p.porVencer ? "ad-fila-alerta" : ""}>
                  <td>
                    <Link href={`/panel/pedidos/${p.id}`} className="ad-code">
                      #{p.numero}
                    </Link>
                  </td>
                  <td>{p.cliente}</td>
                  <td className="ad-nowrap">
                    {formatearFecha(p.fechaEntrega)}
                    {p.porVencer && <Vencimiento texto={etiquetaVencimiento(p.fechaEntrega, hoy)} />}
                  </td>
                  <td>
                    <EstadoPedidoBadge estado={p.estado} />
                  </td>
                  {r.verPrecios && (
                    <td className={`ad-nowrap ${(p.saldoCentimos ?? 0) > 0 ? "ad-debt" : "ad-paid"}`}>
                      {soles(Math.max(0, p.saldoCentimos ?? 0))}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Tarjeta>
  );
}
