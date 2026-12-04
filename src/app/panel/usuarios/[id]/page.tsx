// Edición de usuario: rol, estado y restablecimiento de contraseña (RF-11, solo ADMIN).
import { notFound } from "next/navigation";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { esRol } from "@/config/permissions";
import { PageHead, Tarjeta } from "@/features/admin/components/ui";
import { RestablecerPassword, UsuarioForm } from "@/features/usuarios/components/usuario-form";

export default async function Page({ params }: PageProps<"/panel/usuarios/[id]">) {
  await exigirPermisoPagina("administrar");
  const { id } = await params;
  const u = await prisma.usuarioPersonal.findUnique({
    where: { id },
    select: { id: true, nombre: true, email: true, rol: true, activo: true },
  });
  if (!u || !esRol(u.rol)) notFound();
  return (
    <div className="ad-page">
      <PageHead titulo={u.nombre} descripcion={u.email} volver={{ href: "/panel/usuarios", texto: "Usuarios" }} />
      <Tarjeta titulo="Datos y rol">
        <UsuarioForm usuario={{ ...u, rol: u.rol }} />
      </Tarjeta>
      <Tarjeta titulo="Restablecer contraseña">
        <RestablecerPassword id={u.id} />
      </Tarjeta>
    </div>
  );
}
