// Encabezado con marca, búsqueda y accesos. Ocupa todo el ancho y alinea el logo
// con el menú lateral del panel. En el panel incluye el botón de modo oscuro.

import type { ReactNode } from "react";
import { Search, MessageCircle } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { whatsappHref } from "@/config/site";

type Busqueda = { action: string; name: string; placeholder: string; etiqueta: string };

const BUSQUEDA_PUBLICA: Busqueda = {
  action: "/prendas",
  name: "buscar",
  placeholder: "Buscar prendas, telas o personalización...",
  etiqueta: "Buscar prendas",
};

export function SiteHeader({
  extra,
  busqueda = BUSQUEDA_PUBLICA,
}: { extra?: ReactNode; busqueda?: Busqueda } = {}) {
  return (
    <header className="rc-header">
      <div className="rc-header-inner rc-header-ancho">
        <Logo />
        <form action={busqueda.action} className="rc-search" role="search">
          <label htmlFor="site-search" className="rc-sr-only">
            {busqueda.etiqueta}
          </label>
          <input id="site-search" name={busqueda.name} type="search" placeholder={busqueda.placeholder} />
          <button type="submit" aria-label="Buscar">
            <Search size={20} />
          </button>
        </form>
        {extra}
        <div className="rc-account-buttons">
          <Button asChild className="rc-green-button rc-header-whatsapp">
            <a
              href={whatsappHref(
                "Hola, quisiera cotizar prendas personalizadas con Reycal.",
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={18} />
              Cotizar por WhatsApp
            </a>
          </Button>
        </div>
      </div>
    </header>
  );
}
