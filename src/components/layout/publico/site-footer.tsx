// Información de atención, enlaces y datos públicos de Reycal.
import Link from "next/link";
import { Clock3, Lock, MapPin, MessageCircle, Music2 } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { cotizacionHref, site } from "@/config/site";

const columns = [
  {
    title: "Atención al cliente",
    links: [
      ["Cómo hacer un pedido", "/contacto?tema=pedidos"],
      ["Adelantos y pagos", "/contacto?tema=pagos"],
      ["Guía de tallas", "/contacto?tema=tallas"],
      ["Política de privacidad", "/privacidad"],
    ],
  },
  {
    title: "Reycal",
    links: [
      ["Nosotros", "/contacto"],
      ["Galería", "/galeria"],
      ["Colegios y equipos", "/colegios-y-equipos"],
      ["Contacto", "/contacto"],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="rc-footer">
      <div className="rc-container">
        <div className="rc-footer-grid">
          <div className="rc-footer-brand">
            <Logo light />
            <p>
              Confeccionamos y personalizamos prendas por pedido en Huancayo.
            </p>
            <div className="rc-socials" aria-label="Redes sociales">
              <span role="img" aria-label="Facebook">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M14 22v-9h3l.5-4H14V7c0-1 .3-2 2-2h2V1.5A23 23 0 0 0 15 1c-3 0-5 2-5 5v3H7v4h3v9z" />
                </svg>
              </span>
              <span role="img" aria-label="Instagram">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle
                    cx="17.5"
                    cy="6.5"
                    r=".8"
                    fill="currentColor"
                    stroke="none"
                  />
                </svg>
              </span>
              <span role="img" aria-label="TikTok">
                <Music2 />
              </span>
              <Link href={cotizacionHref()} aria-label="Consultar por WhatsApp">
                <MessageCircle />
              </Link>
            </div>
          </div>
          {columns.map((column) => (
            <div key={column.title} className="rc-footer-column">
              <h2>{column.title}</h2>
              {column.links.map(([name, href]) => (
                <Link key={name} href={href}>
                  {name}
                </Link>
              ))}
            </div>
          ))}
          <div className="rc-footer-contact">
            <h2>Contacto</h2>
            <p>
              <MessageCircle />
              <span>WhatsApp {site.phoneLabel}</span>
            </p>
            <p>
              <MapPin />
              <span>{site.address}</span>
            </p>
            <p>
              <Clock3 />
              <span>{site.hours}</span>
            </p>
          </div>
        </div>
        <div className="rc-footer-bottom">
          <p>© 2026 Reycal Confecciones. Todos los derechos reservados.</p>
          {/* Acceso del personal: sin sesión, /panel redirige al login. */}
          <Link href="/panel" className="rc-footer-admin">
            <Lock /> Acceso del personal
          </Link>
        </div>
      </div>
    </footer>
  );
}
