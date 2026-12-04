// Alta y edición de personal; el servidor vuelve a validar todo y protege al último admin.
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Save, UserPlus } from "lucide-react";
import { ETIQUETA_ROL, type Rol } from "@/config/permissions";
import {
  crearUsuarioAction,
  editarUsuarioAction,
  restablecerPasswordAction,
} from "../actions";

const ROLES: Rol[] = ["ADMIN", "ATENCION", "TALLER"];
const MIN = 12;

type Usuario = { id: string; nombre: string; email: string; rol: Rol; activo: boolean };

export function UsuarioForm({ usuario }: { usuario?: Usuario }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const [mensaje, setMensaje] = useState("");

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setEnviando(true);
    setErrores([]);
    setMensaje("");
    const datos = {
      nombre: String(f.get("nombre") ?? ""),
      rol: String(f.get("rol") ?? ""),
      ...(usuario
        ? { activo: f.get("activo") === "on" }
        : { email: String(f.get("email") ?? ""), password: String(f.get("password") ?? "") }),
    };
    const r = usuario ? await editarUsuarioAction(usuario.id, datos) : await crearUsuarioAction(datos);
    setEnviando(false);
    if (!r.ok) return setErrores(r.errores.length ? r.errores : [r.error]);
    if (usuario) {
      setMensaje("Cambios guardados.");
      router.refresh();
    } else {
      router.push("/panel/usuarios?creado=1");
    }
  }

  return (
    <form className="ad-form" onSubmit={guardar} noValidate={false}>
      <div className="ad-form-grid">
        <label>
          Nombre completo
          <input name="nombre" required minLength={2} maxLength={120} defaultValue={usuario?.nombre} />
        </label>
        <label>
          Correo (usuario de acceso)
          <input
            name="email"
            type="email"
            required={!usuario}
            disabled={!!usuario}
            defaultValue={usuario?.email}
            autoComplete="off"
          />
        </label>
        <label>
          Rol
          <select name="rol" defaultValue={usuario?.rol ?? "ATENCION"}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ETIQUETA_ROL[r]}
              </option>
            ))}
          </select>
        </label>
        {usuario ? (
          <label className="ad-check">
            <input type="checkbox" name="activo" defaultChecked={usuario.activo} />
            Usuario activo (puede iniciar sesión)
          </label>
        ) : (
          <label>
            Contraseña inicial
            <input name="password" type="password" required minLength={MIN} maxLength={128} autoComplete="new-password" />
            <small className="ad-hint">Mínimo {MIN} caracteres. Compártela en persona.</small>
          </label>
        )}
      </div>
      <Mensajes errores={errores} mensaje={mensaje} />
      <div className="ad-form-actions">
        <button type="submit" className="ad-btn ad-btn-primary" disabled={enviando}>
          {usuario ? <Save size={17} /> : <UserPlus size={17} />}
          {enviando ? "Guardando…" : usuario ? "Guardar cambios" : "Crear usuario"}
        </button>
      </div>
    </form>
  );
}

export function RestablecerPassword({ id }: { id: string }) {
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const [mensaje, setMensaje] = useState("");

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const pass = String(f.get("password") ?? "");
    if (pass !== String(f.get("repetir") ?? "")) return setErrores(["Las contraseñas no coinciden."]);
    setEnviando(true);
    setErrores([]);
    setMensaje("");
    const r = await restablecerPasswordAction(id, pass);
    setEnviando(false);
    if (!r.ok) return setErrores(r.errores.length ? r.errores : [r.error]);
    form.reset();
    setMensaje("Contraseña restablecida. Compártela con el usuario en persona.");
  }

  return (
    <form className="ad-form" onSubmit={enviar}>
      <div className="ad-form-grid">
        <label>
          Nueva contraseña
          <input name="password" type="password" required minLength={MIN} maxLength={128} autoComplete="new-password" />
        </label>
        <label>
          Repetir contraseña
          <input name="repetir" type="password" required minLength={MIN} maxLength={128} autoComplete="new-password" />
        </label>
      </div>
      <Mensajes errores={errores} mensaje={mensaje} />
      <div className="ad-form-actions">
        <button type="submit" className="ad-btn" disabled={enviando}>
          <KeyRound size={17} /> {enviando ? "Guardando…" : "Restablecer contraseña"}
        </button>
      </div>
    </form>
  );
}

export function Mensajes({ errores, mensaje }: { errores: string[]; mensaje?: string }) {
  return (
    <>
      {errores.length > 0 && (
        <ul className="ad-errores" role="alert">
          {errores.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {mensaje && (
        <p className="ad-ok" role="status">
          {mensaje}
        </p>
      )}
    </>
  );
}
