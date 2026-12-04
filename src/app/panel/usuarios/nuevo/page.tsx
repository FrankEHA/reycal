// Alta de usuario del personal (RF-11, solo ADMIN).
import { exigirPermisoPagina } from "@/lib/auth/session";
import { PageHead, Tarjeta } from "@/features/admin/components/ui";
import { UsuarioForm } from "@/features/usuarios/components/usuario-form";

export default async function Page() {
  await exigirPermisoPagina("administrar");
  return (
    <div className="ad-page">
      <PageHead
        titulo="Nuevo usuario"
        descripcion="El correo será su usuario para iniciar sesión."
        volver={{ href: "/panel/usuarios", texto: "Usuarios" }}
      />
      <Tarjeta>
        <UsuarioForm />
      </Tarjeta>
    </div>
  );
}
