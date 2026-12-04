// Envoltorio de server actions: exige sesión vigente y convierte errores en resultados.
import "server-only";
import { personalActual } from "@/lib/auth/session";
import { aResultadoError, type Resultado, type UsuarioSesion } from "@/lib/servicio";

export async function ejecutar<T>(
  fn: (usuario: UsuarioSesion) => Promise<T>,
): Promise<Resultado<T>> {
  const usuario = await personalActual();
  if (!usuario)
    return {
      ok: false,
      status: 401,
      error: "Tu sesión expiró. Vuelve a iniciar sesión.",
      errores: [],
    };
  try {
    return { ok: true, datos: await fn(usuario) };
  } catch (e) {
    return aResultadoError(e);
  }
}
