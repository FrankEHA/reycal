// Nueva cotización (RF-03). Con ?solicitud=ID se precarga desde una solicitud web (origen CATALOGO).
import { notFound } from "next/navigation";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { hoyLima } from "@/lib/fechas";
import { obtenerCatalogo } from "@/features/catalogo/servicio";
import { prepararDesdeSolicitud } from "@/features/cotizaciones/servicio";
import { CotizacionForm } from "@/features/cotizaciones/components/cotizacion-form";
import { Aviso, PageHead } from "@/features/admin/components/ui";
import type { ClienteDatos } from "@/features/clientes/components/cliente-form";

export default async function Page({ searchParams }: PageProps<"/panel/cotizaciones/nueva">) {
  const usuario = await exigirPermisoPagina("cotizaciones");
  const sp = await searchParams;
  const solicitudId = Number(typeof sp.solicitud === "string" ? sp.solicitud : NaN);
  const desdeSolicitud = Number.isSafeInteger(solicitudId) && solicitudId > 0;
  const [catalogo, pre] = await Promise.all([
    obtenerCatalogo(prisma),
    desdeSolicitud ? prepararDesdeSolicitud(prisma, usuario, solicitudId) : null,
  ]);
  if (desdeSolicitud && !pre) notFound();

  return (
    <div className="ad-page">
      <PageHead
        titulo="Nueva cotización"
        descripcion={
          pre
            ? `Datos precargados desde la solicitud web ${pre.solicitud.codigo}.`
            : "Elige el cliente y las prendas; el precio se completa desde la lista de precios."
        }
        volver={
          pre
            ? { href: `/panel/solicitudes-cotizacion/${pre.solicitud.id}`, texto: pre.solicitud.codigo }
            : { href: "/panel/cotizaciones", texto: "Cotizaciones" }
        }
      />
      {pre && !pre.solicitud.abierta && (
        <Aviso tono="alerta">Esta solicitud ya fue atendida; no se puede crear otra cotización desde ella.</Aviso>
      )}
      {pre && !pre.cliente && pre.solicitud.abierta && (
        <Aviso>
          El solicitante aún no es cliente. Usa <b>Cliente nuevo</b>: sus datos ya vienen precargados.
        </Aviso>
      )}
      {(!pre || pre.solicitud.abierta) && (
        <CotizacionForm
          catalogo={catalogo}
          hoy={hoyLima()}
          solicitudId={pre?.solicitud.id ?? null}
          clienteInicial={pre?.cliente ?? null}
          sugerenciaCliente={pre?.clienteNuevo as Partial<ClienteDatos> | undefined}
          itemInicial={
            pre
              ? {
                  prendaId: pre.item.prendaId,
                  materialId: pre.item.materialId,
                  cantidad: String(pre.item.cantidad),
                  personalizacion: pre.item.personalizacion,
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
