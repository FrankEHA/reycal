// Resultados de búsqueda de prendas con filtro por categoría.
import { Suspense } from "react";
import Link from "next/link";
import { SearchX } from "lucide-react";
import {
  buscarPrendas,
  filtrosCategoria,
} from "@/features/sitio/catalogo";
import { ProductCard } from "@/features/sitio/components/product-card";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="rc-container rc-results">
      <Suspense fallback={<p className="rc-results-count">Buscando…</p>}>
        <Resultados searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const primero = (valor: string | string[] | undefined) =>
  (Array.isArray(valor) ? valor[0] : valor) ?? "";

async function Resultados({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const buscar = primero(params.buscar).trim();
  const categoria = primero(params.categoria);
  const resultados = buscarPrendas(buscar, categoria);
  const filtroActivo =
    filtrosCategoria.find((filtro) => filtro.slug === categoria) ??
    filtrosCategoria[0];

  const hrefFiltro = (slug: string) => {
    const query = new URLSearchParams();
    if (buscar) query.set("buscar", buscar);
    if (slug) query.set("categoria", slug);
    const texto = query.toString();
    return texto ? `/prendas?${texto}` : "/prendas";
  };

  return (
    <>
      <header className="rc-results-heading">
        <h1>
          {buscar ? (
            <>
              Resultados para <strong>“{buscar}”</strong>
            </>
          ) : (
            "Todas las prendas"
          )}
        </h1>
        <p className="rc-results-count" aria-live="polite">
          {resultados.length}{" "}
          {resultados.length === 1 ? "prenda encontrada" : "prendas encontradas"}
          {filtroActivo.slug && ` en ${filtroActivo.name.toLowerCase()}`}
        </p>
      </header>
      <nav className="rc-results-filters" aria-label="Filtrar por categoría">
        {filtrosCategoria.map((filtro) => (
          <Link
            key={filtro.slug || "todas"}
            href={hrefFiltro(filtro.slug)}
            aria-current={filtro.slug === filtroActivo.slug ? "page" : undefined}
            scroll={false}
          >
            {filtro.name}
          </Link>
        ))}
      </nav>
      {resultados.length > 0 ? (
        <div className="rc-product-grid">
          {resultados.map((prenda) => (
            <ProductCard key={prenda.slug} prenda={prenda} />
          ))}
        </div>
      ) : (
        <div className="rc-results-empty">
          <SearchX size={34} aria-hidden="true" />
          <h2>No encontramos prendas con esa búsqueda</h2>
          <p>Prueba con otra palabra o quita el filtro de categoría.</p>
          <Link href="/prendas" className="rc-solid-link">
            Ver todas las prendas
          </Link>
        </div>
      )}
    </>
  );
}
