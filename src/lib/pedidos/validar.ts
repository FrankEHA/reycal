// Reglas de negocio del pedido (HU-01), independientes de la base de datos.
import { esFechaIso, hoyLima } from "@/lib/fechas";
import { esFilaValida, type FilaTalla } from "./tallas";

export type MedidaInput = {
  nombre: string;
  pecho?: number | null;
  cintura?: number | null;
  cadera?: number | null;
  largo?: number | null;
  manga?: number | null;
  observacion?: string;
};

export type ItemPedidoInput = {
  prendaId: number | null;
  materialId?: number | null;
  personalizacion?: string;
  cantidad: number;
  precioUnitarioCentimos: number;
  aLaMedida: boolean;
  tallas: FilaTalla[];
  medidas: MedidaInput[];
};

export type DatosPedido = {
  clienteId: number | null;
  fechaEntrega: string | null;
  observaciones?: string;
  items: ItemPedidoInput[];
};

export const MAX_CANTIDAD_ITEM = 10_000;
export const MAX_ITEMS = 50;

/**
 * Valida el pedido. `fechaOriginal` permite conservar al editar una fecha ya
 * registrada aunque haya pasado; cualquier fecha nueva debe ser hoy o después.
 */
export function validarPedido(
  datos: DatosPedido,
  hoy: string = hoyLima(),
  fechaOriginal?: string,
): { ok: boolean; errores: string[] } {
  const errores: string[] = [];

  if (!datos.clienteId) errores.push("Selecciona un cliente.");

  if (!datos.fechaEntrega) {
    errores.push("Indica la fecha de entrega.");
  } else if (!esFechaIso(datos.fechaEntrega)) {
    errores.push("La fecha de entrega no es válida.");
  } else if (datos.fechaEntrega < hoy && datos.fechaEntrega !== fechaOriginal) {
    errores.push("La fecha de entrega no puede ser anterior a hoy.");
  }

  if (!datos.items?.length) {
    errores.push("Agrega al menos una prenda.");
  } else if (datos.items.length > MAX_ITEMS) {
    errores.push(`Un pedido admite como máximo ${MAX_ITEMS} prendas.`);
  }

  datos.items?.forEach((item, i) => {
    const n = `Prenda ${i + 1}`;
    if (!item.prendaId) errores.push(`${n}: selecciona la prenda.`);
    if (
      !Number.isInteger(item.cantidad) ||
      item.cantidad < 1 ||
      item.cantidad > MAX_CANTIDAD_ITEM
    )
      errores.push(`${n}: la cantidad debe ser un número entero mayor que 0.`);
    if (
      !Number.isInteger(item.precioUnitarioCentimos) ||
      item.precioUnitarioCentimos < 0
    )
      errores.push(`${n}: el precio unitario no es válido.`);

    if (item.aLaMedida) {
      if (item.tallas.length)
        errores.push(`${n}: una prenda a la medida usa medidas, no tallas.`);
      if (item.medidas.some((m) => !m.nombre.trim()))
        errores.push(`${n}: cada medida debe tener el nombre de la persona.`);
      const fueraDeRango = item.medidas.some((m) =>
        [m.pecho, m.cintura, m.cadera, m.largo, m.manga].some(
          (v) => v != null && (!Number.isFinite(v) || v <= 0 || v > 300),
        ),
      );
      if (fueraDeRango)
        errores.push(`${n}: las medidas deben estar entre 0 y 300 cm.`);
      if (item.medidas.length && item.medidas.length !== item.cantidad)
        errores.push(`${n}: la cantidad debe coincidir con las personas medidas.`);
    } else {
      if (item.medidas.length)
        errores.push(`${n}: las medidas solo aplican a prendas a la medida.`);
      const invalidas = item.tallas.filter((f) => !esFilaValida(f)).length;
      if (invalidas)
        errores.push(`${n}: corrige ${invalidas} fila(s) con nombre o talla inválida.`);
      if (item.tallas.length && item.tallas.length !== item.cantidad)
        errores.push(`${n}: la cantidad debe coincidir con la lista de tallas.`);
    }
  });

  return { ok: errores.length === 0, errores };
}
