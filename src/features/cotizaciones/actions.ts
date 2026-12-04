// Server actions de cotizaciones (RF-03).
"use server";
import { revalidatePath } from "next/cache";
import { ejecutar } from "@/lib/acciones";
import { prisma } from "@/lib/prisma";
import { aceptarCotizacion, convertirCotizacion, crearCotizacion } from "./servicio";

function refrescar(...rutas: string[]) {
  for (const r of rutas) revalidatePath(r);
}

export async function crearCotizacionAction(datos: unknown) {
  const r = await ejecutar((u) => crearCotizacion(prisma, u, datos));
  if (r.ok) refrescar("/panel/cotizaciones", "/panel/solicitudes-cotizacion", "/panel");
  return r;
}

export async function aceptarCotizacionAction(id: number) {
  const r = await ejecutar((u) => aceptarCotizacion(prisma, u, id).then(() => null));
  if (r.ok) refrescar(`/panel/cotizaciones/${id}`, "/panel/cotizaciones");
  return r;
}

export async function convertirCotizacionAction(id: number, fechaEntrega: unknown, adelanto?: unknown) {
  const r = await ejecutar((u) => convertirCotizacion(prisma, u, id, fechaEntrega, undefined, adelanto));
  if (r.ok) refrescar(`/panel/cotizaciones/${id}`, "/panel/cotizaciones", "/panel/pedidos", "/panel/taller", "/panel");
  return r;
}
