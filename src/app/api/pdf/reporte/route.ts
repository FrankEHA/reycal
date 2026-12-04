// Descarga del reporte en PDF (RF-09, solo ADMIN): mismos datos que la pantalla.
import { createElement } from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import type { ReactElement } from "react";
import { personalActual } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { puede } from "@/config/permissions";
import { ErrorServicio } from "@/lib/servicio";
import { obtenerReporte } from "@/features/reportes/servicio";
import { ReportePdf } from "@/features/reportes/pdf/reporte-pdf";

export async function GET(request: Request) {
  const usuario = await personalActual();
  if (!usuario) return Response.json({ error: "No autorizado" }, { status: 401 });
  if (!puede(usuario.rol, "reportes")) return Response.json({ error: "Sin permiso" }, { status: 403 });
  const p = new URL(request.url).searchParams;
  try {
    const r = await obtenerReporte(prisma, usuario, { desde: p.get("desde") ?? undefined, hasta: p.get("hasta") ?? undefined });
    const pdf = await renderToBuffer(createElement(ReportePdf, { r }) as unknown as ReactElement<DocumentProps>);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="reporte_reycal_${r.desde}_${r.hasta}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof ErrorServicio) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
