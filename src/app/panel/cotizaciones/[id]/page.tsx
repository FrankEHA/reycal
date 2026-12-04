// Detalle de cotización: importes, vigencia y conversión en pedido (RF-03).
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { soles } from "@/lib/format";
import { formatearFecha, hoyLima } from "@/lib/fechas";
import { obtenerCotizacion } from "@/features/cotizaciones/servicio";
import { CotizacionAcciones } from "@/features/cotizaciones/components/cotizacion-acciones";
import { EstadoCotizacionBadge } from "@/features/cotizaciones/components/estado-cotizacion";
import { Aviso, Badge, PageHead, Tarjeta } from "@/features/admin/components/ui";
import { obtenerAdelantoMinimo } from "@/features/pagos/servicio";
import { puede } from "@/config/permissions";

export default async function Page({ params, searchParams }: PageProps<"/panel/cotizaciones/[id]">) {
  const usuario = await exigirPermisoPagina("cotizaciones");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const num = Number(id);
  if (!Number.isSafeInteger(num) || num < 1) notFound();
  const hoy = hoyLima();
  const [c, minimo] = await Promise.all([obtenerCotizacion(prisma, usuario, num, hoy), obtenerAdelantoMinimo(prisma)]);
  if (!c) notFound();

  return (
    <div className="ad-page">
      <PageHead
        titulo={`Cotización COT-${c.numero}`}
        descripcion={
          <>
            {c.cliente.nombre} · emitida el {formatearFecha(c.creadoEn.toISOString().slice(0, 10))} por {c.creadoPor}
            {c.solicitud && (
              <>
                {" "}
                · desde la solicitud web{" "}
                <Link href={`/panel/solicitudes-cotizacion/${c.solicitud.id}`} className="ad-link">
                  {c.solicitud.codigo}
                </Link>
              </>
            )}
          </>
        }
        volver={{ href: "/panel/cotizaciones", texto: "Cotizaciones" }}
        acciones={
          <CotizacionAcciones
            id={c.id}
            estado={c.estado}
            hoy={hoy}
            puedeConvertir={c.puedeConvertir}
            total={c.total}
            adelantoConfig={
              puede(usuario.rol, "pagos") ? { porcentajeMinimo: minimo, esAdmin: usuario.rol === "ADMIN" } : undefined
            }
          />
        }
      />
      {sp.nueva && <Aviso tono="exito">Cotización guardada. Queda pendiente hasta que el cliente responda.</Aviso>}
      {c.estado === "VENCIDA" && (
        <Aviso tono="alerta">La vigencia terminó el {formatearFecha(c.vigenteHasta)}; ya no se puede convertir en pedido.</Aviso>
      )}
      {c.pedido && (
        <Aviso tono="exito">
          Convertida en el pedido{" "}
          <Link href={`/panel/pedidos/${c.pedido.id}`} className="ad-link">
            <b>#{c.pedido.numero}</b>
          </Link>
          .
        </Aviso>
      )}

      <Tarjeta
        titulo="Detalle"
        acciones={
          <span className="ad-head-actions">
            <EstadoCotizacionBadge estado={c.estado} />
            {c.origen === "CATALOGO" && <Badge tono="violet">Solicitud web</Badge>}
          </span>
        }
      >
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>Prenda</th>
                <th>Material</th>
                <th>Personalización</th>
                <th>Cantidad</th>
                <th>Precio unit.</th>
                <th>Importe</th>
              </tr>
            </thead>
            <tbody>
              {c.items.map((i) => (
                <tr key={i.id}>
                  <td>{i.prenda}</td>
                  <td className="ad-muted">{i.material ?? "—"}</td>
                  <td className="ad-muted">{i.personalizacion || "—"}</td>
                  <td>{i.cantidad}</td>
                  <td className="ad-nowrap">{soles(i.precioUnitarioCentimos)}</td>
                  <td className="ad-nowrap">{soles(i.cantidad * i.precioUnitarioCentimos)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="ad-totales">
          <div>
            <dt>Subtotal</dt>
            <dd>{soles(c.subtotal)}</dd>
          </div>
          <div>
            <dt>Descuento ({c.porcentajeDescuento} %)</dt>
            <dd>{c.descuento ? `− ${soles(c.descuento)}` : soles(0)}</dd>
          </div>
          <div className="ad-total">
            <dt>Total</dt>
            <dd>{soles(c.total)}</dd>
          </div>
        </dl>
        <p className="ad-vigencia">Vigente hasta {formatearFecha(c.vigenteHasta)}</p>
        {c.observaciones && <p className="ad-observaciones">{c.observaciones}</p>}
      </Tarjeta>
    </div>
  );
}
