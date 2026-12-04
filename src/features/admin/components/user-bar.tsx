// Barra superior del panel: aviso de vencimientos y menú del usuario.
// La búsqueda de pedidos está en el navbar.
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { Bell, ChevronDown, LogOut, UserCircle2 } from "lucide-react";

export function UserBar({
  nombre,
  rol,
  porVencer,
}: {
  nombre: string;
  rol: string;
  porVencer: number;
}) {
  const [abierto, setAbierto] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !menu.current?.contains(e.target as Node))
        setAbierto(false);
    };
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", cerrar);
    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("keydown", cerrar);
    };
  }, [abierto]);

  return (
    <div className="ad-userbar">
      <Link
        href="/panel/pedidos?porVencer=1"
        className="ad-icon-btn"
        aria-label={`${porVencer} pedidos por vencer`}
        title="Pedidos por vencer"
      >
        <Bell size={20} />
        {porVencer > 0 && <span className="ad-badge">{porVencer}</span>}
      </Link>
      <div className="ad-user-menu" ref={menu}>
        <button
          type="button"
          className="ad-user"
          aria-haspopup="menu"
          aria-expanded={abierto}
          onClick={() => setAbierto(!abierto)}
        >
          <UserCircle2 size={28} />
          <span>
            {nombre}
            <small>{rol}</small>
          </span>
          <ChevronDown size={16} />
        </button>
        {abierto && (
          <div className="ad-user-pop" role="menu">
            <button type="button" role="menuitem" onClick={() => signOut({ callbackUrl: "/login" })}>
              <LogOut size={16} /> Cerrar sesión
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
