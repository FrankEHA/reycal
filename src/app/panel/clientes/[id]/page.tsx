// Ficha del cliente: edición de datos y sus pedidos (RF-01).
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { aCentimos, soles } from "@/lib/format";
import { formatearFecha } from "@/lib/fechas";
import { obtenerCliente } from "@/features/clientes/servicio";
import { ClienteForm } from "@/features/clientes/components/cliente-form";
import {
  Aviso,
  EstadoPedidoBadge,
  PageHead,
  Tarjeta,
  Vacio,
} from "@/features/admin/components/ui";

export default async function Page({ params, searchParams }: PageProps<"/panel/clientes/[id]">) {
  const usuario = await exigirPermisoPagina("clientes");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const num = Number(id);
  if (!Number.isSafeInteger(num) || num < 1) notFound();
  const c = await obtenerCliente(prisma, usuario, num);
  if (!c) notFound();
  return (
    <div className="ad-page">
      <PageHead
        titulo={c.nombre}
        descripcion={c.tipo === "INSTITUCIONAL" ? "Cliente institucional" : "Cliente individual"}
        volver={{ href: "/panel/clientes", texto: "Clientes" }}
        acciones={
          <Link href={`/panel/pedidos/nuevo?cliente=${c.id}`} className="ad-btn ad-btn-primary">
            <Plus size={18} /> Nuevo pedido
          </Link>
        }
      />
      {sp.creado && <Aviso tono="exito">Cliente registrado correctamente.</Aviso>}
      <div className="ad-grid ad-grid-even">
        <Tarjeta titulo="Datos del cliente">
          <ClienteForm id={c.id} inicial={c} />
        </Tarjeta>
        <Tarjeta titulo="Pedidos">
          {c.pedidos.length === 0 ? (
            <Vacio>Este cliente aún no tiene pedidos.</Vacio>
          ) : (
            <div className="ad-table-wrap">
              <table className="ad-table ad-table-compact">
                <thead>
                  <tr>
                    <th>N.°</th>
                    <th>Entrega</th>
                    <th>Estado</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {c.pedidos.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <Link href={`/panel/pedidos/${p.id}`} className="ad-code">
                          #{p.numero}
                        </Link>
                      </td>
                      <td>{formatearFecha(p.fechaEntrega)}</td>
                      <td>
                        <EstadoPedidoBadge estado={p.estado} />
                      </td>
                      <td className="ad-nowrap">{soles(aCentimos(p.total))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Tarjeta>
      </div>
    </div>
  );
}
