// Descarga del reporte en Excel (RF-09, solo ADMIN): mismos datos que la pantalla.
import { personalActual } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { puede } from "@/config/permissions";
import { ErrorServicio } from "@/lib/servicio";
import { obtenerReporte } from "@/features/reportes/servicio";
import { reporteAExcel } from "@/lib/excel/exportar-excel";

export async function GET(request: Request) {
  const usuario = await personalActual();
  if (!usuario) return Response.json({ error: "No autorizado" }, { status: 401 });
  if (!puede(usuario.rol, "reportes")) return Response.json({ error: "Sin permiso" }, { status: 403 });
  const p = new URL(request.url).searchParams;
  try {
    const r = await obtenerReporte(prisma, usuario, { desde: p.get("desde") ?? undefined, hasta: p.get("hasta") ?? undefined });
    return new Response(new Uint8Array(reporteAExcel(r)), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="reporte_reycal_${r.desde}_${r.hasta}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof ErrorServicio) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
