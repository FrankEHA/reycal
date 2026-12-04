// Catálogo interno: prendas, materiales, lista de precios, descuentos por volumen
// y configuración general. Leer es libre para quien registra pedidos o cotiza;
// modificar es solo para ADMIN.
import { z } from "zod";
import { aCentimos, deCentimos } from "@/lib/format";
import {
  ErrorServicio,
  errorValidacion,
  esDuplicado,
  exigirPermiso,
  type Db,
  type UsuarioSesion,
} from "@/lib/servicio";
import type { RangoDescuento } from "@/lib/cotizaciones/calculo";
import { PLANTILLA_AVISO_POR_DEFECTO } from "@/lib/whatsapp";

export const VIGENCIA_POR_DEFECTO = 7;

function parsear<T>(schema: z.ZodType<T>, datos: unknown): T {
  const r = schema.safeParse(datos);
  if (!r.success) throw errorValidacion(r.error.issues.map((i) => i.message));
  return r.data;
}

/** Datos de catálogo para formularios: prendas y materiales activos, precios en céntimos. */
export async function obtenerCatalogo(db: Db) {
  const [prendas, materiales, precios, rangos, vigenciaDias] = await Promise.all([
    db.prenda.findMany({ where: { activo: true }, orderBy: { nombre: "asc" } }),
    db.material.findMany({ where: { activo: true }, orderBy: { nombre: "asc" } }),
    db.listaPrecio.findMany(),
    obtenerRangos(db),
    obtenerVigencia(db),
  ]);
  return {
    prendas: prendas.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      categoria: p.categoria,
      precioDesdeCentimos: aCentimos(p.precioDesde),
      aLaMedida: p.categoria === "a-la-medida",
    })),
    materiales: materiales.map((m) => ({ id: m.id, nombre: m.nombre })),
    precios: precios.map((p) => ({
      prendaId: p.prendaId,
      materialId: p.materialId,
      centimos: aCentimos(p.precio),
    })),
    rangos,
    vigenciaDias,
  };
}
export type CatalogoFormulario = Awaited<ReturnType<typeof obtenerCatalogo>>;

export async function obtenerRangos(db: Db): Promise<RangoDescuento[]> {
  return db.descuentoVolumen.findMany({
    orderBy: { cantidadMinima: "asc" },
    select: { cantidadMinima: true, porcentaje: true },
  });
}

/** Parámetros generales para la pantalla de Configuración. */
export async function obtenerConfiguracion(db: Db) {
  const c = await db.configuracion.findUnique({ where: { id: 1 } });
  return {
    vigenciaCotizacionDias: c?.vigenciaCotizacionDias ?? VIGENCIA_POR_DEFECTO,
    adelantoMinimoPorcentaje: c?.adelantoMinimoPorcentaje ?? 40,
    plantillaAviso: c?.plantillaAviso ?? PLANTILLA_AVISO_POR_DEFECTO,
    permitirEntregaConSaldo: c?.permitirEntregaConSaldo ?? false,
  };
}

export async function obtenerVigencia(db: Db): Promise<number> {
  const c = await db.configuracion.findUnique({ where: { id: 1 } });
  return c?.vigenciaCotizacionDias ?? VIGENCIA_POR_DEFECTO;
}

/** Vista de administración: todas las prendas y materiales, incluidos inactivos. */
export async function obtenerCatalogoAdmin(db: Db, usuario: UsuarioSesion) {
  exigirPermiso(usuario, "administrar");
  const [prendas, materiales, precios] = await Promise.all([
    db.prenda.findMany({ orderBy: [{ activo: "desc" }, { nombre: "asc" }] }),
    db.material.findMany({ orderBy: [{ activo: "desc" }, { nombre: "asc" }] }),
    db.listaPrecio.findMany(),
  ]);
  return {
    prendas: prendas.map((p) => ({
      id: p.id,
      slug: p.slug,
      nombre: p.nombre,
      categoria: p.categoria,
      activo: p.activo,
      precioDesdeCentimos: aCentimos(p.precioDesde),
    })),
    materiales: materiales.map((m) => ({ id: m.id, nombre: m.nombre, activo: m.activo })),
    precios: precios.map((p) => ({
      prendaId: p.prendaId,
      materialId: p.materialId,
      centimos: aCentimos(p.precio),
    })),
  };
}

const monto = z
  .union([z.string(), z.number()])
  .transform((v, ctx) => {
    try {
      const c = aCentimos(v);
      if (c < 0 || c > 99_999_999) throw new Error();
      return c;
    } catch {
      ctx.addIssue({ code: "custom", message: "Precio inválido" });
      return z.NEVER;
    }
  });

export async function guardarPrecios(db: Db, usuario: UsuarioSesion, datos: unknown) {
  exigirPermiso(usuario, "administrar");
  const filas = parsear(
    z
      .array(
        z.object({
          prendaId: z.number().int().positive(),
          materialId: z.number().int().positive(),
          precio: monto.nullable(),
        }),
      )
      .max(5000),
    datos,
  );
  await db.$transaction(async (tx) => {
    for (const f of filas) {
      const where = { prendaId_materialId: { prendaId: f.prendaId, materialId: f.materialId } };
      if (f.precio === null) {
        await tx.listaPrecio.deleteMany({ where: { prendaId: f.prendaId, materialId: f.materialId } });
      } else {
        await tx.listaPrecio.upsert({
          where,
          update: { precio: deCentimos(f.precio) },
          create: { prendaId: f.prendaId, materialId: f.materialId, precio: deCentimos(f.precio) },
        });
      }
    }
  });
}

export async function guardarDescuentos(db: Db, usuario: UsuarioSesion, datos: unknown) {
  exigirPermiso(usuario, "administrar");
  const rangos = parsear(
    z
      .array(
        z.object({
          cantidadMinima: z
            .number({ error: "Cantidad mínima inválida" })
            .int("La cantidad mínima debe ser un número entero")
            .min(2, "La cantidad mínima debe ser al menos 2")
            .max(10000),
          porcentaje: z
            .number({ error: "Porcentaje inválido" })
            .int("El porcentaje debe ser un número entero")
            .min(1, "El porcentaje debe ser mayor que 0")
            .max(90, "El porcentaje no puede superar 90 %"),
        }),
      )
      .max(20, "Máximo 20 rangos"),
    datos,
  );
  const minimos = rangos.map((r) => r.cantidadMinima);
  if (new Set(minimos).size !== minimos.length)
    throw errorValidacion(["Hay dos rangos con la misma cantidad mínima."]);
  await db.$transaction(async (tx) => {
    await tx.descuentoVolumen.deleteMany({});
    if (rangos.length) await tx.descuentoVolumen.createMany({ data: rangos });
  });
}

export async function guardarConfiguracion(db: Db, usuario: UsuarioSesion, datos: unknown) {
  exigirPermiso(usuario, "administrar");
  const d = parsear(
    z.object({
      vigenciaCotizacionDias: z
        .number({ error: "Indica los días de vigencia" })
        .int("Los días deben ser un número entero")
        .min(1, "La vigencia mínima es 1 día")
        .max(90, "La vigencia máxima es 90 días"),
      adelantoMinimoPorcentaje: z
        .number({ error: "Indica el adelanto mínimo" })
        .int("El adelanto mínimo debe ser un número entero")
        .min(0, "El adelanto mínimo no puede ser negativo")
        .max(100, "El adelanto mínimo no puede superar 100 %"),
      plantillaAviso: z
        .string()
        .trim()
        .min(10, "Escribe el mensaje del aviso")
        .max(600, "El mensaje admite como máximo 600 caracteres")
        .refine((t) => t.includes("{numero}"), "El mensaje debe incluir {numero}"),
      permitirEntregaConSaldo: z.boolean(),
    }),
    datos,
  );
  await db.configuracion.upsert({ where: { id: 1 }, update: d, create: { id: 1, ...d } });
}

const slugDe = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export async function crearPrenda(db: Db, usuario: UsuarioSesion, datos: unknown) {
  exigirPermiso(usuario, "administrar");
  const d = parsear(
    z.object({
      nombre: z.string().trim().min(2, "Escribe el nombre de la prenda").max(120),
      categoria: z.string().trim().min(2, "Escribe la categoría").max(60),
      precioDesde: monto,
    }),
    datos,
  );
  try {
    await db.prenda.create({
      data: {
        nombre: d.nombre,
        categoria: slugDe(d.categoria),
        slug: slugDe(d.nombre),
        precioDesde: deCentimos(d.precioDesde),
      },
    });
  } catch (e) {
    if (esDuplicado(e)) throw new ErrorServicio("Ya existe una prenda con ese nombre.", 409);
    throw e;
  }
}

export async function crearMaterial(db: Db, usuario: UsuarioSesion, datos: unknown) {
  exigirPermiso(usuario, "administrar");
  const d = parsear(
    z.object({ nombre: z.string().trim().min(2, "Escribe el nombre del material").max(80) }),
    datos,
  );
  try {
    await db.material.create({ data: d });
  } catch (e) {
    if (esDuplicado(e)) throw new ErrorServicio("Ese material ya existe.", 409);
    throw e;
  }
}

export async function cambiarActivo(
  db: Db,
  usuario: UsuarioSesion,
  tipo: "prenda" | "material",
  id: number,
  activo: boolean,
) {
  exigirPermiso(usuario, "administrar");
  const r =
    tipo === "prenda"
      ? await db.prenda.updateMany({ where: { id }, data: { activo } })
      : await db.material.updateMany({ where: { id }, data: { activo } });
  if (!r.count) throw new ErrorServicio("No encontrado.", 404);
}
