// Acceso independiente del sitio público; exclusivo para personal.
import Link from "next/link";
import { LoginForm } from "@/features/auth/components/login-form";
import "@/features/solicitudes-cotizacion/panel.css";
export default function Page() {
  return (
    <main className="rp-login-page">
      <div>
        <Link href="/" className="rp-brand">
          Reycal
        </Link>
        <LoginForm />
        <Link href="/" className="rp-return">
          Volver al sitio público
        </Link>
      </div>
    </main>
  );
}
