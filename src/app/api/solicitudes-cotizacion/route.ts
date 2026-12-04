// Recepción pública validada; solo confirma éxito después del commit en PostgreSQL.
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clientIp, consumirLimite } from "@/lib/security/rate-limit";
import { jsonLimitado, mismoOrigen } from "@/lib/security/request";
import { solicitudSchema } from "@/features/solicitudes-cotizacion/schemas";
import {
  calcularEstimado,
  codigoSolicitud,
} from "@/features/solicitudes-cotizacion/pricing";
import { prendas } from "@/features/sitio/catalogo";

export async function POST(request: Request) {
  if (!mismoOrigen(request))
    return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
  let body;
  try {
    body = await jsonLimitado(request);
  } catch {
    return NextResponse.json(
      { error: "Solicitud inválida o demasiado grande" },
      { status: 400 },
    );
  }
  const parsed = solicitudSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      {
        error: "Revisa los datos de la solicitud",
        fields: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  const { website, ...data } = parsed.data;
  if (website)
    return NextResponse.json(
      { error: "No se pudo enviar la solicitud" },
      { status: 400 },
    );
  try {
    if (
      !(await consumirLimite("cotizacion", clientIp(request.headers), 5, 3600))
    )
      return NextResponse.json(
        {
          error:
            "Alcanzaste el límite de 5 solicitudes por hora. Inténtalo más tarde.",
        },
        { status: 429, headers: { "Retry-After": "3600" } },
      );
    const prenda = prendas.find((p) => p.slug === data.prendaSlug)!;
    const rangos = await prisma.descuentoVolumen.findMany({
      select: { cantidadMinima: true, porcentaje: true },
    });
    const precio = calcularEstimado(prenda.slug, data.cantidad, rangos);
    const saved = await prisma.$transaction(async (tx) => {
      const row = await tx.solicitudCotizacion.create({
        data: {
          ...data,
          ...precio,
          codigo: `pendiente-${randomUUID()}`,
          prendaNombre: prenda.name,
          tallas: data.listaPosterior ? {} : data.tallas,
          email: data.email || null,
          fechaNecesaria: new Date(`${data.fechaNecesaria}T00:00:00Z`),
        },
      });
      return tx.solicitudCotizacion.update({
        where: { id: row.id },
        data: { codigo: codigoSolicitud(row.id) },
        select: { codigo: true, totalCentimos: true },
      });
    });
    return NextResponse.json(saved, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "No pudimos guardar tu solicitud. Inténtalo nuevamente en unos minutos.",
      },
      { status: 503 },
    );
  }
}
