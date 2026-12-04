// Cierre de sesión del personal mediante Auth.js.
"use client";
import { signOut } from "next-auth/react";
export function SignOutButton() {
  return (
    <button
      type="button"
      className="rp-logout"
      onClick={() => signOut({ callbackUrl: "/login" })}
    >
      Cerrar sesión
    </button>
  );
}
