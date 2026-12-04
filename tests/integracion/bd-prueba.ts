// Base PostgreSQL de pruebas en memoria (PGlite): aplica las migraciones reales
// y devuelve un cliente Prisma. Nunca lee DATABASE_URL ni toca la base del proyecto.
import { readdir, readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "bcryptjs";
import { PrismaClient } from "../../src/lib/generated/prisma/client";
import type { UsuarioSesion } from "../../src/lib/servicio";

async function puertoLibre(): Promise<number> {
  const server = createServer();
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as { port: number };
  await new Promise((r) => server.close(r));
  return port;
}

export async function crearBdPrueba() {
  const pg = await PGlite.create();
  const dir = "prisma/migrations";
  const migraciones = (await readdir(dir, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  for (const m of migraciones) await pg.exec(await readFile(join(dir, m, "migration.sql"), "utf8"));

  const port = await puertoLibre();
  const socket = new PGLiteSocketServer({ db: pg, port, host: "127.0.0.1", maxConnections: 10 });
  await socket.start();
  const prisma = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?sslmode=disable`,
    }),
  });

  return {
    prisma,
    async cerrar() {
      await prisma.$disconnect();
      await socket.stop();
      await pg.close();
    },
  };
}

/** Usuarios por rol y datos mínimos de catálogo para las pruebas. */
export async function sembrarBase(prisma: PrismaClient) {
  const passwordHash = await hash("contraseña-de-prueba", 4);
  const usuarios = {} as Record<"ADMIN" | "ATENCION" | "TALLER", UsuarioSesion>;
  for (const rol of ["ADMIN", "ATENCION", "TALLER"] as const) {
    const u = await prisma.usuarioPersonal.create({
      data: { email: `${rol.toLowerCase()}@prueba.test`, nombre: `Usuario ${rol}`, rol, passwordHash },
    });
    usuarios[rol] = { id: u.id, nombre: u.nombre, rol };
  }
  const prenda = await prisma.prenda.create({
    data: { slug: "polo-cuello-redondo", nombre: "Polo cuello redondo", categoria: "polos", precioDesde: "18.00" },
  });
  const buzo = await prisma.prenda.create({
    data: { slug: "buzo", nombre: "Buzo deportivo", categoria: "buzos", precioDesde: "80.00" },
  });
  const material = await prisma.material.create({ data: { nombre: "Jersey algodón" } });
  await prisma.listaPrecio.create({ data: { prendaId: prenda.id, materialId: material.id, precio: "22.00" } });
  await prisma.descuentoVolumen.createMany({
    data: [
      { cantidadMinima: 12, porcentaje: 5 },
      { cantidadMinima: 50, porcentaje: 10 },
    ],
  });
  await prisma.configuracion.create({ data: { id: 1, vigenciaCotizacionDias: 7 } });
  const cliente = await prisma.cliente.create({
    data: { tipo: "INSTITUCIONAL", nombre: "Club Deportivo Huancayo Juniors", documento: "20601234567" },
  });
  return { usuarios, prenda, buzo, material, cliente };
}
