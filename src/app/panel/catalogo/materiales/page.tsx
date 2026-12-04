// Materiales del catálogo (solo ADMIN).
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { obtenerCatalogoAdmin } from "@/features/catalogo/servicio";
import { CatalogoTabs } from "@/features/catalogo/components/catalogo-tabs";
import { MaterialesTable } from "@/features/catalogo/components/materiales-table";
import { PageHead, Tarjeta } from "@/features/admin/components/ui";

export default async function Page() {
  const usuario = await exigirPermisoPagina("administrar");
  const { materiales } = await obtenerCatalogoAdmin(prisma, usuario);
  return (
    <div className="ad-page">
      <PageHead titulo="Catálogo y precios" descripcion="Los materiales inactivos no aparecen en los formularios." />
      <CatalogoTabs activa="/panel/catalogo/materiales" />
      <Tarjeta titulo="Materiales">
        <MaterialesTable materiales={materiales} />
      </Tarjeta>
    </div>
  );
}
