// Clientes (RF-01): búsqueda, alta y edición. El DNI/RUC no se puede repetir.
import { z } from "zod";
import {
  ErrorServicio,
  errorValidacion,
  esDuplicado,
  exigirPermiso,
  type Db,
  type UsuarioSesion,
} from "@/lib/servicio";

const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

export const clienteSchema = z
  .object({
    tipo: z.enum(["INDIVIDUAL", "INSTITUCIONAL"], { error: "Elige el tipo de cliente" }),
    nombre: z.string().trim().min(2, "Escribe el nombre o razón social").max(160),
    documento: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v.replace(/\s/g, "") : null))
      .refine((v) => v === null || /^(\d{8}|\d{11})$/.test(v), "El DNI tiene 8 dígitos y el RUC 11"),
    telefono: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v.replace(/[\s-]/g, "") : null))
      .refine((v) => v === null || /^\+?\d{6,15}$/.test(v), "Teléfono inválido"),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .optional()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || z.email().safeParse(v).success, "Correo inválido"),
    direccion: opcional(200),
  })
  .refine((d) => d.tipo !== "INSTITUCIONAL" || d.documento === null || d.documento.length === 11, {
    message: "Para una institución el documento debe ser un RUC de 11 dígitos",
    path: ["documento"],
  });

export type ClienteInput = z.input<typeof clienteSchema>;

function parsear(datos: unknown) {
  const r = clienteSchema.safeParse(datos);
  if (!r.success) throw errorValidacion(r.error.issues.map((i) => i.message));
  return r.data;
}

const mensajeDuplicado = (doc: string) =>
  new ErrorServicio(
    `Ya existe un cliente con el ${doc.length === 8 ? "DNI" : "RUC"} ${doc}.`,
    409,
  );

export const POR_PAGINA_CLIENTES = 20;

export async function buscarClientes(
  db: Db,
  usuario: UsuarioSesion,
  { q = "", pagina = 1 }: { q?: string; pagina?: number },
) {
  exigirPermiso(usuario, "clientes");
  const texto = q.trim().slice(0, 120);
  const where = texto
    ? {
        OR: [
          { nombre: { contains: texto, mode: "insensitive" as const } },
          { documento: { startsWith: texto.replace(/\s/g, "") } },
        ],
      }
    : {};
  const [filas, total] = await Promise.all([
    db.cliente.findMany({
      where,
      orderBy: { nombre: "asc" },
      take: POR_PAGINA_CLIENTES,
      skip: (Math.max(1, pagina) - 1) * POR_PAGINA_CLIENTES,
      include: { _count: { select: { pedidos: true } } },
    }),
    db.cliente.count({ where }),
  ]);
  return { filas, total };
}

/** Opciones rápidas para el selector del formulario de pedido o cotización. */
export async function opcionesClientes(db: Db, usuario: UsuarioSesion, q: string) {
  exigirPermiso(usuario, "clientes");
  const texto = q.trim().slice(0, 120);
  return db.cliente.findMany({
    where: texto
      ? {
          OR: [
            { nombre: { contains: texto, mode: "insensitive" } },
            { documento: { startsWith: texto } },
            { telefono: { contains: texto } },
          ],
        }
      : {},
    orderBy: { nombre: "asc" },
    take: 10,
    select: { id: true, nombre: true, documento: true, tipo: true, telefono: true },
  });
}

export async function obtenerCliente(db: Db, usuario: UsuarioSesion, id: number) {
  exigirPermiso(usuario, "clientes");
  return db.cliente.findUnique({
    where: { id },
    include: {
      pedidos: {
        orderBy: { creadoEn: "desc" },
        take: 20,
        select: { id: true, numero: true, fechaEntrega: true, estado: true, total: true },
      },
    },
  });
}

export async function crearCliente(db: Db, usuario: UsuarioSesion, datos: unknown) {
  exigirPermiso(usuario, "clientes");
  const d = parsear(datos);
  if (d.documento && (await db.cliente.findUnique({ where: { documento: d.documento } })))
    throw mensajeDuplicado(d.documento);
  try {
    return await db.cliente.create({
      data: d,
      select: { id: true, nombre: true, documento: true, tipo: true, telefono: true },
    });
  } catch (e) {
    if (esDuplicado(e) && d.documento) throw mensajeDuplicado(d.documento);
    throw e;
  }
}

export async function actualizarCliente(
  db: Db,
  usuario: UsuarioSesion,
  id: number,
  datos: unknown,
) {
  exigirPermiso(usuario, "clientes");
  const d = parsear(datos);
  if (d.documento) {
    const otro = await db.cliente.findUnique({ where: { documento: d.documento } });
    if (otro && otro.id !== id) throw mensajeDuplicado(d.documento);
  }
  try {
    const r = await db.cliente.updateMany({ where: { id }, data: d });
    if (!r.count) throw new ErrorServicio("Cliente no encontrado.", 404);
  } catch (e) {
    if (esDuplicado(e) && d.documento) throw mensajeDuplicado(d.documento);
    throw e;
  }
}
