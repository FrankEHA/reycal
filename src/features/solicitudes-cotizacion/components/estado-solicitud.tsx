// Etiqueta de estado de una solicitud web.
const ESTILO = {
  NUEVA: ["Nueva", "ad-st-orange"],
  CONTACTADA: ["Contactada", "ad-st-sky"],
  CONVERTIDA: ["Cotizada", "ad-st-green"],
  DESCARTADA: ["Descartada", "ad-st-gray"],
} as const;

export function EstadoSolicitud({ estado }: { estado: keyof typeof ESTILO }) {
  const [texto, clase] = ESTILO[estado];
  return <span className={`ad-status ${clase}`}>{texto}</span>;
}
