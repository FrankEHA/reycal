// Descuento por volumen editable (RF-03, solo ADMIN).
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { obtenerRangos } from "@/features/catalogo/servicio";
import { CatalogoTabs } from "@/features/catalogo/components/catalogo-tabs";
import { DescuentosForm } from "@/features/catalogo/components/descuentos-form";
import { PageHead, Tarjeta } from "@/features/admin/components/ui";

export default async function Page() {
  await exigirPermisoPagina("administrar");
  const rangos = await obtenerRangos(prisma);
  return (
    <div className="ad-page">
      <PageHead
        titulo="Catálogo y precios"
        descripcion="El porcentaje se elige según la cantidad total de prendas de la cotización."
      />
      <CatalogoTabs activa="/panel/catalogo/descuentos" />
      <Tarjeta titulo="Descuento por volumen">
        <DescuentosForm rangos={rangos} />
      </Tarjeta>
    </div>
  );
}
