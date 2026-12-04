// Listado privado; no se devuelve información de clientes a visitantes anónimos.
import { NextResponse } from "next/server";
import { personalActual } from "@/lib/auth/session";
import { puede } from "@/config/permissions";
import { listarSolicitudes } from "@/features/solicitudes-cotizacion/queries";

export async function GET(request: Request) {
  const usuario = await personalActual();
  if (!usuario)
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!puede(usuario.rol, "solicitudes"))
    return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
  const params = new URL(request.url).searchParams;
  const pagina = Math.max(
    1,
    Math.min(100000, Number(params.get("pagina")) || 1),
  );
  const data = await listarSolicitudes(
    params.get("buscar") || "",
    params.get("estado") || "",
    Math.floor(pagina),
  );
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
