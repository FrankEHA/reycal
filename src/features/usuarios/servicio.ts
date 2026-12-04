// Gestión del personal (solo ADMIN). Nunca deja el sistema sin un administrador activo.
import { hash } from "bcryptjs";
import { z } from "zod";
import {
  ErrorServicio,
  errorValidacion,
  esDuplicado,
  exigirPermiso,
  type Db,
  type UsuarioSesion,
} from "@/lib/servicio";

export const MIN_PASSWORD = 12;

const rol = z.enum(["ADMIN", "ATENCION", "TALLER"], { error: "Elige un rol válido" });
const password = z
  .string()
  .min(MIN_PASSWORD, `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres`)
  .max(128);

export const crearUsuarioSchema = z.object({
  nombre: z.string().trim().min(2, "Escribe el nombre").max(120),
  email: z.string().trim().toLowerCase().email("Correo inválido").max(254),
  rol,
  password,
});

export const editarUsuarioSchema = z.object({
  nombre: z.string().trim().min(2, "Escribe el nombre").max(120),
  rol,
  activo: z.boolean(),
});

function parsear<T>(schema: z.ZodType<T>, datos: unknown): T {
  const r = schema.safeParse(datos);
  if (!r.success) throw errorValidacion(r.error.issues.map((i) => i.message));
  return r.data;
}

export async function listarUsuarios(db: Db, usuario: UsuarioSesion) {
  exigirPermiso(usuario, "administrar");
  return db.usuarioPersonal.findMany({
    orderBy: [{ activo: "desc" }, { nombre: "asc" }],
    select: { id: true, nombre: true, email: true, rol: true, activo: true, creadoEn: true },
  });
}

export async function crearUsuario(db: Db, usuario: UsuarioSesion, datos: unknown) {
  exigirPermiso(usuario, "administrar");
  const d = parsear(crearUsuarioSchema, datos);
  try {
    return await db.usuarioPersonal.create({
      data: {
        nombre: d.nombre,
        email: d.email,
        rol: d.rol,
        passwordHash: await hash(d.password, 12),
      },
      select: { id: true },
    });
  } catch (e) {
    if (esDuplicado(e)) throw new ErrorServicio("Ya existe un usuario con ese correo.", 409);
    throw e;
  }
}

export async function editarUsuario(
  db: Db,
  usuario: UsuarioSesion,
  id: string,
  datos: unknown,
) {
  exigirPermiso(usuario, "administrar");
  const d = parsear(editarUsuarioSchema, datos);
  return db.$transaction(async (tx) => {
    // Serializa los cambios de rol/estado para que la regla del último admin sea atómica.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('usuarios_admin', 0))`;
    const actual = await tx.usuarioPersonal.findUnique({ where: { id } });
    if (!actual) throw new ErrorServicio("Usuario no encontrado.", 404);
    const dejaDeSerAdmin =
      actual.rol === "ADMIN" && actual.activo && (d.rol !== "ADMIN" || !d.activo);
    if (dejaDeSerAdmin) {
      const otros = await tx.usuarioPersonal.count({
        where: { rol: "ADMIN", activo: true, id: { not: id } },
      });
      if (otros === 0)
        throw new ErrorServicio(
          "No se puede desactivar ni cambiar el rol del último administrador.",
          409,
        );
    }
    return tx.usuarioPersonal.update({
      where: { id },
      data: { nombre: d.nombre, rol: d.rol, activo: d.activo },
      select: { id: true },
    });
  });
}

export async function restablecerPassword(
  db: Db,
  usuario: UsuarioSesion,
  id: string,
  nueva: unknown,
) {
  exigirPermiso(usuario, "administrar");
  const pass = parsear(password, nueva);
  const r = await db.usuarioPersonal.updateMany({
    where: { id },
    data: { passwordHash: await hash(pass, 12) },
  });
  if (!r.count) throw new ErrorServicio("Usuario no encontrado.", 404);
}
