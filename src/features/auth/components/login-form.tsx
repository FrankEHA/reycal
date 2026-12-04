// Inicio de sesión exclusivo del personal; no hay registro ni portal de clientes.
"use client";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { Eye, EyeOff } from "lucide-react";

export function LoginForm() {
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  // RNF-07: aviso cuando la sesión se cerró por inactividad (?motivo=inactividad).
  const porInactividad = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("motivo") === "inactividad",
    () => false,
  );
  const aviso = porInactividad ? "Tu sesión se cerró tras 30 minutos sin uso. Vuelve a ingresar." : "";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const result = await signIn("credentials", {
        email: String(form.get("email")).trim().toLowerCase(),
        password: form.get("password"),
        redirect: false,
      });
      if (result?.error)
        setError(
          "No se pudo iniciar sesión. Revisa tus credenciales o inténtalo más tarde.",
        );
      else {
        // Navegación completa: el enrutador del cliente pudo guardar "/panel → /login"
        // de cuando no había sesión; así se descarta esa caché y entra al panel.
        window.location.replace("/panel");
        return;
      }
    } catch {
      setError(
        "No pudimos conectar con el servicio de acceso. Inténtalo más tarde.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <form className="rp-login-form" onSubmit={submit}>
      <h1>Acceso del personal</h1>
      <p>Solo para el personal de Reycal: administración, atención y taller.</p>
      {aviso && (
        <p className="rp-error" role="status">
          {aviso}
        </p>
      )}
      <label htmlFor="staff-email">Correo</label>
      <input
        id="staff-email"
        name="email"
        type="email"
        autoComplete="username"
        maxLength={254}
        required
      />
      <label htmlFor="staff-password">Contraseña</label>
      <div className="rp-password">
        <input
          id="staff-password"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete="current-password"
          maxLength={128}
          required
        />
        <button
          type="button"
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {error && (
        <p className="rp-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="rp-primary" disabled={pending}>
        {pending ? "Ingresando…" : "Ingresar al panel"}
      </button>
    </form>
  );
}
