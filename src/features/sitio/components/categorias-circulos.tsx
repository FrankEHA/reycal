// Accesos por tipo de prenda y técnica de personalización.
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { categorias } from "../catalogo";

export function CategoriasCirculos() {
  return (
    <section
      className="rc-categories-section"
      aria-labelledby="categories-heading"
    >
      <div className="rc-section-heading">
        <h2 id="categories-heading">PERSONALIZA POR TIPO</h2>
        <Link href="/prendas">
          Ver todo <ArrowRight size={15} />
        </Link>
      </div>
      <div className="rc-circle-grid">
        {categorias.map((category) => (
          <Link
            key={category.slug}
            href={`/${["bordado", "sublimacion"].includes(category.slug) ? "personalizacion" : "prendas"}?categoria=${category.slug}`}
          >
            <span className="rc-category-circle">
              <Image
                src={`/images/prendas/${category.image}`}
                alt=""
                fill
                sizes="120px"
              />
            </span>
            <span>{category.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
