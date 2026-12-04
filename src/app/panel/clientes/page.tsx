// Clientes (RF-01): búsqueda por nombre o documento con paginación en el servidor.
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { buscarClientes, POR_PAGINA_CLIENTES } from "@/features/clientes/servicio";
import { Avatar, Badge, PageHead, Paginacion, Tarjeta, Vacio } from "@/features/admin/components/ui";

const texto = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function Page({ searchParams }: PageProps<"/panel/clientes">) {
  const usuario = await exigirPermisoPagina("clientes");
  const sp = await searchParams;
  const q = texto(sp.q);
  const pagina = Math.max(1, Number(texto(sp.pagina)) || 1);
  const { filas, total } = await buscarClientes(prisma, usuario, { q, pagina });
  return (
    <div className="ad-page">
      <PageHead
        titulo="Clientes"
        descripcion="Personas, colegios, equipos e instituciones que hacen pedidos."
        acciones={
          <Link href="/panel/clientes/nuevo" className="ad-btn ad-btn-primary">
            <Plus size={18} /> Nuevo cliente
          </Link>
        }
      />
      <Tarjeta>
        <form className="ad-filters" role="search">
          <label className="ad-search ad-search-inline">
            <Search size={17} />
            <span className="rc-sr-only">Buscar clientes</span>
            <input name="q" type="search" defaultValue={q} placeholder="Nombre, DNI o RUC…" />
          </label>
          <button type="submit" className="ad-btn">Buscar</button>
          {q && (
            <Link href="/panel/clientes" className="ad-btn ad-btn-ghost">
              Limpiar
            </Link>
          )}
        </form>
        {filas.length === 0 ? (
          <Vacio>{q ? "No hay clientes que coincidan con la búsqueda." : "Aún no hay clientes registrados."}</Vacio>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Tipo</th>
                  <th>Documento</th>
                  <th>Teléfono</th>
                  <th>Pedidos</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link href={`/panel/clientes/${c.id}`} className="ad-person ad-link">
                        <Avatar nombre={c.nombre} /> {c.nombre}
                      </Link>
                    </td>
                    <td>
                      <Badge tono={c.tipo === "INSTITUCIONAL" ? "sky" : "gray"}>
                        {c.tipo === "INSTITUCIONAL" ? "Institucional" : "Individual"}
                      </Badge>
                    </td>
                    <td className="ad-nowrap">{c.documento ?? <span className="ad-muted">—</span>}</td>
                    <td className="ad-nowrap">{c.telefono ?? <span className="ad-muted">—</span>}</td>
                    <td>{c._count.pedidos}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginacion
          pagina={pagina}
          paginas={Math.max(1, Math.ceil(total / POR_PAGINA_CLIENTES))}
          total={total}
          base="/panel/clientes"
          params={{ q }}
        />
      </Tarjeta>
    </div>
  );
}
