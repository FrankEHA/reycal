// Integración contra PostgreSQL en memoria con las migraciones reales.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { crearBdPrueba, sembrarBase } from "./bd-prueba";
import { ErrorServicio } from "../../src/lib/servicio";
import { hoyLima, sumarDias } from "../../src/lib/fechas";
import { generarNumero } from "../../src/lib/pedidos/numeracion";
import {
  cambiarEstado,
  crearPedido,
  buscarPedidos,
  obtenerPedido,
} from "../../src/features/pedidos/servicio";
import {
  convertirCotizacion,
  crearCotizacion,
} from "../../src/features/cotizaciones/servicio";
import { crearCliente } from "../../src/features/clientes/servicio";
import { editarUsuario } from "../../src/features/usuarios/servicio";

let bd: Awaited<ReturnType<typeof crearBdPrueba>>;
let base: Awaited<ReturnType<typeof sembrarBase>>;
const hoy = hoyLima();

/** Espera un ErrorServicio con el código HTTP indicado. */
async function rechaza(promesa: Promise<unknown>, status: number) {
  await assert.rejects(promesa, (e: unknown) => {
    assert.ok(e instanceof ErrorServicio, `se esperaba ErrorServicio, llegó ${String(e)}`);
    assert.equal(e.status, status, e.message);
    return true;
  });
}

const tallas35 = [
  ...Array.from({ length: 8 }, (_, i) => ({ nombre: `Persona S${i}`, talla: "S" })),
  ...Array.from({ length: 14 }, (_, i) => ({ nombre: `Persona M${i}`, talla: "m" })),
  ...Array.from({ length: 9 }, (_, i) => ({ nombre: `Persona L${i}`, talla: "L" })),
  ...Array.from({ length: 4 }, (_, i) => ({ nombre: `Persona XL${i}`, talla: "XL" })),
];

before(async () => {
  bd = await crearBdPrueba();
  base = await sembrarBase(bd.prisma);
});
after(async () => {
  await bd?.cerrar();
});

describe("pedidos", () => {
  test("guardar un pedido crea pedido, items, tallas y la primera fila del historial", async () => {
    const { usuarios, cliente, buzo } = base;
    const creado = await crearPedido(bd.prisma, usuarios.ATENCION, {
      clienteId: cliente.id,
      fechaEntrega: sumarDias(hoy, 10),
      observaciones: "Logo bordado al pecho",
      items: [
        {
          prendaId: buzo.id,
          materialId: null,
          personalizacion: "Bordado",
          cantidad: 1, // la lista de tallas reemplaza la cantidad
          precioUnitario: "85.00",
          aLaMedida: false,
          tallas: tallas35,
        },
      ],
    });
    assert.equal(creado.numero, "0001");

    const p = await bd.prisma.pedido.findUniqueOrThrow({
      where: { id: creado.id },
      include: { items: { include: { tallas: true } }, historial: true },
    });
    assert.equal(p.estado, "REGISTRADO");
    assert.equal(p.items.length, 1);
    assert.equal(p.items[0].cantidad, 35);
    assert.equal(p.items[0].tallas.length, 35);
    assert.equal(p.items[0].tallas.filter((t) => t.talla === "M").length, 14);
    assert.equal(p.total.toString(), "2975"); // 35 × 85.00
    assert.equal(p.historial.length, 1);
    assert.equal(p.historial[0].estadoAnterior, null);
    assert.equal(p.historial[0].estadoNuevo, "REGISTRADO");
    assert.equal(p.historial[0].usuarioId, usuarios.ATENCION.id);
  });

  test("el correlativo sigue en orden y no se repite con guardados simultáneos", async () => {
    const { usuarios, cliente, buzo } = base;
    const datos = {
      clienteId: cliente.id,
      fechaEntrega: sumarDias(hoy, 5),
      items: [{ prendaId: buzo.id, cantidad: 2, precioUnitario: "80", aLaMedida: false, tallas: [] }],
    };
    const resultados = await Promise.all(
      Array.from({ length: 5 }, () => crearPedido(bd.prisma, usuarios.ADMIN, datos)),
    );
    const numeros = resultados.map((r) => r.numero).sort();
    assert.deepEqual(numeros, ["0002", "0003", "0004", "0005", "0006"]);
  });

  test("un usuario TALLER no puede crear pedidos (403)", async () => {
    const { usuarios, cliente, buzo } = base;
    await rechaza(
      crearPedido(bd.prisma, usuarios.TALLER, {
        clienteId: cliente.id,
        fechaEntrega: sumarDias(hoy, 5),
        items: [{ prendaId: buzo.id, cantidad: 1, precioUnitario: "80", aLaMedida: false }],
      }),
      403,
    );
  });

  test("no guarda con fecha pasada ni sin prendas (400)", async () => {
    const { usuarios, cliente, buzo } = base;
    await rechaza(
      crearPedido(bd.prisma, usuarios.ATENCION, {
        clienteId: cliente.id,
        fechaEntrega: sumarDias(hoy, -1),
        items: [{ prendaId: buzo.id, cantidad: 1, precioUnitario: "80" }],
      }),
      400,
    );
    await rechaza(
      crearPedido(bd.prisma, usuarios.ATENCION, { clienteId: cliente.id, fechaEntrega: hoy, items: [] }),
      400,
    );
  });

  test("el taller ve pedidos y detalle sin precios", async () => {
    const { usuarios } = base;
    const lista = await buscarPedidos(bd.prisma, usuarios.TALLER, { cliente: "huancayo juniors" });
    assert.ok(lista.total >= 1);
    assert.equal(lista.verPrecios, false);
    assert.ok(lista.filas.every((f) => f.totalCentimos === null));
    const detalle = await obtenerPedido(bd.prisma, usuarios.TALLER, lista.filas[0].id);
    assert.equal(detalle?.precios, null);
    assert.ok(detalle?.items.every((i) => i.precioUnitarioCentimos === null));
  });
});

describe("estados", () => {
  test("un cambio no permitido (REGISTRADO → EN_ALMACEN) se rechaza", async () => {
    const p = await bd.prisma.pedido.findFirstOrThrow({ where: { numero: "0001" } });
    await rechaza(cambiarEstado(bd.prisma, base.usuarios.TALLER, p.id, "EN_ALMACEN"), 409);
    const sigue = await bd.prisma.pedido.findUniqueOrThrow({ where: { id: p.id } });
    assert.equal(sigue.estado, "REGISTRADO");
  });

  test("uno permitido guarda el historial con usuario", async () => {
    const p = await bd.prisma.pedido.findFirstOrThrow({ where: { numero: "0001" } });
    await cambiarEstado(bd.prisma, base.usuarios.TALLER, p.id, "EN_CONFECCION");
    await cambiarEstado(bd.prisma, base.usuarios.TALLER, p.id, "CONTROL_CALIDAD");
    await cambiarEstado(bd.prisma, base.usuarios.ADMIN, p.id, "EN_CONFECCION"); // no pasó calidad
    const historial = await bd.prisma.historialEstado.findMany({
      where: { pedidoId: p.id },
      orderBy: { id: "asc" },
    });
    assert.deepEqual(
      historial.map((h) => `${h.estadoAnterior ?? "-"}>${h.estadoNuevo}`),
      ["->REGISTRADO", "REGISTRADO>EN_CONFECCION", "EN_CONFECCION>CONTROL_CALIDAD", "CONTROL_CALIDAD>EN_CONFECCION"],
    );
    assert.equal(historial[1].usuarioId, base.usuarios.TALLER.id);
  });

  test("ATENCION no puede cambiar estados y EN_ALMACEN → ENTREGADO solo con el registro de entrega", async () => {
    const p = await bd.prisma.pedido.findFirstOrThrow({ where: { numero: "0002" } });
    await rechaza(cambiarEstado(bd.prisma, base.usuarios.ATENCION, p.id, "EN_CONFECCION"), 403);
    await bd.prisma.pedido.update({ where: { id: p.id }, data: { estado: "EN_ALMACEN" } });
    await assert.rejects(
      cambiarEstado(bd.prisma, base.usuarios.ADMIN, p.id, "ENTREGADO"),
      /Registrar entrega/,
    );
  });
});

describe("cotizaciones", () => {
  test("60 polos a S/ 22,00: subtotal 1320, 10 %, descuento 132, total 1188", async () => {
    const { usuarios, cliente, prenda, material } = base;
    const c = await crearCotizacion(bd.prisma, usuarios.ATENCION, {
      clienteId: cliente.id,
      items: [{ prendaId: prenda.id, materialId: material.id, cantidad: 60, precioUnitario: "22.00" }],
    });
    const guardada = await bd.prisma.cotizacion.findUniqueOrThrow({ where: { id: c.id } });
    assert.equal(guardada.subtotal.toFixed(2), "1320.00");
    assert.equal(guardada.porcentajeDescuento, 10);
    assert.equal(guardada.descuento.toFixed(2), "132.00");
    assert.equal(guardada.total.toFixed(2), "1188.00");
    assert.equal(guardada.estado, "PENDIENTE");
    assert.equal(guardada.vigenteHasta.toISOString().slice(0, 10), sumarDias(hoy, 7));
  });

  test("convertir una vigente crea el pedido con los mismos precios y la deja CONVERTIDA", async () => {
    const { usuarios } = base;
    const c = await bd.prisma.cotizacion.findFirstOrThrow({ where: { estado: "PENDIENTE" } });
    const pedido = await convertirCotizacion(bd.prisma, usuarios.ATENCION, c.id, sumarDias(hoy, 15));
    const p = await bd.prisma.pedido.findUniqueOrThrow({
      where: { id: pedido.id },
      include: { items: true, historial: true },
    });
    assert.equal(p.cotizacionId, c.id);
    assert.equal(p.estado, "REGISTRADO");
    assert.equal(p.items[0].cantidad, 60);
    assert.equal(p.items[0].precioUnitario.toFixed(2), "22.00");
    assert.equal(p.total.toFixed(2), "1188.00");
    assert.equal(p.historial.length, 1);
    const despues = await bd.prisma.cotizacion.findUniqueOrThrow({ where: { id: c.id } });
    assert.equal(despues.estado, "CONVERTIDA");
    // Convertir dos veces no crea otro pedido.
    await rechaza(convertirCotizacion(bd.prisma, usuarios.ATENCION, c.id, sumarDias(hoy, 15)), 409);
  });

  test("una vencida devuelve error y no crea pedido", async () => {
    const { usuarios, cliente, prenda } = base;
    const c = await crearCotizacion(
      bd.prisma,
      usuarios.ADMIN,
      { clienteId: cliente.id, items: [{ prendaId: prenda.id, cantidad: 5, precioUnitario: "22" }] },
      sumarDias(hoy, -10), // emitida hace 10 días: venció hace 3
    );
    const antes = await bd.prisma.pedido.count();
    await assert.rejects(
      convertirCotizacion(bd.prisma, usuarios.ADMIN, c.id, sumarDias(hoy, 5)),
      /vencida/,
    );
    assert.equal(await bd.prisma.pedido.count(), antes);
  });

  test("TALLER no puede cotizar (403)", async () => {
    const { usuarios, cliente, prenda } = base;
    await rechaza(
      crearCotizacion(bd.prisma, usuarios.TALLER, {
        clienteId: cliente.id,
        items: [{ prendaId: prenda.id, cantidad: 1, precioUnitario: "22" }],
      }),
      403,
    );
  });
});

describe("clientes y usuarios", () => {
  test("no permite duplicar el DNI o RUC", async () => {
    await rechaza(
      crearCliente(bd.prisma, base.usuarios.ATENCION, {
        tipo: "INSTITUCIONAL",
        nombre: "Otro club",
        documento: "20601234567",
      }),
      409,
    );
  });

  test("no se puede desactivar al último administrador", async () => {
    const { ADMIN } = base.usuarios;
    await rechaza(
      editarUsuario(bd.prisma, ADMIN, ADMIN.id, { nombre: "Admin", rol: "ADMIN", activo: false }),
      409,
    );
    await rechaza(
      editarUsuario(bd.prisma, ADMIN, ADMIN.id, { nombre: "Admin", rol: "ATENCION", activo: true }),
      409,
    );
  });

  test("generarNumero coincide con la secuencia guardada", () => {
    assert.equal(generarNumero("0006"), "0007");
  });
});
