// Edición de pedido; también sirve para cargar las tallas de un pedido convertido.
import { notFound, redirect } from "next/navigation";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { hoyLima } from "@/lib/fechas";
import { obtenerCatalogo } from "@/features/catalogo/servicio";
import { obtenerPedido } from "@/features/pedidos/servicio";
import { PedidoForm, type ItemForm } from "@/features/pedidos/components/pedido-form";
import { PageHead } from "@/features/admin/components/ui";

export default async function Page({ params }: PageProps<"/panel/pedidos/[id]/editar">) {
  const usuario = await exigirPermisoPagina("pedidosEditar");
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const [catalogo, p] = await Promise.all([obtenerCatalogo(prisma), obtenerPedido(prisma, usuario, id)]);
  if (!p) notFound();
  if (!p.editable) redirect(`/panel/pedidos/${id}`);

  // Si una prenda o material quedó inactivo, se mantiene disponible para este pedido.
  for (const i of p.items) {
    if (!catalogo.prendas.some((x) => x.id === i.prendaId))
      catalogo.prendas.push({ id: i.prendaId, nombre: i.prenda, categoria: "", precioDesdeCentimos: 0, aLaMedida: i.aLaMedida });
    if (i.materialId && !catalogo.materiales.some((x) => x.id === i.materialId))
      catalogo.materiales.push({ id: i.materialId, nombre: i.material ?? "" });
  }

  const txt = (v: number | null) => (v == null ? "" : String(v));
  const items: ItemForm[] = p.items.map((i, n) => ({
    key: -(n + 1),
    prendaId: i.prendaId,
    materialId: i.materialId,
    personalizacion: i.personalizacion,
    cantidad: String(i.cantidad),
    precio: ((i.precioUnitarioCentimos ?? 0) / 100).toFixed(2),
    precioManual: true,
    aLaMedida: i.aLaMedida,
    tallas: i.tallas,
    medidas: i.medidas.map((m) => ({
      nombre: m.nombre,
      pecho: txt(m.pecho),
      cintura: txt(m.cintura),
      cadera: txt(m.cadera),
      largo: txt(m.largo),
      manga: txt(m.manga),
      observacion: m.observacion,
    })),
  }));

  return (
    <div className="ad-page">
      <PageHead
        titulo={`Editar pedido #${p.numero}`}
        descripcion="Puedes cambiar las prendas, cargar o corregir la lista de tallas y la fecha de entrega."
        volver={{ href: `/panel/pedidos/${id}`, texto: `Pedido #${p.numero}` }}
      />
      <PedidoForm
        catalogo={catalogo}
        hoy={hoyLima()}
        pedidoId={id}
        clienteInicial={{
          id: p.cliente.id,
          nombre: p.cliente.nombre,
          documento: p.cliente.documento,
          tipo: p.cliente.tipo,
          telefono: p.cliente.telefono,
        }}
        itemsIniciales={items}
        fechaInicial={p.fechaEntrega}
        observacionesIniciales={p.observaciones}
        porcentajeDescuento={p.precios?.porcentajeDescuento ?? 0}
      />
    </div>
  );
}
