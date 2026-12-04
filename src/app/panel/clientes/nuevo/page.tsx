// Registro de cliente (RF-01).
import { exigirPermisoPagina } from "@/lib/auth/session";
import { PageHead, Tarjeta } from "@/features/admin/components/ui";
import { NuevoCliente } from "@/features/clientes/components/nuevo-cliente";

export default async function Page() {
  await exigirPermisoPagina("clientes");
  return (
    <div className="ad-page">
      <PageHead
        titulo="Nuevo cliente"
        descripcion="El DNI o RUC es opcional, pero no puede repetirse."
        volver={{ href: "/panel/clientes", texto: "Clientes" }}
      />
      <Tarjeta>
        <NuevoCliente />
      </Tarjeta>
    </div>
  );
}
