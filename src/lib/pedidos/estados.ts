// Estados de confección, transiciones permitidas (RF-04) y alerta de vencimiento (HU-06).
import { diasEntre } from "@/lib/fechas";

export const ESTADOS_PEDIDO = [
  "REGISTRADO",
  "EN_CONFECCION",
  "CONTROL_CALIDAD",
  "EN_ALMACEN",
  "ENTREGADO",
] as const;

export type EstadoPedido = (typeof ESTADOS_PEDIDO)[number];

export const ETIQUETA_ESTADO: Record<EstadoPedido, string> = {
  REGISTRADO: "Registrado",
  EN_CONFECCION: "En confección",
  CONTROL_CALIDAD: "Control de calidad",
  EN_ALMACEN: "En almacén",
  ENTREGADO: "Entregado",
};

export const TRANSICIONES: Record<EstadoPedido, EstadoPedido[]> = {
  REGISTRADO: ["EN_CONFECCION"],
  EN_CONFECCION: ["CONTROL_CALIDAD"],
  // Si no pasa el control de calidad, vuelve a confección para corregir.
  CONTROL_CALIDAD: ["EN_ALMACEN", "EN_CONFECCION"],
  // EN_ALMACEN → ENTREGADO solo con el registro de entrega (RF-08), no como cambio directo.
  EN_ALMACEN: [],
  ENTREGADO: [],
};

export function esEstadoPedido(valor: unknown): valor is EstadoPedido {
  return (ESTADOS_PEDIDO as readonly unknown[]).includes(valor);
}

export function puedeTransicionar(desde: EstadoPedido, hacia: EstadoPedido) {
  return TRANSICIONES[desde].includes(hacia);
}

/** Estados en los que un pedido todavía puede atrasarse. */
export const ESTADOS_CON_ALERTA: EstadoPedido[] = [
  "REGISTRADO",
  "EN_CONFECCION",
  "CONTROL_CALIDAD",
];

export const DIAS_ALERTA = 3;

/**
 * Por vencer: entrega dentro de 3 días o menos (incluye hoy y atrasados)
 * y aún en producción. Fechas aaaa-mm-dd calculadas en America/Lima.
 */
export function estaPorVencer(
  fechaEntrega: string,
  estado: EstadoPedido,
  hoy: string,
): boolean {
  return (
    ESTADOS_CON_ALERTA.includes(estado) &&
    diasEntre(hoy, fechaEntrega) <= DIAS_ALERTA
  );
}

/** "Atrasado", "Vence hoy", "Vence mañana" o "Vence en N días". */
export function etiquetaVencimiento(fechaEntrega: string, hoy: string): string {
  const dias = diasEntre(hoy, fechaEntrega);
  if (dias < 0) return "Atrasado";
  if (dias === 0) return "Vence hoy";
  if (dias === 1) return "Vence mañana";
  return `Vence en ${dias} días`;
}
