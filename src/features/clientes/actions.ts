// Server actions de clientes (RF-01).
"use server";
import { revalidatePath } from "next/cache";
import { ejecutar } from "@/lib/acciones";
import { prisma } from "@/lib/prisma";
import { actualizarCliente, crearCliente, opcionesClientes } from "./servicio";

export async function crearClienteAction(datos: unknown) {
  const r = await ejecutar((u) => crearCliente(prisma, u, datos));
  if (r.ok) revalidatePath("/panel/clientes");
  return r;
}

export async function actualizarClienteAction(id: number, datos: unknown) {
  const r = await ejecutar((u) => actualizarCliente(prisma, u, id, datos).then(() => null));
  if (r.ok) revalidatePath("/panel/clientes");
  return r;
}

export async function buscarClientesAction(q: string) {
  return ejecutar((u) => opcionesClientes(prisma, u, typeof q === "string" ? q : ""));
}
