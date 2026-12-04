// Estructura compartida de las páginas públicas de Reycal.
import type { ReactNode } from "react";
import { CotizacionProvider } from "@/features/solicitudes-cotizacion/components/cotizacion-provider";
import "@/features/sitio/home.css";
import "@/features/solicitudes-cotizacion/cotizacion.css";
import { SiteTopbar } from "@/components/layout/publico/site-topbar";
import { SiteHeader } from "@/components/layout/publico/site-header";
import { ComoLlegar } from "@/components/layout/publico/como-llegar";
import { SiteFooter } from "@/components/layout/publico/site-footer";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <CotizacionProvider>
      <div className="rc-site">
        <a href="#contenido" className="rc-skip-link">
          Saltar al contenido
        </a>
        <SiteTopbar />
        <SiteHeader />
        <main id="contenido">{children}</main>
        <ComoLlegar />
        <SiteFooter />
      </div>
    </CotizacionProvider>
  );
}
