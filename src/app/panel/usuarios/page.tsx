// Usuarios del panel (RF-11, solo ADMIN).
import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { exigirPermisoPagina } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { ETIQUETA_ROL } from "@/config/permissions";
import { formatearFecha } from "@/lib/fechas";
import { listarUsuarios } from "@/features/usuarios/servicio";
import { Aviso, Avatar, Badge, PageHead, Tarjeta } from "@/features/admin/components/ui";

const tonoRol = { ADMIN: "violet", ATENCION: "sky", TALLER: "green" } as const;

export default async function Page({ searchParams }: PageProps<"/panel/usuarios">) {
  const usuario = await exigirPermisoPagina("administrar");
  const [usuarios, sp] = await Promise.all([listarUsuarios(prisma, usuario), searchParams]);
  return (
    <div className="ad-page">
      <PageHead
        titulo="Usuarios"
        descripcion="Personal con acceso al panel. Solo el administrador puede gestionarlos."
        acciones={
          <Link href="/panel/usuarios/nuevo" className="ad-btn ad-btn-primary">
            <Plus size={18} /> Nuevo usuario
          </Link>
        }
      />
      {sp.creado && <Aviso tono="exito">Usuario creado correctamente.</Aviso>}
      <Tarjeta>
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Rol</th>
                <th>Estado</th>
                <th>Alta</th>
                <th>
                  <span className="rc-sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id}>
                  <td>
                    <span className="ad-person">
                      <Avatar nombre={u.nombre} />
                      <span>
                        {u.nombre}
                        {u.id === usuario.id && " (tú)"}
                        <small>{u.email}</small>
                      </span>
                    </span>
                  </td>
                  <td>
                    <Badge tono={tonoRol[u.rol]}>{ETIQUETA_ROL[u.rol]}</Badge>
                  </td>
                  <td>
                    <Badge tono={u.activo ? "green" : "gray"}>{u.activo ? "Activo" : "Inactivo"}</Badge>
                  </td>
                  <td className="ad-muted">{formatearFecha(u.creadoEn.toISOString().slice(0, 10))}</td>
                  <td>
                    <Link href={`/panel/usuarios/${u.id}`} className="ad-btn ad-btn-sm">
                      <Pencil size={14} /> Editar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Tarjeta>
    </div>
  );
}
