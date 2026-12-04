// Promociones de volumen y servicios de confección del inicio.
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CotizarButton } from "@/features/solicitudes-cotizacion/components/cotizacion-provider";

export function PromoBanners() {
  return (
    <section className="rc-promo-row" aria-label="Promociones y servicios">
      <article className="rc-promo-card rc-volume-promo">
        <div>
          <span className="rc-promo-eyebrow">DESCUENTO POR VOLUMEN</span>
          <p className="rc-discount">
            hasta{" "}
            <strong>
              10 <span>%</span>
            </strong>
          </p>
          <p>en pedidos de 25 prendas o más</p>
          <CotizarButton cantidad={25} className="rc-white-link">
            Cotizar <ArrowRight size={14} />
          </CotizarButton>
        </div>
        <Image
          src="/images/prendas/prendas-apiladas.jpg"
          alt="Camisetas dobladas y apiladas"
          fill
          sizes="(max-width: 700px) 90vw, 30vw"
        />
      </article>
      <article className="rc-promo-card">
        <div>
          <span className="rc-service-tag">A la medida</span>
          <h2>
            Ternos y sacos
            <br />
            con tus medidas
          </h2>
          <p>Hechos para ti</p>
          <Link href="/prendas/terno-a-la-medida" className="rc-solid-link">
            Ver más <ArrowRight size={14} />
          </Link>
        </div>
        <Image
          src="/images/prendas/terno.jpg"
          alt="Terno oscuro sobre maniquí"
          fill
          sizes="(max-width: 700px) 90vw, 30vw"
        />
      </article>
      <article className="rc-promo-card">
        <div>
          <span className="rc-service-tag">Personalización</span>
          <h2>
            Estampado,
            <br />
            sublimación y bordado
          </h2>
          <p>Tu diseño en cualquier prenda</p>
          <Link href="/personalizacion" className="rc-solid-link">
            Ver más <ArrowRight size={14} />
          </Link>
        </div>
        <Image
          src="/images/prendas/bordado.jpg"
          alt="Detalle de bordado sobre tela"
          fill
          sizes="(max-width: 700px) 90vw, 30vw"
        />
      </article>
    </section>
  );
}
