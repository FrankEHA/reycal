// Catálogo y lista de precios por prenda + material (RF-03, solo ADMIN).
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { obtenerCatalogoAdmin } from "@/features/catalogo/servicio";
import { CatalogoTabs } from "@/features/catalogo/components/catalogo-tabs";
import { NuevaPrenda, PreciosEditor } from "@/features/catalogo/components/precios-editor";
import { PageHead, Tarjeta } from "@/features/admin/components/ui";

export default async function Page() {
  const usuario = await exigirPermisoPagina("administrar");
  const c = await obtenerCatalogoAdmin(prisma, usuario);
  return (
    <div className="ad-page">
      <PageHead
        titulo="Catálogo y precios"
        descripcion="Precio unitario por prenda y material. Se usa para completar cotizaciones y pedidos."
      />
      <CatalogoTabs activa="/panel/catalogo" />
      <Tarjeta titulo="Lista de precios (S/ por prenda)">
        <PreciosEditor prendas={c.prendas} materiales={c.materiales} precios={c.precios} />
      </Tarjeta>
      <Tarjeta titulo="Agregar prenda">
        <NuevaPrenda />
      </Tarjeta>
    </div>
  );
}
