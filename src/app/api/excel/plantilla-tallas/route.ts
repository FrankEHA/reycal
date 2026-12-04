// Descarga de plantilla_tallas.xlsx para el personal con sesión.
import { personalActual } from "@/lib/auth/session";
import { crearPlantillaTallas } from "@/lib/excel/importar-tallas";

export async function GET() {
  if (!(await personalActual()))
    return Response.json({ error: "No autorizado" }, { status: 401 });
  const archivo = crearPlantillaTallas();
  return new Response(new Uint8Array(archivo), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="plantilla_tallas.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
