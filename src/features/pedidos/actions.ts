// Server actions de pedidos: registrar, editar, cambiar estado e importar tallas (RF-02, RF-04).
// Cada acción revalida solo las rutas que muestran el dato cambiado.
"use server";
import { revalidatePath } from "next/cache";
import { ejecutar } from "@/lib/acciones";
import { prisma } from "@/lib/prisma";
import { ErrorServicio, exigirPermiso } from "@/lib/servicio";
import { leerTallasExcel, MAX_BYTES_EXCEL } from "@/lib/excel/importar-tallas";
import { actualizarPedido, cambiarEstado, crearPedido } from "./servicio";

function refrescar(...rutas: string[]) {
  for (const r of rutas) revalidatePath(r);
}

export async function crearPedidoAction(datos: unknown) {
  const r = await ejecutar((u) => crearPedido(prisma, u, datos));
  if (r.ok) refrescar("/panel", "/panel/pedidos", "/panel/taller", "/panel/pagos");
  return r;
}

export async function actualizarPedidoAction(id: number, datos: unknown) {
  const r = await ejecutar((u) => actualizarPedido(prisma, u, id, datos));
  if (r.ok) refrescar(`/panel/pedidos/${id}`, "/panel/pedidos", "/panel/taller");
  return r;
}

export async function cambiarEstadoAction(id: number, hacia: unknown) {
  const r = await ejecutar((u) => cambiarEstado(prisma, u, id, hacia));
  if (r.ok) refrescar(`/panel/pedidos/${id}`, "/panel/taller", "/panel/almacen", "/panel");
  return r;
}

/** Lee el .xlsx en el servidor y devuelve las filas para revisarlas en pantalla. */
export async function importarTallasAction(formData: FormData) {
  return ejecutar(async (u) => {
    exigirPermiso(u, "pedidosEditar");
    const archivo = formData.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0)
      throw new ErrorServicio("Selecciona un archivo .xlsx.");
    if (!archivo.name.toLowerCase().endsWith(".xlsx") || archivo.size > MAX_BYTES_EXCEL)
      throw new ErrorServicio("Solo se acepta un archivo .xlsx de hasta 2 MB.");
    const lectura = leerTallasExcel(new Uint8Array(await archivo.arrayBuffer()));
    if (!lectura.ok) throw new ErrorServicio(lectura.error);
    return lectura.filas;
  });
}
