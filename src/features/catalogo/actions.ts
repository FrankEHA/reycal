// Server actions del catálogo: precios, descuentos, prendas y materiales (solo ADMIN).
"use server";
import { revalidatePath } from "next/cache";
import { ejecutar } from "@/lib/acciones";
import { prisma } from "@/lib/prisma";
import {
  cambiarActivo,
  crearMaterial,
  crearPrenda,
  guardarDescuentos,
  guardarPrecios,
} from "./servicio";

function refrescar() {
  revalidatePath("/panel/catalogo", "layout");
}

export async function guardarPreciosAction(filas: unknown) {
  const r = await ejecutar((u) => guardarPrecios(prisma, u, filas).then(() => null));
  if (r.ok) refrescar();
  return r;
}

export async function guardarDescuentosAction(rangos: unknown) {
  const r = await ejecutar((u) => guardarDescuentos(prisma, u, rangos).then(() => null));
  if (r.ok) refrescar();
  return r;
}

export async function crearPrendaAction(datos: unknown) {
  const r = await ejecutar((u) => crearPrenda(prisma, u, datos).then(() => null));
  if (r.ok) refrescar();
  return r;
}

export async function crearMaterialAction(datos: unknown) {
  const r = await ejecutar((u) => crearMaterial(prisma, u, datos).then(() => null));
  if (r.ok) refrescar();
  return r;
}

export async function cambiarActivoAction(tipo: "prenda" | "material", id: number, activo: boolean) {
  const r = await ejecutar((u) =>
    cambiarActivo(prisma, u, tipo === "prenda" ? "prenda" : "material", id, activo === true).then(() => null),
  );
  if (r.ok) refrescar();
  return r;
}
