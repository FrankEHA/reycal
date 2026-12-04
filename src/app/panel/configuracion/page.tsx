// Configuración general (solo ADMIN).
import Link from "next/link";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { obtenerConfiguracion } from "@/features/catalogo/servicio";
import { ConfiguracionForm } from "@/features/configuracion/components/configuracion-form";
import { PageHead, Tarjeta } from "@/features/admin/components/ui";

export default async function Page() {
  await exigirPermisoPagina("administrar");
  const config = await obtenerConfiguracion(prisma);
  return (
    <div className="ad-page">
      <PageHead titulo="Configuración" descripcion="Parámetros generales del sistema." />
      <Tarjeta titulo="Parámetros">
        <ConfiguracionForm inicial={config} />
      </Tarjeta>
      <Tarjeta titulo="Precios y descuentos">
        <p className="ad-muted">
          La lista de precios y el descuento por volumen se gestionan en{" "}
          <Link href="/panel/catalogo" className="ad-link">
            Catálogo y precios
          </Link>
          .
        </p>
      </Tarjeta>
    </div>
  );
}
