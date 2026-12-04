// Datos públicos del negocio; completar el teléfono antes de habilitar WhatsApp.
export const site = {
  name: "Reycal Confecciones",
  tagline: "Confecciones a tu medida",
  address: "Gamarrita Wanka, Huancayo",
  hours: "Lun a sáb 9:00 – 19:00",
  phoneLabel:
    "+51 " + (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/^51/, ""),
  whatsappNumber: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(
    /\D/g,
    "",
  ),
  // Ubicación exacta del local (Gamarrita Wanka) según Google Maps.
  mapsQuery: "-12.0723138,-75.2060067",
};

export const mapsEmbedUrl = `https://www.google.com/maps?q=${encodeURIComponent(site.mapsQuery)}&output=embed`;
export const mapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(site.mapsQuery)}`;

// Campaña editorial: fecha absoluta en Perú; no se reinicia al recargar.
export const christmasCampaign = {
  id: "navidad-2026",
  discountPercent: 10,
  endsAt: "2026-12-25T04:59:00Z",
  endsLabel: "24 de diciembre de 2026, 23:59 (Perú)",
};

export function whatsappHref(message: string) {
  return `https://wa.me/${site.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function cotizacionHref(prenda?: string) {
  return whatsappHref(
    prenda
      ? `Hola, quisiera cotizar: ${prenda}.`
      : "Hola, quisiera cotizar un pedido de prendas personalizadas.",
  );
}
