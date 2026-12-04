// Datos de ejemplo para desarrollo: un usuario por rol, catálogo, precios,
// descuentos por volumen y el cliente Club Deportivo Huancayo Juniors.
// Las contraseñas de desarrollo están aquí y en el README; nunca en el código de la app.
// Es idempotente: se puede ejecutar varias veces sin duplicar datos.
import "dotenv/config";
import { hash } from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/lib/generated/prisma/client";
import { prendas as catalogoPublico } from "../src/features/sitio/catalogo";

if (process.env.NODE_ENV === "production") {
  console.error("El seed de desarrollo no se ejecuta en producción.");
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 8000,
  }),
});

// Contraseñas SOLO para desarrollo local. Cámbialas en cualquier entorno compartido.
const usuarios = [
  { email: "admin@reycal.pe", nombre: "Carlos Reyes", rol: "ADMIN", password: "Admin-Reycal-2026" },
  { email: "atencion@reycal.pe", nombre: "Lucía Calderón", rol: "ATENCION", password: "Atencion-Reycal-2026" },
  { email: "taller@reycal.pe", nombre: "Juan Pérez", rol: "TALLER", password: "Taller-Reycal-2026" },
] as const;

const materiales = [
  "Jersey algodón",
  "Piqué",
  "Dry-fit",
  "Poliéster",
  "Franela",
  "Polar",
  "Drill",
];

// Prendas internas que no aparecen en el catálogo público.
const prendasExtra = [
  { slug: "polo-cuello-redondo", nombre: "Polo cuello redondo", categoria: "polos", precioDesde: "18.00" },
  { slug: "buzo-deportivo-completo", nombre: "Buzo deportivo completo", categoria: "buzos", precioDesde: "80.00" },
];

// Lista de precios de ejemplo: [slug de prenda, material, precio].
const precios: [string, string, string][] = [
  ["polo-cuello-redondo", "Jersey algodón", "22.00"],
  ["polo-cuello-redondo", "Dry-fit", "25.00"],
  ["polo-pique-con-logo", "Piqué", "35.00"],
  ["polo-dry-fit-sublimado", "Dry-fit", "25.00"],
  ["buzo-deportivo-escolar", "Franela", "85.00"],
  ["buzo-deportivo-escolar", "Polar", "95.00"],
  ["buzo-deportivo-completo", "Franela", "80.00"],
  ["buzo-deportivo-completo", "Polar", "90.00"],
  ["casaca-cortaviento", "Poliéster", "70.00"],
  ["conjunto-de-futbol", "Dry-fit", "45.00"],
  ["camiseta-personalizada", "Dry-fit", "30.00"],
  ["short-deportivo", "Dry-fit", "20.00"],
  ["terno-a-la-medida", "Drill", "350.00"],
];

async function main() {
  for (const u of usuarios) {
    await prisma.usuarioPersonal.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        nombre: u.nombre,
        rol: u.rol,
        passwordHash: await hash(u.password, 12),
      },
    });
  }

  for (const nombre of materiales)
    await prisma.material.upsert({ where: { nombre }, update: {}, create: { nombre } });

  const todas = [
    ...catalogoPublico.map((p) => ({
      slug: p.slug,
      nombre: p.name,
      categoria: p.categoria,
      precioDesde: p.price.toFixed(2),
    })),
    ...prendasExtra,
  ];
  for (const p of todas)
    await prisma.prenda.upsert({ where: { slug: p.slug }, update: {}, create: p });

  const prendaId = new Map(
    (await prisma.prenda.findMany({ select: { id: true, slug: true } })).map((p) => [p.slug, p.id]),
  );
  const materialId = new Map(
    (await prisma.material.findMany({ select: { id: true, nombre: true } })).map((m) => [m.nombre, m.id]),
  );
  for (const [slug, material, precio] of precios) {
    const ids = { prendaId: prendaId.get(slug)!, materialId: materialId.get(material)! };
    await prisma.listaPrecio.upsert({
      where: { prendaId_materialId: ids },
      update: {},
      create: { ...ids, precio },
    });
  }

  // Rangos iniciales; Reycal los ajustará desde Catálogo y precios.
  for (const r of [
    { cantidadMinima: 12, porcentaje: 5 },
    { cantidadMinima: 50, porcentaje: 10 },
  ])
    await prisma.descuentoVolumen.upsert({
      where: { cantidadMinima: r.cantidadMinima },
      update: {},
      create: r,
    });

  await prisma.configuracion.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, vigenciaCotizacionDias: 7 },
  });

  const club = await prisma.cliente.findFirst({
    where: { nombre: "Club Deportivo Huancayo Juniors" },
  });
  if (!club)
    await prisma.cliente.create({
      data: {
        tipo: "INSTITUCIONAL",
        nombre: "Club Deportivo Huancayo Juniors",
        documento: "20601234567",
        telefono: "964123456",
        direccion: "Av. Huancavelica 450, Huancayo",
      },
    });

  console.log("Seed completado: 3 usuarios, catálogo, precios, descuentos y cliente de ejemplo.");
}

main()
  .catch((e) => {
    console.error("No se pudo ejecutar el seed:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
