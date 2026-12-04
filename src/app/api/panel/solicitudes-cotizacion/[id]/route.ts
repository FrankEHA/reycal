// Gestión protegida con transiciones atómicas; contactar no regresa estados terminales.
import { NextResponse } from "next/server";
import { personalActual } from "@/lib/auth/session";
import { puede } from "@/config/permissions";
import { prisma } from "@/lib/prisma";
import { gestionSchema } from "@/features/solicitudes-cotizacion/schemas";
import { jsonLimitado, mismoOrigen } from "@/lib/security/request";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const usuario = await personalActual();
  if (!usuario)
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!puede(usuario.rol, "solicitudes"))
    return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
  if (!mismoOrigen(request))
    return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1)
    return NextResponse.json(
      { error: "Solicitud no encontrada" },
      { status: 404 },
    );
  let body;
  try {
    body = await jsonLimitado(request);
  } catch {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }
  const parsed = gestionSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  try {
    const row = await prisma.solicitudCotizacion.findUnique({ where: { id } });
    if (!row)
      return NextResponse.json(
        { error: "Solicitud no encontrada" },
        { status: 404 },
      );
    const { accion, notasInternas } = parsed.data;
    if (accion === "NOTAS") {
      if (notasInternas === undefined)
        return NextResponse.json(
          { error: "Faltan las notas" },
          { status: 400 },
        );
      await prisma.solicitudCotizacion.update({
        where: { id },
        data: { notasInternas },
      });
    } else {
      const estado =
        accion === "CONTACTAR"
          ? "CONTACTADA"
          : accion === "CONVERTIR"
            ? "CONVERTIDA"
            : "DESCARTADA";
      const result = await prisma.solicitudCotizacion.updateMany({
        where: { id, estado: { in: ["NUEVA", "CONTACTADA"] } },
        data: {
          estado,
          ...(accion === "CONTACTAR" && !row.contactadaEn
            ? { contactadaEn: new Date() }
            : {}),
        },
      });
      if (!result.count)
        return NextResponse.json(
          { error: "La solicitud ya está cerrada. Actualiza la página." },
          { status: 409 },
        );
    }
    return NextResponse.json({
      ok: true,
      ...(accion === "CONTACTAR"
        ? {
            whatsappUrl: `https://wa.me/51${row.whatsapp}?text=${encodeURIComponent(`Hola ${row.nombre}, te contactamos de Reycal sobre tu solicitud ${row.codigo} para ${row.prendaNombre}.`)}`,
          }
        : {}),
    });
  } catch {
    return NextResponse.json(
      { error: "No se pudo guardar el cambio" },
      { status: 503 },
    );
  }
}
