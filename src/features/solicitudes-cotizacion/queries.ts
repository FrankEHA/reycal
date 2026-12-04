// Consultas privadas; los consumidores verifican la sesión antes de acceder.
import "server-only";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/lib/generated/prisma/client";
import { estados } from "./schemas";

export async function listarSolicitudes(
  search: string,
  estado: string,
  pagina: number,
) {
  const query = search.trim().slice(0, 120);
  const where: Prisma.SolicitudCotizacionWhereInput = {
    ...(estados.includes(estado as (typeof estados)[number])
      ? { estado: estado as (typeof estados)[number] }
      : {}),
    ...(query
      ? {
          OR: ["codigo", "nombre", "whatsapp", "email", "prendaNombre"].map(
            (key) => ({ [key]: { contains: query, mode: "insensitive" } }),
          ),
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.solicitudCotizacion.findMany({
      where,
      orderBy: { creadoEn: "desc" },
      take: 25,
      skip: (pagina - 1) * 25,
      select: {
        id: true,
        codigo: true,
        estado: true,
        nombre: true,
        whatsapp: true,
        prendaNombre: true,
        cantidad: true,
        totalCentimos: true,
        creadoEn: true,
      },
    }),
    prisma.solicitudCotizacion.count({ where }),
  ]);
  return { rows, total };
}
