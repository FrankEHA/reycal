// Piezas visuales compartidas por las secciones del panel.
import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Info,
  Loader,
  Settings2,
  type LucideIcon,
} from "lucide-react";
import { ETIQUETA_ESTADO, type EstadoPedido } from "@/lib/pedidos/estados";

/** Encabezado de cada sección: título, descripción y acciones a la derecha. */
export function PageHead({
  titulo,
  descripcion,
  acciones,
  volver,
}: {
  titulo: string;
  descripcion?: ReactNode;
  acciones?: ReactNode;
  volver?: { href: string; texto: string };
}) {
  return (
    <header className="ad-page-head">
      <div className="ad-title">
        {volver && (
          <Link href={volver.href} className="ad-back">
            <ChevronLeft size={16} /> {volver.texto}
          </Link>
        )}
        <h1>{titulo}</h1>
        {descripcion && <p>{descripcion}</p>}
      </div>
      {acciones && <div className="ad-head-actions">{acciones}</div>}
    </header>
  );
}

export function Kpi({
  titulo,
  valor,
  Icon,
  tono,
  children,
  href,
}: {
  titulo: string;
  valor: string;
  Icon: LucideIcon;
  tono: "green" | "lime" | "gray" | "amber" | "red" | "violet" | "sky";
  children?: ReactNode;
  href?: string;
}) {
  const contenido = (
    <>
      <div>
        <h3>{titulo}</h3>
        <p className={`ad-kpi-value ${valor.length > 9 ? "ad-kpi-value-largo" : ""}`}>{valor}</p>
        {children}
      </div>
      <span className={`ad-kpi-icon ad-tone-${tono}`}>
        <Icon size={30} strokeWidth={1.6} />
      </span>
    </>
  );
  return href ? (
    <Link href={href} className="ad-kpi ad-kpi-link">
      {contenido}
    </Link>
  ) : (
    <article className="ad-kpi">{contenido}</article>
  );
}

export function Nota({ children }: { children: ReactNode }) {
  return <span className="ad-kpi-note">{children}</span>;
}

export function Tarjeta({
  titulo,
  verMas,
  acciones,
  children,
  className = "",
}: {
  titulo?: string;
  verMas?: string;
  acciones?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`ad-card ${className}`}>
      {(titulo || acciones || verMas) && (
        <div className="ad-card-head">
          {titulo && <h2>{titulo}</h2>}
          {acciones}
          {verMas && (
            <Link href={verMas} className="ad-more">
              ver más <ChevronRight size={15} />
            </Link>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

const estiloEstado: Record<EstadoPedido, [string, LucideIcon]> = {
  REGISTRADO: ["ad-st-gray", FileText],
  EN_CONFECCION: ["ad-st-orange", Loader],
  CONTROL_CALIDAD: ["ad-st-orange", Settings2],
  EN_ALMACEN: ["ad-st-green", CheckCircle2],
  ENTREGADO: ["ad-st-green", CheckCircle2],
};

export function EstadoPedidoBadge({ estado }: { estado: EstadoPedido }) {
  const [clase, Icon] = estiloEstado[estado];
  return (
    <span className={`ad-status ${clase}`}>
      <Icon size={16} /> {ETIQUETA_ESTADO[estado]}
    </span>
  );
}

export function Vencimiento({ texto }: { texto: string }) {
  return (
    <span className="ad-due">
      {texto === "Atrasado" ? <AlertTriangle size={12} /> : <Clock size={12} />} {texto}
    </span>
  );
}

export function Badge({
  children,
  tono = "gray",
}: {
  children: ReactNode;
  tono?: "gray" | "green" | "orange" | "red" | "sky" | "violet";
}) {
  return <span className={`ad-status ad-st-${tono}`}>{children}</span>;
}

export function Avatar({ nombre }: { nombre: string }) {
  const iniciales = nombre
    .replace(/^(Sr\.|Sra\.|I\.E\.)\s*/, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  return (
    <span className="ad-avatar" aria-hidden="true">
      {iniciales}
    </span>
  );
}

export function Barra({ valor, color }: { valor: number; color?: string }) {
  return (
    <span
      className="ad-progress"
      role="progressbar"
      aria-valuenow={Math.round(valor)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <i style={{ width: `${Math.min(100, valor)}%`, background: color }} />
    </span>
  );
}

export function Aviso({
  tono = "info",
  children,
}: {
  tono?: "info" | "alerta" | "exito";
  children: ReactNode;
}) {
  const Icon = tono === "alerta" ? AlertTriangle : tono === "exito" ? CheckCircle2 : Info;
  return (
    <div className={`ad-aviso ad-aviso-${tono}`} role={tono === "alerta" ? "alert" : "status"}>
      <Icon size={18} />
      <div>{children}</div>
    </div>
  );
}

/** Paginación del lado del servidor que conserva los filtros de la URL. */
export function Paginacion({
  pagina,
  paginas,
  total,
  base,
  params,
}: {
  pagina: number;
  paginas: number;
  total: number;
  base: string;
  params: Record<string, string | undefined>;
}) {
  if (paginas <= 1) return <p className="ad-pager-info">{total} resultado(s)</p>;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
    q.set("pagina", String(p));
    return `${base}?${q}`;
  };
  return (
    <nav className="ad-pager" aria-label="Paginación">
      <span className="ad-pager-info">
        Página {pagina} de {paginas} · {total} resultado(s)
      </span>
      {pagina > 1 ? (
        <Link href={href(pagina - 1)} className="ad-btn ad-btn-sm">
          <ChevronLeft size={15} /> Anterior
        </Link>
      ) : (
        <span className="ad-btn ad-btn-sm" aria-disabled="true">
          <ChevronLeft size={15} /> Anterior
        </span>
      )}
      {pagina < paginas ? (
        <Link href={href(pagina + 1)} className="ad-btn ad-btn-sm">
          Siguiente <ChevronRight size={15} />
        </Link>
      ) : (
        <span className="ad-btn ad-btn-sm" aria-disabled="true">
          Siguiente <ChevronRight size={15} />
        </span>
      )}
    </nav>
  );
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="ad-empty">{children}</p>;
}
