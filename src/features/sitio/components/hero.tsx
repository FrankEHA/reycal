// Carrusel Swiper de temporada con deslizamiento continuo y paginación clickeable.
"use client";

import { Suspense, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { Swiper, SwiperSlide } from "swiper/react";
import { A11y, Autoplay, Keyboard, Pagination } from "swiper/modules";
import type { Swiper as SwiperInstance } from "swiper";
import "swiper/css";
import "swiper/css/pagination";
import {
  ArrowRight,
  ChevronRight,
  Flame,
  Ruler,
  Scissors,
  Shirt,
} from "lucide-react";
import { SiteNav } from "@/components/layout/publico/site-nav";
import { CotizarButton } from "@/features/solicitudes-cotizacion/components/cotizacion-provider";

const slides = [
  {
    eyebrow: "Nueva temporada",
    title: "Uniformes deportivos",
    accent: "2027",
    subtitle: "Con tu logo. A tu medida. A tiempo.",
    description:
      "Buzos, casacas y polos personalizados para colegios, equipos e instituciones de Huancayo.",
    image: "conjunto-verde.jpg",
    alt: "Conjunto deportivo verde con franjas blancas",
    cta: "Cotizar ahora",
    product: "Uniformes deportivos",
  },
  {
    eyebrow: "Para colegios",
    title: "Buzos escolares",
    accent: "con tu logo",
    subtitle: "La identidad de tu colegio en cada prenda.",
    description:
      "Buzos y casacas personalizados con los colores y el logo de tu institución.",
    image: "buzo-azul.jpg",
    alt: "Casaca deportiva azul y blanca",
    cta: "Cotizar buzos",
    product: "Buzos escolares",
  },
  {
    eyebrow: "Para equipos",
    title: "Tu equipo,",
    accent: "tu identidad",
    subtitle: "Tus colores. Tu nombre. Tu número.",
    description:
      "Camisetas y conjuntos de fútbol personalizados para que tu equipo vista a su manera.",
    image: "conjunto-futbol.jpg",
    alt: "Uniforme de fútbol rojo",
    cta: "Cotizar uniformes",
    product: "Uniformes para equipos",
  },
];

export function Hero() {
  const swiperRef = useRef<SwiperInstance | null>(null);
  const reducedMotion = useRef(false);

  return (
    <section className="rc-hero-section" aria-label="Colecciones de temporada">
      <aside className="rc-hero-sidebar">
        <SiteNav />
        <Link href="/colegios-y-equipos" className="rc-season-card">
          <span>
            <Flame size={20} />
          </span>
          <span>
            <strong>Temporada escolar</strong>
            <small>Uniformes para tu colegio</small>
          </span>
          <ChevronRight size={17} />
        </Link>
      </aside>
      <Suspense
        fallback={
          <div className="rc-hero-swiper">
            <HeroBanner slide={slides[0]} index={0} />
          </div>
        }
      >
        <Swiper
          className="rc-hero-swiper"
          modules={[A11y, Autoplay, Keyboard, Pagination]}
          slidesPerView={1}
          spaceBetween={0}
          loop
          speed={1400}
          grabCursor
          autoplay={{
            delay: 7000,
            disableOnInteraction: false,
          }}
          keyboard={{ enabled: true, onlyInViewport: true }}
          pagination={{ el: ".rc-hero-pagination", clickable: true }}
          a11y={{
            enabled: true,
            paginationBulletMessage: "Ir a la diapositiva {{index}}",
            containerMessage: "Colecciones de Reycal",
            containerRoleDescriptionMessage: "carrusel",
            itemRoleDescriptionMessage: "diapositiva",
            slideLabelMessage: "{{index}} de {{slidesLength}}",
          }}
          onSwiper={(swiper) => {
            swiperRef.current = swiper;
            reducedMotion.current = window.matchMedia(
              "(prefers-reduced-motion: reduce)",
            ).matches;
            if (reducedMotion.current) swiper.autoplay.stop();
          }}
          // Solo la navegación con teclado (Tab) detiene el avance; los clics
          // del mouse en los puntos no lo pausan. Se reanuda al salir.
          onFocusCapture={(event) => {
            if ((event.target as HTMLElement).matches(":focus-visible"))
              swiperRef.current?.autoplay.stop();
          }}
          onBlurCapture={(event) => {
            const next = event.relatedTarget as Node | null;
            if (!reducedMotion.current && !event.currentTarget.contains(next))
              swiperRef.current?.autoplay.start();
          }}
        >
          {slides.map((slide, index) => (
            <SwiperSlide key={slide.image}>
              <HeroBanner slide={slide} index={index} />
            </SwiperSlide>
          ))}
          <div className="rc-hero-pagination" slot="container-end" />
        </Swiper>
      </Suspense>
    </section>
  );
}

// Banner estático reutilizado durante la carga inicial del carrusel.
function HeroBanner({
  slide,
  index,
}: {
  slide: (typeof slides)[number];
  index: number;
}) {
  const Heading = index === 0 ? "h1" : "h2";
  return (
    <div className={`rc-hero-banner rc-hero-slide-${index + 1}`}>
      <div className="rc-hero-copy">
        <span className="rc-eyebrow">
          <span />
          {slide.eyebrow}
        </span>
        <Heading className="rc-hero-title">
          {slide.title}
          <strong>{slide.accent}</strong>
        </Heading>
        <p className="rc-hero-subtitle">{slide.subtitle}</p>
        <p>{slide.description}</p>
        <CotizarButton
          prendaSlug={
            index === 2 ? "conjunto-de-futbol" : "buzo-deportivo-escolar"
          }
          className="rc-solid-link"
        >
          {slide.cta}
          <ArrowRight size={16} />
        </CotizarButton>
      </div>
      <div className="rc-hero-visual">
        <div className="rc-hero-orbit" aria-hidden="true" />
        <span className="rc-orbit-icon rc-orbit-shirt" aria-hidden="true">
          <Shirt />
        </span>
        <span className="rc-orbit-icon rc-orbit-scissors" aria-hidden="true">
          <Scissors />
        </span>
        <span className="rc-orbit-icon rc-orbit-ruler" aria-hidden="true">
          <Ruler />
        </span>
        <Image
          src={`/images/prendas/${slide.image}`}
          alt={slide.alt}
          fill
          sizes="(max-width: 640px) 45vw, 40vw"
          className="rc-hero-garment"
          preload={index === 0}
        />
      </div>
    </div>
  );
}
