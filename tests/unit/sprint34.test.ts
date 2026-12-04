// Pruebas unitarias de los sprints 3 y 4: saldo, pagos, WhatsApp, entrega y reportes.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { calcularSaldo, estadoPago, requiereAutorizacion, validarPago } from "../../src/lib/pagos/saldo";
import {
  enlaceWhatsapp,
  generarMensajeAviso,
  normalizarTelefono,
  PLANTILLA_AVISO_POR_DEFECTO,
  puedeEntregarse,
} from "../../src/lib/whatsapp";
import { calcularIngresos, porcentajeATiempo } from "../../src/lib/reportes/calculos";
import { puede } from "../../src/config/permissions";

describe("calcularSaldo", () => {
  test("calcularSaldo(1000, [500]) → pagado 500, saldo 500, 50 %", () => {
    assert.deepEqual(calcularSaldo(1000, [500]), { pagado: 500, saldo: 500, porcentaje: 50 });
  });
  test("pedido de S/ 1 000,00 con adelanto de S/ 500,00 (en céntimos)", () => {
    assert.deepEqual(calcularSaldo(100000, [50000]), { pagado: 50000, saldo: 50000, porcentaje: 50 });
  });
  test("sin pagos, pagado completo y redondeo hacia abajo del avance", () => {
    assert.deepEqual(calcularSaldo(1000, []), { pagado: 0, saldo: 1000, porcentaje: 0 });
    assert.deepEqual(calcularSaldo(1000, [400, 600]), { pagado: 1000, saldo: 0, porcentaje: 100 });
    assert.equal(calcularSaldo(1000, [999]).porcentaje, 99);
    assert.equal(estadoPago(0), "PAGADO");
    assert.equal(estadoPago(1), "PENDIENTE");
  });
});

describe("validarPago", () => {
  test("rechaza 0, negativos y montos mayores al saldo", () => {
    assert.equal(validarPago(0, 500).ok, false);
    assert.equal(validarPago(-100, 500).ok, false);
    assert.equal(validarPago(501, 500).ok, false);
    assert.match(validarPago(501, 500).error!, /saldo pendiente/);
  });
  test("acepta montos positivos hasta el saldo", () => {
    assert.deepEqual(validarPago(500, 500), { ok: true });
    assert.deepEqual(validarPago(1, 500), { ok: true });
  });
});

describe("requiereAutorizacion", () => {
  test("300 de 1000 con mínimo 40 % sí; 400 no", () => {
    assert.equal(requiereAutorizacion(300, 1000, 40), true);
    assert.equal(requiereAutorizacion(400, 1000, 40), false);
    assert.equal(requiereAutorizacion(0, 1000, 0), false);
  });
});

describe("WhatsApp", () => {
  test('normalizarTelefono("987 654 321") → "51987654321"; 7 dígitos → null', () => {
    assert.equal(normalizarTelefono("987 654 321"), "51987654321");
    assert.equal(normalizarTelefono("987-654-321"), "51987654321");
    assert.equal(normalizarTelefono("+51 987 654 321"), "51987654321");
    assert.equal(normalizarTelefono("1234567"), null);
    assert.equal(normalizarTelefono(""), null);
    assert.equal(normalizarTelefono(null), null);
    assert.equal(normalizarTelefono("064 123456"), null);
  });

  test("mensaje con saldo y con pedido cancelado", () => {
    const con = generarMensajeAviso({ cliente: "Sra. Medina", numero: "0128", saldoCentimos: 50000 });
    assert.equal(
      con,
      "Hola Sra. Medina, su pedido N.° 0128 de Reycal ya está listo para recoger. Saldo pendiente: S/ 500.00. ¡Gracias por su preferencia!",
    );
    const sin = generarMensajeAviso({ cliente: "Sra. Medina", numero: "0128", saldoCentimos: 0 }, PLANTILLA_AVISO_POR_DEFECTO);
    assert.equal(
      sin,
      "Hola Sra. Medina, su pedido N.° 0128 de Reycal ya está listo para recoger. Su pedido está cancelado. ¡Gracias por su preferencia!",
    );
    assert.equal(generarMensajeAviso({ cliente: "A", numero: "1", saldoCentimos: 132000 }, "Saldo {saldo}."), "Saldo 1,320.00.");
  });

  test("enlace wa.me con el texto codificado", () => {
    assert.equal(enlaceWhatsapp("51987654321", "Hola N.° 1"), "https://wa.me/51987654321?text=Hola%20N.%C2%B0%201");
  });

  test("puedeEntregarse(0, false) sí; puedeEntregarse(150, false) no", () => {
    assert.equal(puedeEntregarse(0, false), true);
    assert.equal(puedeEntregarse(150, false), false);
    assert.equal(puedeEntregarse(150, true), true);
  });
});

describe("reportes", () => {
  test("calcularIngresos suma solo pagos no anulados dentro del rango", () => {
    const pagos = [
      { monto: 50000, fecha: "2026-11-01", anulado: false },
      { monto: 20000, fecha: "2026-11-15", anulado: true },
      { monto: 30000, fecha: "2026-11-30", anulado: false },
      { monto: 99900, fecha: "2026-10-31", anulado: false },
      { monto: 10000, fecha: "2026-12-01", anulado: false },
    ];
    assert.equal(calcularIngresos(pagos, "2026-11-01", "2026-11-30"), 80000);
    assert.equal(calcularIngresos([], "2026-11-01", "2026-11-30"), 0);
  });

  test("porcentajeATiempo: entregados en o antes de la fecha", () => {
    assert.equal(
      porcentajeATiempo([
        { fechaEntrega: "2026-11-10", entregadoEl: "2026-11-10" },
        { fechaEntrega: "2026-11-10", entregadoEl: "2026-11-09" },
        { fechaEntrega: "2026-11-10", entregadoEl: "2026-11-12" },
        { fechaEntrega: "2026-11-20", entregadoEl: "2026-11-18" },
      ]),
      75,
    );
    assert.equal(porcentajeATiempo([]), 0);
  });
});

describe("RNF-06: permisos del sprint 3 y 4", () => {
  test("el taller no ve pagos, entregas ni reportes; atención no ve reportes ni anula", () => {
    for (const p of ["pagos", "entregas", "reportes", "verPrecios", "anularPagos"] as const) assert.equal(puede("TALLER", p), false);
    assert.equal(puede("ATENCION", "pagos"), true);
    assert.equal(puede("ATENCION", "entregas"), true);
    assert.equal(puede("ATENCION", "reportes"), false);
    assert.equal(puede("ATENCION", "anularPagos"), false);
    assert.equal(puede("ADMIN", "anularPagos"), true);
    assert.equal(puede("ADMIN", "reportes"), true);
  });
});
