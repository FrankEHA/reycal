// Server actions de configuración general (solo ADMIN).
"use server";
import { revalidatePath } from "next/cache";
import { ejecutar } from "@/lib/acciones";
import { prisma } from "@/lib/prisma";
import { guardarConfiguracion } from "@/features/catalogo/servicio";

export async function guardarConfiguracionAction(datos: unknown) {
  const r = await ejecutar((u) => guardarConfiguracion(prisma, u, datos).then(() => null));
  if (r.ok) {
    revalidatePath("/panel/configuracion");
    revalidatePath("/panel/almacen");
  }
  return r;
}
