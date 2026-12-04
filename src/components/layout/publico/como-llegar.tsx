// Ubicación del taller con mapa de Google y acceso directo a la ruta.
import { Clock3, MapPin, Navigation } from "lucide-react";
import { mapsDirectionsUrl, mapsEmbedUrl, site } from "@/config/site";

export function ComoLlegar() {
  return (
    <section className="rc-location" aria-labelledby="como-llegar-titulo">
      <div className="rc-container rc-location-inner">
        <div className="rc-location-info">
          <span className="rc-eyebrow">
            <span />
            Visítanos
          </span>
          <h2 id="como-llegar-titulo">Cómo llegar</h2>
          <p>
            Ven a nuestro taller para ver telas, probar tallas y coordinar la
            personalización de tus prendas.
          </p>
          <ul>
            <li>
              <MapPin aria-hidden="true" />
              <span>{site.address}</span>
            </li>
            <li>
              <Clock3 aria-hidden="true" />
              <span>{site.hours}</span>
            </li>
          </ul>
          <a
            href={mapsDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rc-solid-link"
          >
            <Navigation size={15} aria-hidden="true" />
            Abrir ruta en Google Maps
          </a>
        </div>
        <div className="rc-location-map">
          <iframe
            src={mapsEmbedUrl}
            title={`Mapa de ubicación de ${site.name}`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
      </div>
    </section>
  );
}
