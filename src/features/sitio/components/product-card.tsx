// Tarjeta de prenda compartida por el inicio y la página de resultados.
import Image from "next/image";
import Link from "next/link";
import { CotizarButton } from "@/features/solicitudes-cotizacion/components/cotizacion-provider";
import type { prendas } from "../catalogo";

export function ProductCard({ prenda }: { prenda: (typeof prendas)[number] }) {
  return (
    <article className="rc-product-card">
      <Link
        href={`/prendas/${prenda.slug}`}
        className="rc-product-photo"
        tabIndex={-1}
        aria-hidden="true"
      >
        <Image
          src={`/images/prendas/${prenda.image}`}
          alt=""
          fill
          sizes="(max-width: 640px) 45vw, (max-width: 1000px) 30vw, 19vw"
        />
        {"badge" in prenda && prenda.badge && (
          <span className="rc-product-badge">{prenda.badge}</span>
        )}
      </Link>
      <div className="rc-product-info">
        <h3>
          <Link href={`/prendas/${prenda.slug}`}>{prenda.name}</Link>
        </h3>
        <p>{prenda.detail}</p>
        <strong>
          <span>Desde</span> S/ {prenda.price}
        </strong>
        <CotizarButton prendaSlug={prenda.slug} className="rc-quote-button">
          Cotizar
        </CotizarButton>
      </div>
    </article>
  );
}
