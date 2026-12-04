// Beneficios de pedidos personalizados y atención de Reycal.
import {
  BadgePercent,
  MapPin,
  MessageCircle,
  Ruler,
  Scissors,
} from "lucide-react";

const benefits = [
  ["Hecho en Huancayo", "Confección local", MapPin],
  ["Descuento por volumen", "Para pedidos grandes", BadgePercent],
  ["Personalización", "Estampado, sublimación y bordado", Scissors],
  ["A la medida", "Tomamos tus medidas", Ruler],
  ["Atención por WhatsApp", "Te avisamos cuando esté listo", MessageCircle],
] as const;

export function FeaturesStrip() {
  return (
    <section className="rc-benefits" aria-label="Beneficios de tu pedido">
      {benefits.map(([title, detail, Icon]) => (
        <div key={title}>
          <Icon size={27} />
          <span>
            <strong>{title}</strong>
            <small>{detail}</small>
          </span>
        </div>
      ))}
    </section>
  );
}
