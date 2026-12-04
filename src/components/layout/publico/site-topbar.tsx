// Aviso navideño cerrable con una fecha de vencimiento absoluta.
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Gift, X } from "lucide-react";
import { christmasCampaign } from "@/config/site";

export function SiteTopbar() {
  const [closed, setClosed] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);

  // Al recargar, el navegador restauraba el scroll calculado sin el aviso y
  // dejaba la barra fuera de vista; siempre se vuelve al inicio de la página.
  useEffect(() => {
    const navigation = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (navigation?.type === "reload") window.scrollTo(0, 0);
    const disableRestore = () => {
      history.scrollRestoration = "manual";
    };
    const enableRestore = () => {
      history.scrollRestoration = "auto";
    };
    enableRestore();
    window.addEventListener("pagehide", disableRestore);
    window.addEventListener("pageshow", enableRestore);
    return () => {
      window.removeEventListener("pagehide", disableRestore);
      window.removeEventListener("pageshow", enableRestore);
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemaining(
        Math.max(
          0,
          Math.floor(
            (Date.parse(christmasCampaign.endsAt) - Date.now()) / 1000,
          ),
        ),
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (closed || remaining === 0) return null;

  const parts =
    remaining === null
      ? null
      : ([
          [Math.floor(remaining / 86400), "días"],
          [Math.floor((remaining % 86400) / 3600), "horas"],
          [Math.floor((remaining % 3600) / 60), "min"],
          [remaining % 60, "seg"],
        ] as const);

  return (
    <aside className="rc-topbar" aria-label="Campaña navideña">
      <div className="rc-container rc-campaign-inner">
        <Gift size={18} aria-hidden="true" />
        <p>
          <strong>Navidad Reycal</strong>
          <span className="rc-campaign-divider">·</span>
          <span>
            {christmasCampaign.discountPercent} % de descuento en prendas
            personalizadas
          </span>
        </p>
        <div
          className="rc-countdown"
          role="timer"
          aria-live="off"
          aria-label={`La campaña termina el ${christmasCampaign.endsLabel}`}
        >
          {parts ? (
            parts.map(([value, label]) => (
              <span key={label}>
                <strong>{String(value).padStart(2, "0")}</strong>
                <small>{label}</small>
              </span>
            ))
          ) : (
            <time dateTime={christmasCampaign.endsAt}>
              Hasta el 24 de diciembre
            </time>
          )}
        </div>
        <Link
          href={`/contacto?campana=${christmasCampaign.id}`}
          className="rc-campaign-link"
        >
          Ver campaña <ArrowRight size={13} />
        </Link>
        <button
          type="button"
          className="rc-campaign-close"
          aria-label="Cerrar aviso de campaña"
          onClick={() => setClosed(true)}
        >
          <X size={17} />
        </button>
      </div>
    </aside>
  );
}
