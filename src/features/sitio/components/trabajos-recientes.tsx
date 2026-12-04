// Galería ilustrativa del tipo de trabajos; sustituir por fotografías de Reycal.
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

const works = [
  ["Colegio", "colegio.jpg", "Grupo con uniformes deportivos escolares"],
  ["Equipo de fútbol", "equipo-futbol.jpg", "Camisetas de un equipo de fútbol"],
  ["Promoción", "casacas.jpg", "Casacas colgadas en perchas"],
  ["Club de vóley", "voley.jpg", "Uniformes de un equipo de vóley"],
  ["A la medida", "a-la-medida.jpg", "Terno elegante sobre maniquí"],
  ["Empresa", "empresa.jpg", "Polos para personalización empresarial"],
];

export function TrabajosRecientes() {
  return (
    <section className="rc-works-section" aria-labelledby="works-heading">
      <div className="rc-section-heading">
        <h2 id="works-heading">TRABAJOS RECIENTES</h2>
        <Link href="/galeria">
          Ver galería <ArrowRight size={15} />
        </Link>
      </div>
      <div className="rc-works-grid">
        {works.map(([name, image, alt]) => (
          <Link href="/galeria" key={name}>
            <span className="rc-work-photo">
              <Image
                src={`/images/galeria/${image}`}
                alt={alt}
                fill
                sizes="(max-width: 600px) 44vw, 16vw"
              />
            </span>
            <h3>{name}</h3>
          </Link>
        ))}
      </div>
      <p className="rc-sample-note">
        Imágenes referenciales de prendas y personalización.
      </p>
    </section>
  );
}
