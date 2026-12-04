// Integración de los sprints 3 y 4 contra PostgreSQL en memoria (migraciones reales).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import * as XLSX from "xlsx";
import { crearBdPrueba, sembrarBase } from "./bd-prueba";
import { ErrorServicio } from "../../src/lib/servicio";
import { hoyLima, sumarDias } from "../../src/lib/fechas";
import { crearPedido, cambiarEstado, buscarPedidos } from "../../src/features/pedidos/servicio";
import { anularPago, obtenerPagosPedido, registrarPago, listarPagos } from "../../src/features/pagos/servicio";
import { listarAlmacen, registrarAviso, registrarEntrega } from "../../src/features/almacen/servicio";
import { obtenerReporte } from "../../src/features/reportes/servicio";
import { reporteAExcel } from "../../src/lib/excel/exportar-excel";
import { convertirCotizacion, crearCotizacion } from "../../src/features/cotizaciones/servicio";

let bd: Awaited<ReturnType<typeof crearBdPrueba>>;
let base: Awaited<ReturnType<typeof sembrarBase>>;
const hoy = hoyLima();

async function rechaza(promesa: Promise<unknown>, status: number, texto?: RegExp) {
  await assert.rejects(promesa, (e: unknown) => {
    assert.ok(e instanceof ErrorServicio, `se esperaba ErrorServicio, llegó ${String(e)}`);
    assert.equal(e.status, status, e.message);
    if (texto) assert.match(e.message, texto);
    return true;
  });
}

/** Pedido de S/ 1 000,00 (10 × S/ 100,00). */
async function pedidoDeMil() {
  return crearPedido(bd.prisma, base.usuarios.ATENCION, {
    clienteId: base.cliente.id,
    fechaEntrega: sumarDias(hoy, 7),
    items: [{ prendaId: base.buzo.id, cantidad: 10, precioUnitario: "100.00", aLaMedida: false }],
  });
}

before(async () => {
  bd = await crearBdPrueba();
  base = await sembrarBase(bd.prisma);
  await bd.prisma.cliente.update({ where: { id: base.cliente.id }, data: { telefono: "987 654 321" } });
});
after(async () => {
  await bd?.cerrar();
});

describe("pagos (RF-06)", () => {
  test("adelanto de S/ 500 en un pedido de S/ 1 000 → saldo S/ 500 y 50 %; anular lo restablece", async () => {
    const p = await pedidoDeMil();
    const pago = await registrarPago(bd.prisma, base.usuarios.ATENCION, p.id, { monto: "500.00", medio: "YAPE" });
    let r = await obtenerPagosPedido(bd.prisma, base.usuarios.ATENCION, p.id);
    assert.equal(r!.pagado, 50000);
    assert.equal(r!.saldo, 50000);
    assert.equal(r!.porcentaje, 50);
    assert.equal(r!.pagos[0].concepto, "ADELANTO");

    await rechaza(anularPago(bd.prisma, base.usuarios.ATENCION, pago.id, "Error de digitación"), 403);
    await anularPago(bd.prisma, base.usuarios.ADMIN, pago.id, "Error de digitación");
    r = await obtenerPagosPedido(bd.prisma, base.usuarios.ADMIN, p.id);
    assert.equal(r!.saldo, 100000);
    assert.equal(r!.pagos[0].anulado, true);
    assert.equal(await bd.prisma.pago.count({ where: { pedidoId: p.id } }), 1, "el pago no se borra");
  });

  test("rechaza S/ 0, negativos y montos mayores al saldo", async () => {
    const p = await pedidoDeMil();
    await rechaza(registrarPago(bd.prisma, base.usuarios.ATENCION, p.id, { monto: "0", medio: "EFECTIVO" }), 400);
    await rechaza(registrarPago(bd.prisma, base.usuarios.ATENCION, p.id, { monto: "-5", medio: "EFECTIVO" }), 400);
    await rechaza(registrarPago(bd.prisma, base.usuarios.ATENCION, p.id, { monto: "1000.01", medio: "EFECTIVO" }), 400, /saldo/);
  });

  test("adelanto menor al 40 %: requiere autorización de un ADMIN y se guarda quién autorizó", async () => {
    const p = await pedidoDeMil();
    await assert.rejects(
      registrarPago(bd.prisma, base.usuarios.ATENCION, p.id, { monto: "300", medio: "EFECTIVO" }),
      (e: unknown) => e instanceof ErrorServicio && e.codigo === "REQUIERE_AUTORIZACION",
    );
    await rechaza(
      registrarPago(bd.prisma, base.usuarios.ATENCION, p.id, {
        monto: "300",
        medio: "EFECTIVO",
        autorizacion: { email: "admin@prueba.test", password: "incorrecta" },
      }),
      403,
    );
    // ATENCION no puede autorizarse con "confirmar"; un ADMIN con sus credenciales sí.
    await assert.rejects(
      registrarPago(bd.prisma, base.usuarios.ATENCION, p.id, { monto: "300", medio: "EFECTIVO", autorizacion: { confirmar: true } }),
      (e: unknown) => e instanceof ErrorServicio && e.codigo === "REQUIERE_AUTORIZACION",
    );
    await registrarPago(bd.prisma, base.usuarios.ATENCION, p.id, {
      monto: "300",
      medio: "EFECTIVO",
      autorizacion: { email: "admin@prueba.test", password: "contraseña-de-prueba" },
    });
    const pago = await bd.prisma.pago.findFirstOrThrow({ where: { pedidoId: p.id } });
    assert.equal(pago.autorizadoPorId, base.usuarios.ADMIN.id);
    // Los pagos siguientes no piden autorización.
    await registrarPago(bd.prisma, base.usuarios.ATENCION, p.id, { monto: "100", medio: "PLIN" });
  });

  test("un ADMIN autoriza con confirmación; también se puede adelantar al crear el pedido", async () => {
    const p = await pedidoDeMil();
    await registrarPago(bd.prisma, base.usuarios.ADMIN, p.id, { monto: "200", medio: "EFECTIVO", autorizacion: { confirmar: true } });
    const conAdelanto = await crearPedido(bd.prisma, base.usuarios.ATENCION, {
      clienteId: base.cliente.id,
      fechaEntrega: sumarDias(hoy, 7),
      items: [{ prendaId: base.buzo.id, cantidad: 10, precioUnitario: "100", aLaMedida: false }],
      adelanto: { monto: "450", medio: "TRANSFERENCIA" },
    });
    const r = await obtenerPagosPedido(bd.prisma, base.usuarios.ATENCION, conAdelanto.id);
    assert.equal(r!.pagado, 45000);
  });

  test("RNF-06: TALLER recibe 403 al consultar pagos, almacén o reportes", async () => {
    const p = await pedidoDeMil();
    await rechaza(obtenerPagosPedido(bd.prisma, base.usuarios.TALLER, p.id), 403);
    await rechaza(registrarPago(bd.prisma, base.usuarios.TALLER, p.id, { monto: "500", medio: "YAPE" }), 403);
    await rechaza(listarPagos(bd.prisma, base.usuarios.TALLER, {}), 403);
    await rechaza(listarAlmacen(bd.prisma, base.usuarios.TALLER, {}), 403);
    await rechaza(obtenerReporte(bd.prisma, base.usuarios.TALLER, {}), 403);
    await rechaza(obtenerReporte(bd.prisma, base.usuarios.ATENCION, {}), 403);
    const lista = await buscarPedidos(bd.prisma, base.usuarios.TALLER, {});
    assert.ok(lista.filas.every((f) => f.saldoCentimos === null && f.estadoPago === null));
  });
});

describe("almacén y entrega (RF-07, RF-08)", () => {
  test("flujo del sprint 3: adelanto, almacén, aviso, pago del saldo y entrega", async () => {
    const { ATENCION, TALLER } = base.usuarios;
    const p = await pedidoDeMil();
    await registrarPago(bd.prisma, ATENCION, p.id, { monto: "500", medio: "EFECTIVO" });
    for (const e of ["EN_CONFECCION", "CONTROL_CALIDAD", "EN_ALMACEN"]) await cambiarEstado(bd.prisma, TALLER, p.id, e);

    let almacen = await listarAlmacen(bd.prisma, ATENCION, {});
    let fila = almacen.filas.find((f) => f.id === p.id)!;
    assert.equal(fila.saldoCentimos, 50000);
    assert.equal(fila.diasEnAlmacen, 0);
    assert.equal(fila.puedeEntregar, false);
    assert.ok(fila.enlaceAviso?.startsWith("https://wa.me/51987654321?text="));
    assert.match(decodeURIComponent(fila.enlaceAviso!), /Saldo pendiente: S\/ 500\.00/);

    await registrarAviso(bd.prisma, ATENCION, p.id);
    // Con saldo, la entrega se rechaza.
    await rechaza(registrarEntrega(bd.prisma, ATENCION, p.id, { recibidoPor: "Juan Pérez" }), 409, /Requiere pago del saldo/);
    await rechaza(registrarEntrega(bd.prisma, TALLER, p.id, { recibidoPor: "Juan Pérez" }), 403);

    await registrarPago(bd.prisma, ATENCION, p.id, { monto: "500", medio: "YAPE" });
    almacen = await listarAlmacen(bd.prisma, ATENCION, { pago: "pagado" });
    fila = almacen.filas.find((f) => f.id === p.id)!;
    assert.ok(fila.avisadoEl);
    assert.equal(fila.puedeEntregar, true);
    assert.match(decodeURIComponent(fila.enlaceAviso!), /Su pedido está cancelado/);

    await registrarEntrega(bd.prisma, ATENCION, p.id, { recibidoPor: "Juan Pérez", dniRecibe: "12345678" });
    const pedido = await bd.prisma.pedido.findUniqueOrThrow({ where: { id: p.id }, include: { historial: { orderBy: { id: "desc" }, take: 1 }, entrega: true } });
    assert.equal(pedido.estado, "ENTREGADO");
    assert.equal(pedido.historial[0].estadoNuevo, "ENTREGADO");
    assert.equal(pedido.historial[0].usuarioId, ATENCION.id);
    assert.equal(pedido.entrega?.recibidoPor, "Juan Pérez");
    almacen = await listarAlmacen(bd.prisma, ATENCION, {});
    assert.ok(!almacen.filas.some((f) => f.id === p.id), "sale de la lista de almacén");
  });

  test("con permitirEntregaConSaldo = true sí se puede entregar con saldo", async () => {
    const p = await pedidoDeMil();
    await bd.prisma.pedido.update({ where: { id: p.id }, data: { estado: "EN_ALMACEN" } });
    await bd.prisma.configuracion.update({ where: { id: 1 }, data: { permitirEntregaConSaldo: true } });
    await registrarEntrega(bd.prisma, base.usuarios.ADMIN, p.id, { recibidoPor: "Ana Quispe" });
    await bd.prisma.configuracion.update({ where: { id: 1 }, data: { permitirEntregaConSaldo: false } });
    assert.equal((await bd.prisma.pedido.findUniqueOrThrow({ where: { id: p.id } })).estado, "ENTREGADO");
  });

  test("convertir una cotización con adelanto registra el pago", async () => {
    const c = await crearCotizacion(bd.prisma, base.usuarios.ATENCION, {
      clienteId: base.cliente.id,
      items: [{ prendaId: base.prenda.id, cantidad: 60, precioUnitario: "22.00" }],
    });
    const p = await convertirCotizacion(bd.prisma, base.usuarios.ATENCION, c.id, sumarDias(hoy, 10), hoy, {
      monto: "600",
      medio: "YAPE",
    });
    const r = await obtenerPagosPedido(bd.prisma, base.usuarios.ATENCION, p.id);
    assert.equal(r!.total, 118800);
    assert.equal(r!.pagado, 60000);
  });
});

describe("reportes (RF-09)", () => {
  test("el reporte de saldos coincide con los pagos y el Excel tiene los mismos totales", async () => {
    const r = await obtenerReporte(bd.prisma, base.usuarios.ADMIN, {});
    // Saldo total esperado, calculado directamente desde pedidos y pagos.
    const pedidos = await bd.prisma.pedido.findMany({ include: { pagos: { where: { anulado: false } } } });
    const esperado = pedidos
      .map((p) => Math.round(Number(p.total) * 100) - p.pagos.reduce((s, g) => s + Math.round(Number(g.monto) * 100), 0))
      .filter((s) => s > 0)
      .reduce((a, b) => a + b, 0);
    assert.equal(r.indicadores.saldosPendientesCentimos, esperado);
    assert.equal(r.saldos.reduce((s, f) => s + f.saldoCentimos, 0), esperado);
    const ingresosEsperados = (
      await bd.prisma.pago.findMany({ where: { anulado: false } })
    ).reduce((s, g) => s + Math.round(Number(g.monto) * 100), 0);
    assert.equal(r.indicadores.ingresosCentimos, ingresosEsperados);
    assert.equal(r.ingresosPorSemana.reduce((s, x) => s + x.centimos, 0), ingresosEsperados);
    assert.ok(r.indicadores.entregados >= 2);

    const libro = XLSX.read(reporteAExcel(r), { type: "array" });
    const resumen = XLSX.utils.sheet_to_json<unknown[]>(libro.Sheets["Resumen"], { header: 1 });
    const valor = (nombre: string) => resumen.find((f) => f[0] === nombre)?.[1];
    assert.equal(valor("Ingresos cobrados (S/)"), ingresosEsperados / 100);
    assert.equal(valor("Saldos pendientes al día (S/)"), esperado / 100);
    const saldos = XLSX.utils.sheet_to_json<Record<string, number>>(libro.Sheets["Clientes con saldo"]);
    assert.equal(Math.round(saldos.reduce((s, f) => s + f["Saldo (S/)"], 0) * 100), esperado);
  });
});
