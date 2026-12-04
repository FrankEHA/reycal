// Etiqueta de estado de cotización.
import { CheckCircle2, Clock, PackageCheck, ThumbsUp } from "lucide-react";
import type { EstadoCotizacion } from "@/lib/cotizaciones/calculo";

const ESTILO = {
  PENDIENTE: ["Pendiente", "ad-st-orange", Clock],
  ACEPTADA: ["Aceptada", "ad-st-sky", ThumbsUp],
  CONVERTIDA: ["Convertida", "ad-st-green", PackageCheck],
  VENCIDA: ["Vencida", "ad-st-gray", CheckCircle2],
} as const;

export function EstadoCotizacionBadge({ estado }: { estado: EstadoCotizacion }) {
  const [texto, clase, Icon] = ESTILO[estado];
  return (
    <span className={`ad-status ${clase}`}>
      <Icon size={15} /> {texto}
    </span>
  );
}
