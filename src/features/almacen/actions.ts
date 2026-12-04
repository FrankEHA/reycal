// Server actions de almacén: aviso por WhatsApp y registro de entrega (RF-07, RF-08).
"use server";
import { revalidatePath } from "next/cache";
import { ejecutar } from "@/lib/acciones";
import { prisma } from "@/lib/prisma";
import { registrarAviso, registrarEntrega } from "./servicio";

export async function registrarAvisoAction(pedidoId: number) {
  const r = await ejecutar((u) => registrarAviso(prisma, u, pedidoId));
  if (r.ok) revalidatePath("/panel/almacen");
  return r;
}

export async function registrarEntregaAction(pedidoId: number, datos: unknown) {
  const r = await ejecutar((u) => registrarEntrega(prisma, u, pedidoId, datos));
  if (r.ok) {
    revalidatePath("/panel/almacen");
    revalidatePath("/panel/taller");
    revalidatePath(`/panel/pedidos/${pedidoId}`);
  }
  return r;
}
