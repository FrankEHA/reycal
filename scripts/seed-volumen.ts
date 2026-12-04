// Datos de volumen para medir rendimiento: 300 clientes y 5 000 pedidos con items,
// tallas, historial de estados, pagos y entregas. Todo queda marcado para borrarlo.
//   npm run seed:volumen            → carga (si ya existen, no duplica)
//   npm run seed:volumen -- --borrar → elimina solo estos datos de prueba
// Se genera dentro de PostgreSQL (generate_series) para no hacer miles de viajes de red.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/lib/generated/prisma/client";

const MARCA = "[seed-volumen]";
const PREFIJO_CLIENTE = "[Prueba] ";
const PEDIDOS = 5000;
const CLIENTES = 300;

if (process.env.NODE_ENV === "production") {
  console.error("El seed de volumen no se ejecuta en producción.");
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }),
});

async function borrar() {
  const p = await prisma.$executeRawUnsafe(`DELETE FROM "Pedido" WHERE "observaciones" = $1`, MARCA);
  const c = await prisma.$executeRawUnsafe(
    `DELETE FROM "Cliente" c WHERE c."nombre" LIKE $1 AND NOT EXISTS (SELECT 1 FROM "Pedido" p WHERE p."clienteId" = c.id) AND NOT EXISTS (SELECT 1 FROM "Cotizacion" q WHERE q."clienteId" = c.id)`,
    `${PREFIJO_CLIENTE}%`,
  );
  console.log(`Eliminados ${p} pedidos y ${c} clientes de prueba (con sus items, tallas, pagos e historial).`);
}

async function cargar() {
  const existentes = await prisma.pedido.count({ where: { observaciones: MARCA } });
  if (existentes) {
    console.log(`Ya hay ${existentes} pedidos de volumen. Usa --borrar antes de volver a cargarlos.`);
    return;
  }
  const admin = await prisma.usuarioPersonal.findFirst({ where: { rol: "ADMIN" }, select: { id: true } });
  const prendas = await prisma.prenda.count();
  if (!admin || !prendas) throw new Error("Ejecuta primero `npm run db:seed` (faltan usuarios o prendas).");

  const inicio = performance.now();
  await prisma.$transaction(
    async (tx) => {
      // Numeración: continúa después del último pedido existente.
      const [{ base }] = await tx.$queryRawUnsafe<{ base: number }[]>(
        `SELECT COALESCE(MAX("numero"::int), 0)::int AS base FROM "Pedido" WHERE "numero" ~ '^[0-9]+$'`,
      );

      await tx.$executeRawUnsafe(`
        INSERT INTO "Cliente" (tipo, nombre, telefono, "actualizadoEn")
        SELECT (CASE WHEN g % 3 = 0 THEN 'INSTITUCIONAL' ELSE 'INDIVIDUAL' END)::"TipoCliente",
               '${PREFIJO_CLIENTE}' || (CASE WHEN g % 3 = 0 THEN 'Colegio ' ELSE 'Cliente ' END) || g,
               '9' || lpad((10000000 + g * 7919 % 89999999)::text, 8, '0'),
               NOW()
        FROM generate_series(1, ${CLIENTES}) g`);

      // Estados: 40 % entregados, 10 % en almacén, 20 % en confección, 10 % control, 20 % registrados.
      await tx.$executeRawUnsafe(`
        WITH cli AS (SELECT id, row_number() OVER (ORDER BY id) - 1 AS n FROM "Cliente" WHERE nombre LIKE '${PREFIJO_CLIENTE}%'),
             pre AS (SELECT id, "precioDesde", row_number() OVER (ORDER BY id) - 1 AS n FROM "Prenda"),
             datos AS (
               SELECT g,
                      (ARRAY['ENTREGADO','ENTREGADO','ENTREGADO','ENTREGADO','EN_ALMACEN','EN_CONFECCION','EN_CONFECCION','CONTROL_CALIDAD','REGISTRADO','REGISTRADO'])[1 + g % 10] AS estado,
                      5 + g % 40 AS cantidad,
                      (SELECT "precioDesde" FROM pre WHERE n = g % (SELECT count(*) FROM pre)) AS precio
               FROM generate_series(1, ${PEDIDOS}) g)
        INSERT INTO "Pedido" (numero, "clienteId", "fechaEntrega", estado, observaciones, subtotal, total, "creadoPorId", "creadoEn", "actualizadoEn")
        SELECT lpad((${base} + g)::text, 4, '0'),
               (SELECT id FROM cli WHERE n = g % ${CLIENTES}),
               CASE WHEN estado IN ('ENTREGADO') THEN CURRENT_DATE - (g % 180) - 1
                    WHEN estado = 'EN_ALMACEN' THEN CURRENT_DATE + (g % 7) - 3
                    ELSE CURRENT_DATE + (g % 45) - 2 END,
               estado::"EstadoPedido", '${MARCA}', cantidad * precio, cantidad * precio,
               '${admin.id}', NOW() - ((g % 200) || ' days')::interval, NOW()
        FROM datos`);

      await tx.$executeRawUnsafe(`
        WITH pre AS (SELECT id, "precioDesde", row_number() OVER (ORDER BY id) - 1 AS n FROM "Prenda")
        INSERT INTO "PedidoItem" ("pedidoId", "prendaId", personalizacion, cantidad, "precioUnitario")
        SELECT p.id, pre.id, 'Logo bordado', 5 + (p.numero::int - ${base}) % 40, pre."precioDesde"
        FROM "Pedido" p JOIN pre ON pre.n = (p.numero::int - ${base}) % (SELECT count(*) FROM pre)
        WHERE p.observaciones = '${MARCA}'`);

      await tx.$executeRawUnsafe(`
        INSERT INTO "TallaPersona" ("itemId", orden, nombre, talla)
        SELECT i.id, s - 1, 'Persona ' || s, (ARRAY['S','M','M','L','L','XL','XS','XXL','10','12'])[1 + (i.id + s) % 10]
        FROM "PedidoItem" i JOIN "Pedido" p ON p.id = i."pedidoId" AND p.observaciones = '${MARCA}',
             generate_series(1, i.cantidad) s`);

      // Historial: una fila por cada etapa alcanzada.
      await tx.$executeRawUnsafe(`
        WITH etapas AS (SELECT * FROM unnest(ARRAY['REGISTRADO','EN_CONFECCION','CONTROL_CALIDAD','EN_ALMACEN','ENTREGADO']) WITH ORDINALITY AS e(estado, n))
        INSERT INTO "HistorialEstado" ("pedidoId", "estadoAnterior", "estadoNuevo", "usuarioId", "creadoEn")
        SELECT p.id,
               (SELECT estado FROM etapas WHERE n = e.n - 1)::"EstadoPedido",
               e.estado::"EstadoPedido", '${admin.id}',
               LEAST(p."creadoEn" + ((e.n - 1) * 3 || ' days')::interval, NOW())
        FROM "Pedido" p JOIN etapas e ON e.n <= (SELECT n FROM etapas WHERE estado = p.estado::text)
        WHERE p.observaciones = '${MARCA}'`);

      // Pagos: adelanto del 50 % en 2 de cada 3; cancelación en entregados y en la mitad de almacén
      // (por decenas de id: los de almacén comparten paridad por cómo se reparten los estados).
      await tx.$executeRawUnsafe(`
        INSERT INTO "Pago" ("pedidoId", monto, concepto, medio, fecha, "registradoPorId")
        SELECT id, round(total / 2, 2), 'ADELANTO', (ARRAY['EFECTIVO','YAPE','PLIN','TRANSFERENCIA'])[1 + id % 4]::"MedioPago",
               "creadoEn"::date, '${admin.id}'
        FROM "Pedido" WHERE observaciones = '${MARCA}' AND (estado IN ('ENTREGADO','EN_ALMACEN') OR id % 3 <> 0)`);
      await tx.$executeRawUnsafe(`
        INSERT INTO "Pago" ("pedidoId", monto, concepto, medio, fecha, "registradoPorId")
        SELECT id, total - round(total / 2, 2), 'CANCELACION', (ARRAY['EFECTIVO','YAPE','PLIN','TRANSFERENCIA'])[1 + (id + 1) % 4]::"MedioPago",
               LEAST("fechaEntrega", CURRENT_DATE), '${admin.id}'
        FROM "Pedido" WHERE observaciones = '${MARCA}' AND (estado = 'ENTREGADO' OR (estado = 'EN_ALMACEN' AND (id / 10) % 2 = 0))`);

      // Entregas: 85 % a tiempo.
      await tx.$executeRawUnsafe(`
        INSERT INTO "Entrega" ("pedidoId", "recibidoPor", "usuarioId", "creadoEn")
        SELECT id, 'Responsable de prueba', '${admin.id}',
               ("fechaEntrega" + (CASE WHEN id % 7 = 0 THEN 2 ELSE 0 END))::timestamp + interval '15 hours'
        FROM "Pedido" WHERE observaciones = '${MARCA}' AND estado = 'ENTREGADO'`);
    },
    { timeout: 600_000, maxWait: 30_000 },
  );
  await prisma.$executeRawUnsafe(`ANALYZE`);
  const [p, t, g] = await Promise.all([
    prisma.pedido.count({ where: { observaciones: MARCA } }),
    prisma.tallaPersona.count(),
    prisma.pago.count(),
  ]);
  console.log(
    `Cargados ${p} pedidos de prueba (${t} tallas, ${g} pagos en total) en ${((performance.now() - inicio) / 1000).toFixed(1)} s.`,
  );
}

(process.argv.includes("--borrar") ? borrar() : cargar())
  .catch((e) => {
    console.error("No se pudo ejecutar el seed de volumen:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
