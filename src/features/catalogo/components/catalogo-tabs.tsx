// Pestañas de la sección Catálogo y precios.
import Link from "next/link";

const TABS = [
  ["/panel/catalogo", "Prendas y precios"],
  ["/panel/catalogo/descuentos", "Descuento por volumen"],
  ["/panel/catalogo/materiales", "Materiales"],
] as const;

export function CatalogoTabs({ activa }: { activa: (typeof TABS)[number][0] }) {
  return (
    <nav className="ad-tabs" aria-label="Secciones del catálogo">
      {TABS.map(([href, texto]) => (
        <Link key={href} href={href} className={href === activa ? "ad-tab-active" : ""} aria-current={href === activa ? "page" : undefined}>
          {texto}
        </Link>
      ))}
    </nav>
  );
}
