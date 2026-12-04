// Cada recurso protegido comprueba también vigencia y rol actuales en PostgreSQL,
// una sola vez por petición: cache() comparte el resultado entre layout, página y acciones.
import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/prisma";
import { esRol, puede, type Permiso } from "@/config/permissions";
import type { UsuarioSesion } from "@/lib/servicio";

export const personalActual = cache(async (): Promise<UsuarioSesion | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await prisma.usuarioPersonal.findUnique({
    where: { id: session.user.id },
    select: { id: true, nombre: true, rol: true, activo: true },
  });
  if (!user?.activo || !esRol(user.rol)) return null;
  return { id: user.id, nombre: user.nombre, rol: user.rol };
});

/** Páginas del panel: sin sesión redirige al login. */
export async function exigirPersonal(): Promise<UsuarioSesion> {
  const user = await personalActual();
  if (!user) redirect("/login");
  return user;
}

/** Páginas restringidas por rol: sin permiso vuelve al inicio del panel. */
export async function exigirPermisoPagina(permiso: Permiso): Promise<UsuarioSesion> {
  const user = await exigirPersonal();
  if (!puede(user.rol, permiso)) redirect("/panel?sin-permiso=1");
  return user;
}
