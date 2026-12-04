// Menú lateral del panel: muestra solo las secciones del rol, la sección activa
// y el aviso de pedidos por vencer. El modo oscuro está en el navbar.
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  ClipboardList,
  Coins,
  FileText,
  Home,
  Inbox,
  Package,
  Scissors,
  Settings,
  Tag,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { puede, type Permiso, type Rol } from "@/config/permissions";

type Item = { nombre: string; href: string; Icon: LucideIcon; permiso: Permiso; contador?: number };

export function AdminSidebar({
  rol,
  solicitudesNuevas,
  porVencer,
}: {
  rol: Rol;
  solicitudesNuevas: number;
  porVencer: number;
}) {
  const pathname = usePathname();

  const principal: Item[] = [
    { nombre: "Inicio", href: "/panel", Icon: Home, permiso: "pedidosVer" },
    { nombre: "Pedidos", href: "/panel/pedidos", Icon: ClipboardList, permiso: "pedidosVer" },
    { nombre: "Cotizaciones", href: "/panel/cotizaciones", Icon: FileText, permiso: "cotizaciones" },
    {
      nombre: "Solicitudes web",
      href: "/panel/solicitudes-cotizacion",
      Icon: Inbox,
      permiso: "solicitudes",
      contador: solicitudesNuevas,
    },
    { nombre: "Clientes", href: "/panel/clientes", Icon: Users, permiso: "clientes" },
    { nombre: "Taller", href: "/panel/taller", Icon: Scissors, permiso: "pedidosVer" },
    { nombre: "Pagos y caja", href: "/panel/pagos", Icon: Coins, permiso: "pagos" },
    { nombre: "Almacén y entregas", href: "/panel/almacen", Icon: Package, permiso: "entregas" },
    { nombre: "Reportes", href: "/panel/reportes", Icon: BarChart3, permiso: "reportes" },
  ];
  const administracion: Item[] = [
    { nombre: "Catálogo y precios", href: "/panel/catalogo", Icon: Tag, permiso: "administrar" },
    { nombre: "Usuarios", href: "/panel/usuarios", Icon: User, permiso: "administrar" },
    { nombre: "Configuración", href: "/panel/configuracion", Icon: Settings, permiso: "administrar" },
  ];
  const visibles = (items: Item[]) => items.filter((i) => puede(rol, i.permiso));

  const item = ({ nombre, href, Icon, contador }: Item) => {
    const activo = href === "/panel" ? pathname === href : pathname.startsWith(href);
    return (
      <Link
        key={href}
        href={href}
        className={`ad-nav-item ${activo ? "ad-nav-active" : ""}`}
        aria-current={activo ? "page" : undefined}
      >
        <Icon size={18} />
        <span>{nombre}</span>
        {!!contador && (
          <span className="ad-nav-count" aria-label={`${contador} nuevas`}>
            {contador}
          </span>
        )}
      </Link>
    );
  };

  const admin = visibles(administracion);
  return (
    <aside className="ad-sidebar">
      <nav aria-label="Panel del personal">
        <p className="ad-nav-title">Principal</p>
        {visibles(principal).map(item)}
        {admin.length > 0 && <p className="ad-nav-title">Administración</p>}
        {admin.map(item)}
      </nav>
      {porVencer > 0 && (
        <div className="ad-alert">
          <Bell size={22} />
          <p>
            {porVencer === 1
              ? "1 pedido vence en 3 días o menos"
              : `${porVencer} pedidos vencen en 3 días o menos`}
          </p>
          <Link href="/panel/pedidos?porVencer=1">Ver pedidos</Link>
        </div>
      )}
    </aside>
  );
}
