// Permisos por rol (RF-11). Se verifican en el servidor; el menú solo los refleja.

export type Rol = "ADMIN" | "ATENCION" | "TALLER";

export const ETIQUETA_ROL: Record<Rol, string> = {
  ADMIN: "Administrador",
  ATENCION: "Atención",
  TALLER: "Taller",
};

export const PERMISOS = {
  /** Usuarios, lista de precios, descuentos y configuración. */
  administrar: ["ADMIN"],
  clientes: ["ADMIN", "ATENCION"],
  pedidosEditar: ["ADMIN", "ATENCION"],
  pedidosVer: ["ADMIN", "ATENCION", "TALLER"],
  verPrecios: ["ADMIN", "ATENCION"],
  cotizaciones: ["ADMIN", "ATENCION"],
  solicitudes: ["ADMIN", "ATENCION"],
  cambiarEstado: ["ADMIN", "TALLER"],
  /** Sprint 3: pagos y saldos (el taller no los ve). */
  pagos: ["ADMIN", "ATENCION"],
  anularPagos: ["ADMIN"],
  /** Almacén, aviso por WhatsApp y registro de entrega. */
  entregas: ["ADMIN", "ATENCION"],
  /** Sprint 4. */
  reportes: ["ADMIN"],
} as const satisfies Record<string, readonly Rol[]>;

export type Permiso = keyof typeof PERMISOS;

export function puede(rol: Rol, permiso: Permiso): boolean {
  return (PERMISOS[permiso] as readonly Rol[]).includes(rol);
}

export function esRol(valor: unknown): valor is Rol {
  return valor === "ADMIN" || valor === "ATENCION" || valor === "TALLER";
}
