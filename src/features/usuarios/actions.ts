// Server actions de usuarios (RF-11); los permisos se revisan en el servicio.
"use server";
import { revalidatePath } from "next/cache";
import { ejecutar } from "@/lib/acciones";
import { prisma } from "@/lib/prisma";
import { crearUsuario, editarUsuario, restablecerPassword } from "./servicio";

export async function crearUsuarioAction(datos: unknown) {
  const r = await ejecutar((u) => crearUsuario(prisma, u, datos));
  if (r.ok) revalidatePath("/panel/usuarios");
  return r;
}

export async function editarUsuarioAction(id: string, datos: unknown) {
  const r = await ejecutar((u) => editarUsuario(prisma, u, id, datos));
  if (r.ok) revalidatePath("/panel/usuarios");
  return r;
}

export async function restablecerPasswordAction(id: string, password: unknown) {
  return ejecutar((u) => restablecerPassword(prisma, u, id, password).then(() => null));
}
