// Aviso por WhatsApp (RF-08): enlace wa.me con el mensaje ya escrito.
// No es un envío automático: el encargado pulsa enviar en WhatsApp.

export const PLANTILLA_AVISO_POR_DEFECTO =
  "Hola {cliente}, su pedido N.° {numero} de Reycal ya está listo para recoger. Saldo pendiente: S/ {saldo}. ¡Gracias por su preferencia!";

/**
 * Quita espacios, guiones y paréntesis; agrega 51 a celulares peruanos de 9 dígitos.
 * Devuelve null si no queda un número válido.
 */
export function normalizarTelefono(texto: string | null | undefined): string | null {
  const digitos = String(texto ?? "").replace(/[\s\-().+]/g, "");
  if (!/^\d+$/.test(digitos)) return null;
  if (/^9\d{8}$/.test(digitos)) return `51${digitos}`;
  if (/^519\d{8}$/.test(digitos)) return digitos;
  return null;
}

const formatoMonto = new Intl.NumberFormat("es-PE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Reemplaza {cliente}, {numero} y {saldo}. Con saldo 0, la oración que contiene
 * {saldo} se sustituye por "Su pedido está cancelado."
 */
export function generarMensajeAviso(
  pedido: { cliente: string; numero: string; saldoCentimos: number },
  plantilla: string = PLANTILLA_AVISO_POR_DEFECTO,
): string {
  let texto = plantilla;
  if (pedido.saldoCentimos <= 0) {
    texto = texto.replace(/[^.!?¡]*\{saldo\}[^.!?]*[.!?]?/, " Su pedido está cancelado.");
  } else {
    texto = texto.replaceAll("{saldo}", formatoMonto.format(pedido.saldoCentimos / 100));
  }
  return texto
    .replaceAll("{cliente}", pedido.cliente)
    .replaceAll("{numero}", pedido.numero)
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.!?])/g, "$1")
    .trim();
}

export function enlaceWhatsapp(telefono: string, mensaje: string): string {
  return `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`;
}

/** La entrega requiere saldo 0, salvo que Reycal permita entregar con saldo. */
export function puedeEntregarse(saldo: number, permitirConSaldo: boolean): boolean {
  return saldo <= 0 || permitirConSaldo;
}
