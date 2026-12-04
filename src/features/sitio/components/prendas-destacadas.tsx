// Catálogo ilustrativo con filtros locales; no realiza operaciones de pedidos.
"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CotizarButton } from "@/features/solicitudes-cotizacion/components/cotizacion-provider";
import { prendas } from "../catalogo";
import { ProductCard } from "./product-card";

const tabs = ["Destacados", "Colegios", "Equipos"];

export function PrendasDestacadas() {
  const [tab, setTab] = useState("Destacados");
  const [offset, setOffset] = useState(0);
  const filtered = prendas.filter(
    (prenda) => tab === "Destacados" || prenda.groups.includes(tab),
  );
  const ordered = [
    ...filtered.slice(offset % filtered.length),
    ...filtered.slice(0, offset % filtered.length),
  ];
  return (
    <section
      id="prendas"
      className="rc-catalog-section"
      aria-label="Prendas más pedidas"
    >
      <aside className="rc-catalog-sidebar">
        <div className="rc-school-promo">
          <div>
            <span>PARA COLEGIOS</span>
            <h2>
              Buzos escolares
              <br />
              con tu logo
            </h2>
            <CotizarButton
              prendaSlug="buzo-deportivo-escolar"
              className="rc-white-link"
            >
              Cotizar <ChevronRight size={14} />
            </CotizarButton>
          </div>
          <Image
            src="/images/prendas/buzo-escolar.jpg"
            alt="Buzo escolar de casaca y pantalón"
            fill
            sizes="260px"
          />
        </div>
      </aside>
      <div className="rc-catalog-main">
        <div className="rc-catalog-heading">
          <h2>Prendas más pedidas</h2>
          <div
            className="rc-product-tabs"
            role="group"
            aria-label="Filtrar prendas"
          >
            {tabs.map((name) => (
              <button
                key={name}
                aria-pressed={tab === name}
                onClick={() => {
                  setTab(name);
                  setOffset(0);
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="rc-product-arrows">
            <button
              onClick={() =>
                setOffset((offset + filtered.length - 1) % filtered.length)
              }
              aria-label="Prenda anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => setOffset((offset + 1) % filtered.length)}
              aria-label="Prenda siguiente"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
        <div className="rc-product-grid" aria-live="polite">
          {ordered.map((prenda) => (
            <ProductCard key={prenda.slug} prenda={prenda} />
          ))}
        </div>
      </div>
    </section>
  );
}
