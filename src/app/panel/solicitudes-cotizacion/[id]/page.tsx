// Detalle privado de una solicitud web; las notas internas nunca se exponen en la API pública.
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { soles } from "@/lib/format";
import { formatearFecha, formatearFechaHora, isoDeFecha } from "@/lib/fechas";
import { etiquetasPersonalizacion } from "@/features/solicitudes-cotizacion/schemas";
import { GestionSolicitud } from "@/features/solicitudes-cotizacion/components/gestion-solicitud";
import { EstadoSolicitud } from "@/features/solicitudes-cotizacion/components/estado-solicitud";
import { Aviso, PageHead, Tarjeta } from "@/features/admin/components/ui";

export default async function Page({ params }: PageProps<"/panel/solicitudes-cotizacion/[id]">) {
  await exigirPermisoPagina("solicitudes");
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const row = await prisma.solicitudCotizacion.findUnique({
    where: { id },
    include: { cotizacion: { select: { id: true, numero: true } } },
  });
  if (!row) notFound();
  const tallas =
    row.tallas && typeof row.tallas === "object" && !Array.isArray(row.tallas)
      ? Object.entries(row.tallas)
          .filter(([, v]) => Number(v) > 0)
          .map(([t, v]) => `${t}: ${v}`)
          .join(" · ")
      : "";
  const abierta = (row.estado === "NUEVA" || row.estado === "CONTACTADA") && !row.cotizacion;
  const campos: [string, React.ReactNode][] = [
    ["Solicitante", row.nombre],
    ["WhatsApp", `+51 ${row.whatsapp}`],
    ["Correo", row.email || "No indicado"],
    ["Tipo", row.tipoCliente === "PERSONA" ? "Persona" : "Institución / equipo"],
    ["Prenda", row.prendaNombre],
    ["Cantidad aproximada", row.cantidad],
    ["Tela o material", row.material],
    [
      "Personalización",
      etiquetasPersonalizacion[row.personalizacion as keyof typeof etiquetasPersonalizacion] || row.personalizacion,
    ],
    ["Tallas", row.listaPosterior ? "Enviará la lista después" : tallas || "—"],
    ["Fecha solicitada", formatearFecha(isoDeFecha(row.fechaNecesaria))],
    ["Precio referencial", `${soles(row.totalCentimos)} (${row.descuentoPorcentaje} % dto.)`],
    ["Autorizó contacto", row.aceptaContacto ? formatearFechaHora(row.consentimientoEn) : "No"],
  ];

  return (
    <div className="ad-page">
      <PageHead
        titulo={row.codigo}
        descripcion={`Recibida el ${formatearFechaHora(row.creadoEn)}`}
        volver={{ href: "/panel/solicitudes-cotizacion", texto: "Solicitudes web" }}
        acciones={
          abierta && (
            <Link href={`/panel/cotizaciones/nueva?solicitud=${row.id}`} className="ad-btn ad-btn-primary">
              <FileText size={17} /> Crear cotización
            </Link>
          )
        }
      />
      {row.cotizacion && (
        <Aviso tono="exito">
          Se creó la cotización{" "}
          <Link href={`/panel/cotizaciones/${row.cotizacion.id}`} className="ad-link">
            <b>COT-{row.cotizacion.numero}</b>
          </Link>{" "}
          a partir de esta solicitud.
        </Aviso>
      )}
      <div className="ad-grid ad-grid-rev">
        <Tarjeta titulo="Datos de la solicitud" acciones={<EstadoSolicitud estado={row.estado} />}>
          <dl className="ad-dl">
            {campos.map(([k, v]) => (
              <div key={k} className="ad-dl-fila">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <h3 className="ad-subtitulo">Detalles del diseño</h3>
          <p className="ad-observaciones">{row.detalles || "Sin detalles adicionales"}</p>
        </Tarjeta>
        <Tarjeta titulo="Gestión">
          <GestionSolicitud id={row.id} estado={row.estado} initialNotes={row.notasInternas} />
        </Tarjeta>
      </div>
    </div>
  );
}
