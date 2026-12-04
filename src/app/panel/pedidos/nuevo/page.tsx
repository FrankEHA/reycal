// Registro de pedido (HU-01, HU-02).
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { hoyLima } from "@/lib/fechas";
import { obtenerCatalogo } from "@/features/catalogo/servicio";
import { PedidoForm } from "@/features/pedidos/components/pedido-form";
import { Aviso, PageHead } from "@/features/admin/components/ui";
import { obtenerAdelantoMinimo } from "@/features/pagos/servicio";
import { puede } from "@/config/permissions";

export default async function Page({ searchParams }: PageProps<"/panel/pedidos/nuevo">) {
  const usuario = await exigirPermisoPagina("pedidosEditar");
  const sp = await searchParams;
  const clienteId = Number(typeof sp.cliente === "string" ? sp.cliente : NaN);
  const [catalogo, minimo, cliente] = await Promise.all([
    obtenerCatalogo(prisma),
    obtenerAdelantoMinimo(prisma),
    Number.isSafeInteger(clienteId) && clienteId > 0
      ? prisma.cliente.findUnique({
          where: { id: clienteId },
          select: { id: true, nombre: true, documento: true, tipo: true, telefono: true },
        })
      : null,
  ]);
  return (
    <div className="ad-page">
      <PageHead
        titulo="Nuevo pedido"
        descripcion="Registra el cliente, la fecha de entrega y las prendas con su lista de tallas."
        volver={{ href: "/panel/pedidos", texto: "Pedidos" }}
      />
      {catalogo.prendas.length === 0 && (
        <Aviso tono="alerta">
          No hay prendas activas en el catálogo. Pide al administrador que las registre en Catálogo y precios.
        </Aviso>
      )}
      <PedidoForm
        catalogo={catalogo}
        hoy={hoyLima()}
        clienteInicial={cliente}
        adelantoConfig={
          puede(usuario.rol, "pagos") ? { porcentajeMinimo: minimo, esAdmin: usuario.rol === "ADMIN" } : undefined
        }
      />
    </div>
  );
}
