// Navegación por categorías en el lateral del banner; desplegable en móvil.
"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  CircleDashed,
  GraduationCap,
  Layers3,
  Menu,
  Palette,
  Ruler,
  Scissors,
  Shirt,
  Sparkles,
  Volleyball,
} from "lucide-react";

const categories = [
  ["Buzos", "buzos", Shirt],
  ["Casacas deportivas", "casacas", Shirt],
  ["Polos", "polos", Shirt],
  ["Conjuntos deportivos", "conjuntos", Layers3],
  ["Camisetas de fútbol", "camisetas", Volleyball],
  ["Uniformes escolares", "uniformes", GraduationCap],
  ["Prendas a la medida", "a-la-medida", Ruler],
  ["Estampado", "estampado", Palette],
  ["Sublimación", "sublimacion", Sparkles],
  ["Bordado", "bordado", Scissors],
] as const;

export function SiteNav() {
  const [open, setOpen] = useState(false);
  return (
    <nav className="rc-category-nav" aria-label="Categorías de prendas">
      <div className="rc-category-header">
        <Link href="/prendas">
          <Menu size={18} /> Todas las prendas
        </Link>
        <button
          type="button"
          aria-label={open ? "Cerrar categorías" : "Abrir categorías"}
          aria-expanded={open}
          aria-controls="garment-categories"
          onClick={() => setOpen(!open)}
        >
          <ChevronDown size={17} />
        </button>
      </div>
      <div
        id="garment-categories"
        className={`rc-category-menu ${open ? "rc-categories-open" : ""}`}
      >
        {categories.map(([name, slug, Icon], index) => (
          <Link
            key={slug}
            className={index === 0 ? "rc-category-selected" : ""}
            href={`/${index >= 7 ? "personalizacion" : "prendas"}?categoria=${slug}`}
          >
            <Icon size={18} />
            <span>{name}</span>
            <ChevronRight size={14} />
          </Link>
        ))}
        <Link href="/prendas">
          <CircleDashed size={18} />
          <span>Más categorías</span>
          <ChevronRight size={14} />
        </Link>
      </div>
    </nav>
  );
}
