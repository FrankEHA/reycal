// Base común de la capa de servicios: errores con código HTTP, usuario y permisos.
// Los servicios reciben el cliente Prisma como parámetro para poder probarse
// contra una base de pruebas; no importan "server-only" ni APIs de Next.
import type { PrismaClient, Prisma } from "@/lib/generated/prisma/client";
import { puede, type Permiso, type Rol } from "@/config/permissions";

export type Db = PrismaClient;
export type Tx = Prisma.TransactionClient;

export type UsuarioSesion = { id: string; nombre: string; rol: Rol };

export class ErrorServicio extends Error {
  constructor(
    mensaje: string,
    public status: 400 | 403 | 404 | 409 = 400,
    public errores: string[] = [mensaje],
    /** Código para que la interfaz reaccione (p. ej. pedir autorización). */
    public codigo?: string,
  ) {
    super(mensaje);
    this.name = "ErrorServicio";
  }
}

export const errorValidacion = (errores: string[]) =>
  new ErrorServicio(errores[0] ?? "Datos inválidos", 400, errores);

export function exigirPermiso(usuario: UsuarioSesion, permiso: Permiso) {
  if (!puede(usuario.rol, permiso))
    throw new ErrorServicio("No tienes permiso para realizar esta acción.", 403);
}

/** true si el error es una violación de restricción única de Prisma. */
export function esDuplicado(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === "P2002"
  );
}

/** Resultado serializable para server actions. */
export type ResultadoError = {
  ok: false;
  status: number;
  error: string;
  errores: string[];
  codigo?: string;
};
export type Resultado<T = null> = { ok: true; datos: T } | ResultadoError;

export function aResultadoError(error: unknown): ResultadoError {
  if (error instanceof ErrorServicio)
    return {
      ok: false,
      status: error.status,
      error: error.message,
      errores: error.errores,
      ...(error.codigo ? { codigo: error.codigo } : {}),
    };
  console.error(error);
  return {
    ok: false,
    status: 500,
    error: "No se pudo completar la operación. Inténtalo de nuevo.",
    errores: [],
  };
}
