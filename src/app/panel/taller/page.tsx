// Tablero de pedidos por estado (RF-04) con alerta de vencimiento (HU-06).
// Solo ADMIN y TALLER mueven pedidos; el resto lo ve en modo lectura.
import Link from "next/link";
import { AlertTriangle, CalendarDays, X } from "lucide-react";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { formatearFecha, hoyLima } from "@/lib/fechas";
import { ESTADOS_PEDIDO, ETIQUETA_ESTADO, etiquetaVencimiento } from "@/lib/pedidos/estados";
import { tableroPedidos } from "@/features/pedidos/servicio";
import { EstadoAcciones } from "@/features/pedidos/components/estado-acciones";
import { PageHead, Vencimiento } from "@/features/admin/components/ui";

const COLOR = {
  REGISTRADO: "#94a3b8",
  EN_CONFECCION: "#16a34a",
  CONTROL_CALIDAD: "#f97316",
  EN_ALMACEN: "#65a30d",
  ENTREGADO: "#0ea5e9",
} as const;

export default async function Page({ searchParams }: PageProps<"/panel/taller">) {
  const usuario = await exigirPermisoPagina("pedidosVer");
  const sp = await searchParams;
  const soloPorVencer = sp.porVencer === "1";
  const hoy = hoyLima();
  const { tarjetas, totales, porVencer, puedeMover, puedeEntregar } = await tableroPedidos(
    prisma,
    usuario,
    { soloPorVencer },
    hoy,
  );

  return (
    <div className="ad-page">
      <PageHead
        titulo="Pedidos por estado"
        descripcion={
          puedeMover
            ? "Mueve cada pedido a su siguiente etapa. Cada cambio queda en el historial."
            : "Vista de la producción. Solo el taller y el administrador cambian estados."
        }
      />
      {porVencer > 0 &&
        (soloPorVencer ? (
          <div className="ad-aviso ad-aviso-alerta">
            <AlertTriangle size={18} />
            <div>
              Mostrando solo los <b>{porVencer}</b> pedido(s) que vencen en los próximos 3 días.{" "}
              <Link href="/panel/taller" className="ad-link">
                <X size={13} /> Ver todos
              </Link>
            </div>
          </div>
        ) : (
          <Link href="/panel/taller?porVencer=1" className="ad-aviso ad-aviso-alerta ad-aviso-link">
            <AlertTriangle size={18} />
            <div>
              <strong>
                {porVencer === 1
                  ? "1 pedido vence en los próximos 3 días"
                  : `${porVencer} pedidos vencen en los próximos 3 días`}
              </strong>{" "}
              · Clic para filtrarlos
            </div>
          </Link>
        ))}

      <div className="ad-kanban ad-kanban-5">
        {ESTADOS_PEDIDO.map((estado) => {
          const col = tarjetas.filter((t) => t.estado === estado);
          const totalCol = totales[estado] ?? 0;
          return (
            <section key={estado} className="ad-kanban-col" aria-label={ETIQUETA_ESTADO[estado]}>
              <h2>
                <i style={{ background: COLOR[estado] }} /> {ETIQUETA_ESTADO[estado]}
                <small>{totalCol}</small>
              </h2>
              {col.length === 0 && <p className="ad-kanban-vacio">Sin pedidos</p>}
              {col.map((t) => (
                <article key={t.id} className={`ad-job ${t.porVencer ? "ad-job-alerta" : ""}`}>
                  <div className="ad-job-head">
                    <Link href={`/panel/pedidos/${t.id}`} className="ad-code">
                      #{t.numero}
                    </Link>
                    {t.porVencer && <Vencimiento texto={etiquetaVencimiento(t.fechaEntrega, hoy)} />}
                  </div>
                  <strong>{t.cliente}</strong>
                  <p>
                    {t.prendaPrincipal} · {t.cantidad} prenda(s)
                  </p>
                  <div className="ad-job-foot">
                    <span>
                      <CalendarDays size={14} /> {formatearFecha(t.fechaEntrega)}
                    </span>
                  </div>
                  <EstadoAcciones
                    pedidoId={t.id}
                    numero={t.numero}
                    estado={t.estado}
                    puedeMover={puedeMover}
                    entrega={puedeEntregar && t.saldoCentimos !== null ? { habilitado: t.saldoCentimos <= 0 } : null}
                    compacto
                  />
                </article>
              ))}
              {totalCol > col.length && (
                <Link href={`/panel/pedidos?estado=${estado}`} className="ad-kanban-vacio ad-link">
                  {estado === "ENTREGADO" ? "Últimos entregados · " : ""}Ver los {totalCol} en Pedidos
                </Link>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
