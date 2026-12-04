// Cliente PostgreSQL compartido; no abre conexiones durante el build.
// En desarrollo se reutiliza entre recargas, pero se recrea si cambia la configuración
// (al editar .env, Next recarga las variables sin reiniciar el proceso).
import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

const url = process.env.DATABASE_URL ?? "";

// La base local de `npx prisma dev` (PGlite) solo acepta una conexión a la vez:
// con varias en paralelo las corta ("Connection terminated unexpectedly").
// DATABASE_POOL_MAX permite fijar el tamaño del pool manualmente.
const esPrismaDev = /@(localhost|127\.0\.0\.1):5121[3-9]\//.test(url);
const maxConexiones = Number(process.env.DATABASE_POOL_MAX) || (esPrismaDev ? 1 : 10);
const firma = `${url}|${maxConexiones}`;

const globalDb = globalThis as unknown as { prisma?: PrismaClient; prismaFirma?: string };

if (globalDb.prisma && globalDb.prismaFirma !== firma) {
  void globalDb.prisma.$disconnect().catch(() => {});
  globalDb.prisma = undefined;
}

export const prisma =
  globalDb.prisma ??
  new PrismaClient({
    adapter: new PrismaPg({
      connectionString: url,
      connectionTimeoutMillis: 8000,
      max: maxConexiones,
      // Abrir una conexión TLS con Neon cuesta cientos de ms: se conservan 5 min
      // en lugar de los 10 s por defecto de node-postgres.
      idleTimeoutMillis: 5 * 60_000,
    }),
  });
if (process.env.NODE_ENV !== "production") {
  globalDb.prisma = prisma;
  globalDb.prismaFirma = firma;
}
