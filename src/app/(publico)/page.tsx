// Inicio público con catálogo ilustrativo y servicios de confección.
import { Hero } from "@/features/sitio/components/hero";
import { FeaturesStrip } from "@/features/sitio/components/features-strip";
import { PrendasDestacadas } from "@/features/sitio/components/prendas-destacadas";
import { PromoBanners } from "@/features/sitio/components/promo-banners";
import { CategoriasCirculos } from "@/features/sitio/components/categorias-circulos";
import { TrabajosRecientes } from "@/features/sitio/components/trabajos-recientes";
import { MetodosPago } from "@/features/sitio/components/metodos-pago";

export default function Page() {
  return (
    <div className="rc-container rc-home">
      <Hero />
      <FeaturesStrip />
      <PrendasDestacadas />
      <PromoBanners />
      <CategoriasCirculos />
      <TrabajosRecientes />
      <MetodosPago />
    </div>
  );
}
