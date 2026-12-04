// Rangos de descuento por volumen para el estimado del catálogo público (solo lectura).
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const rangos = await prisma.descuentoVolumen.findMany({
      orderBy: { cantidadMinima: "asc" },
      select: { cantidadMinima: true, porcentaje: true },
    });
    return NextResponse.json({ rangos }, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch {
    return NextResponse.json({ rangos: [] }, { status: 503 });
  }
}
