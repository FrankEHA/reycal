// RF-10: la búsqueda responde en 2 s o menos con 5 000 pedidos (PGlite es más lento que PostgreSQL real).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { crearBdPrueba, sembrarBase } from "./bd-prueba";
import { buscarPedidos } from "../../src/features/pedidos/servicio";

let bd: Awaited<ReturnType<typeof crearBdPrueba>>;
let base: Awaited<ReturnType<typeof sembrarBase>>;

before(async () => {
  bd = await crearBdPrueba();
  base = await sembrarBase(bd.prisma);
  // 200 clientes y 5 000 pedidos con un item cada uno, generados en SQL.
  await bd.prisma.$executeRawUnsafe(`
    INSERT INTO "Cliente" (tipo, nombre, "actualizadoEn")
    SELECT 'INDIVIDUAL', 'Cliente ' || g, NOW() FROM generate_series(1, 200) g`);
  await bd.prisma.$executeRawUnsafe(`
    INSERT INTO "Pedido" (numero, "clienteId", "fechaEntrega", estado, subtotal, total, "creadoPorId", "actualizadoEn")
    SELECT lpad(g::text, 4, '0'),
           (SELECT id FROM "Cliente" ORDER BY id LIMIT 1 OFFSET (g % 200)),
           CURRENT_DATE + ((g % 120) - 30),
           (ARRAY['REGISTRADO','EN_CONFECCION','CONTROL_CALIDAD','EN_ALMACEN','ENTREGADO'])[1 + g % 5]::"EstadoPedido",
           100, 100, '${base.usuarios.ADMIN.id}', NOW()
    FROM generate_series(1, 5000) g`);
  await bd.prisma.$executeRawUnsafe(`
    INSERT INTO "PedidoItem" ("pedidoId", "prendaId", cantidad, "precioUnitario")
    SELECT id, ${base.buzo.id}, 10, 10 FROM "Pedido"`);
  await bd.prisma.$executeRawUnsafe(`ANALYZE`);
});
after(async () => {
  await bd?.cerrar();
});

test("búsquedas típicas sobre 5 000 pedidos en menos de 2 s", async () => {
  const casos = [
    { cliente: "cliente 1" },
    { numero: "0450" },
    { estado: "EN_CONFECCION", pagina: 3 },
    { porVencer: true },
    { desde: "2026-01-01", hasta: "2027-12-31", pagina: 10 },
    {},
  ];
  for (const filtros of casos) {
    const inicio = performance.now();
    const r = await buscarPedidos(bd.prisma, base.usuarios.ATENCION, filtros);
    const ms = performance.now() - inicio;
    assert.ok(ms < 2000, `${JSON.stringify(filtros)} tardó ${ms.toFixed(0)} ms`);
    assert.ok(r.filas.length <= 20);
  }
  const total = await buscarPedidos(bd.prisma, base.usuarios.ADMIN, {});
  assert.equal(total.total, 5000);
  assert.equal(total.paginas, 250);
});
