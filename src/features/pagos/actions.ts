// Server actions de pagos (RF-06). Solo revalidan las pantallas afectadas.
"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { ejecutar } from "@/lib/acciones";
import { prisma } from "@/lib/prisma";
import { ErrorServicio } from "@/lib/servicio";
import { clientIp, consumirLimite } from "@/lib/security/rate-limit";
import { anularPago, registrarPago } from "./servicio";

function refrescar(pedidoId?: number) {
  if (pedidoId) revalidatePath(`/panel/pedidos/${pedidoId}`);
  revalidatePath("/panel/pagos");
  revalidatePath("/panel/almacen");
}

export async function registrarPagoAction(pedidoId: number, datos: unknown) {
  const r = await ejecutar(async (u) => {
    // Limita intentos de autorización con credenciales de administrador.
    const a = (datos as { autorizacion?: { email?: string } } | null)?.autorizacion;
    if (a?.email && !(await consumirLimite("autorizacion", clientIp(await headers()), 10, 900)))
      throw new ErrorServicio("Demasiados intentos de autorización. Espera unos minutos.", 409);
    return registrarPago(prisma, u, pedidoId, datos);
  });
  if (r.ok) refrescar(pedidoId);
  return r;
}

export async function anularPagoAction(pagoId: number, pedidoId: number, motivo: unknown) {
  const r = await ejecutar((u) => anularPago(prisma, u, pagoId, motivo).then(() => null));
  if (r.ok) refrescar(pedidoId);
  return r;
}
