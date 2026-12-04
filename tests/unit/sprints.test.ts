// Pruebas unitarias de las funciones puras de los sprints 1 y 2.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { generarNumero } from "../../src/lib/pedidos/numeracion";
import { resumirTallas, TALLAS_VALIDAS } from "../../src/lib/pedidos/tallas";
import { validarPedido, type DatosPedido } from "../../src/lib/pedidos/validar";
import { estaPorVencer, etiquetaVencimiento, puedeTransicionar } from "../../src/lib/pedidos/estados";
import {
  calcularCotizacion,
  estadoEfectivo,
  estaVencida,
} from "../../src/lib/cotizaciones/calculo";
import { aCentimos, deCentimos, soles } from "../../src/lib/format";
import { formatearFecha, hoyLima, sumarDias } from "../../src/lib/fechas";
import { puede } from "../../src/config/permissions";

const HOY = "2026-11-16";
const rangos = [
  { cantidadMinima: 12, porcentaje: 5 },
  { cantidadMinima: 50, porcentaje: 10 },
];

describe("generarNumero", () => {
  test('"0127" → "0128" y null → "0001"', () => {
    assert.equal(generarNumero("0127"), "0128");
    assert.equal(generarNumero(null), "0001");
    assert.equal(generarNumero("0009"), "0010");
    assert.equal(generarNumero("9999"), "10000");
    assert.throws(() => generarNumero("abc"));
  });
});

describe("resumirTallas", () => {
  const filas = (talla: string, n: number) =>
    Array.from({ length: n }, (_, i) => ({ nombre: `Persona ${talla}${i}`, talla }));

  test("35 filas: S 8, M 14, L 9, XL 4", () => {
    const r = resumirTallas([...filas("S", 8), ...filas("m", 14), ...filas("L", 9), ...filas(" xl ", 4)]);
    assert.deepEqual(r.porTalla, { S: 8, M: 14, L: 9, XL: 4 });
    assert.equal(r.total, 35);
    assert.deepEqual(r.invalidas, []);
  });

  test("XXXL o talla vacía quedan en invalidas", () => {
    const r = resumirTallas([
      { nombre: "Ana", talla: "M" },
      { nombre: "Beto", talla: "XXXL" },
      { nombre: "Carla", talla: "" },
      { nombre: "Dino", talla: "10" },
    ]);
    assert.deepEqual(r.invalidas, [1, 2]);
    assert.deepEqual(r.porTalla, { "10": 1, M: 1 });
  });

  test("la lista incluye tallas infantiles y de adulto", () => {
    for (const t of ["4", "16", "XS", "XXL"]) assert.ok((TALLAS_VALIDAS as readonly string[]).includes(t));
  });
});

describe("validarPedido", () => {
  const valido: DatosPedido = {
    clienteId: 1,
    fechaEntrega: "2026-11-20",
    items: [
      { prendaId: 1, cantidad: 2, precioUnitarioCentimos: 8500, aLaMedida: false, tallas: [], medidas: [] },
    ],
  };

  test("acepta un pedido completo", () => {
    assert.deepEqual(validarPedido(valido, HOY), { ok: true, errores: [] });
  });
  test("rechaza sin cliente", () => {
    assert.equal(validarPedido({ ...valido, clienteId: null }, HOY).ok, false);
  });
  test("rechaza sin prendas", () => {
    assert.equal(validarPedido({ ...valido, items: [] }, HOY).ok, false);
  });
  test("rechaza sin fecha", () => {
    assert.equal(validarPedido({ ...valido, fechaEntrega: null }, HOY).ok, false);
  });
  test("rechaza fecha pasada, pero acepta hoy", () => {
    const r = validarPedido({ ...valido, fechaEntrega: "2026-11-15" }, HOY);
    assert.equal(r.ok, false);
    assert.match(r.errores.join(" "), /anterior a hoy/);
    assert.equal(validarPedido({ ...valido, fechaEntrega: HOY }, HOY).ok, true);
  });
  test("al editar conserva una fecha ya registrada aunque haya pasado", () => {
    assert.equal(validarPedido({ ...valido, fechaEntrega: "2026-11-10" }, HOY, "2026-11-10").ok, true);
  });
  test("rechaza tallas inválidas y cantidades que no coinciden con la lista", () => {
    const item = { ...valido.items[0], cantidad: 2, tallas: [{ nombre: "Ana", talla: "XXXL" }] };
    const r = validarPedido({ ...valido, items: [item] }, HOY);
    assert.equal(r.ok, false);
    assert.equal(r.errores.length, 2);
  });
});

describe("calcularCotizacion", () => {
  test("60 × S/ 22,00 → 1320,00 / 10 % / 132,00 / 1188,00", () => {
    assert.deepEqual(calcularCotizacion([{ cantidad: 60, precioUnitarioCentimos: 2200 }], rangos), {
      subtotal: 132000,
      porcentaje: 10,
      descuento: 13200,
      total: 118800,
    });
  });
  test("los rangos usan la cantidad total de todas las prendas", () => {
    const r = calcularCotizacion(
      [
        { cantidad: 6, precioUnitarioCentimos: 2500 },
        { cantidad: 6, precioUnitarioCentimos: 3000 },
      ],
      rangos,
    );
    assert.equal(r.porcentaje, 5);
    assert.equal(r.subtotal, 33000);
    assert.equal(r.total, 31350);
    assert.equal(calcularCotizacion([{ cantidad: 11, precioUnitarioCentimos: 100 }], rangos).porcentaje, 0);
  });
});

describe("vencimientos", () => {
  test("estaVencida compara el último día de vigencia con hoy", () => {
    assert.equal(estaVencida("2026-11-16", HOY), false);
    assert.equal(estaVencida("2026-11-15", HOY), true);
    assert.equal(estadoEfectivo("PENDIENTE", "2026-11-15", HOY), "VENCIDA");
    assert.equal(estadoEfectivo("CONVERTIDA", "2026-11-15", HOY), "CONVERTIDA");
  });

  test("a 2 días está por vencer, a 5 no; atrasado y hoy sí", () => {
    assert.equal(estaPorVencer(sumarDias(HOY, 2), "EN_CONFECCION", HOY), true);
    assert.equal(estaPorVencer(sumarDias(HOY, 3), "REGISTRADO", HOY), true);
    assert.equal(estaPorVencer(sumarDias(HOY, 5), "REGISTRADO", HOY), false);
    assert.equal(estaPorVencer(HOY, "CONTROL_CALIDAD", HOY), true);
    assert.equal(estaPorVencer(sumarDias(HOY, -4), "REGISTRADO", HOY), true);
  });

  test("un pedido EN_ALMACEN o ENTREGADO nunca está por vencer", () => {
    assert.equal(estaPorVencer(sumarDias(HOY, 1), "EN_ALMACEN", HOY), false);
    assert.equal(estaPorVencer(sumarDias(HOY, -2), "ENTREGADO", HOY), false);
  });

  test("etiquetas de vencimiento", () => {
    assert.equal(etiquetaVencimiento(sumarDias(HOY, 2), HOY), "Vence en 2 días");
    assert.equal(etiquetaVencimiento(HOY, HOY), "Vence hoy");
    assert.equal(etiquetaVencimiento(sumarDias(HOY, -1), HOY), "Atrasado");
  });

  test("hoyLima usa la zona horaria de Lima (UTC-5)", () => {
    // 03:00 UTC del 17 = 22:00 del 16 en Lima.
    assert.equal(hoyLima(new Date("2026-11-17T03:00:00Z")), "2026-11-16");
    assert.equal(hoyLima(new Date("2026-11-17T05:00:00Z")), "2026-11-17");
  });
});

describe("transiciones y permisos", () => {
  test("solo las transiciones del taller permitidas", () => {
    assert.ok(puedeTransicionar("REGISTRADO", "EN_CONFECCION"));
    assert.ok(puedeTransicionar("CONTROL_CALIDAD", "EN_CONFECCION"));
    assert.ok(!puedeTransicionar("REGISTRADO", "EN_ALMACEN"));
    assert.ok(!puedeTransicionar("EN_ALMACEN", "ENTREGADO"));
  });
  test("tabla de permisos por rol", () => {
    assert.ok(puede("ADMIN", "administrar"));
    assert.ok(!puede("ATENCION", "administrar"));
    assert.ok(puede("ATENCION", "pedidosEditar"));
    assert.ok(!puede("TALLER", "pedidosEditar"));
    assert.ok(puede("TALLER", "pedidosVer"));
    assert.ok(!puede("TALLER", "verPrecios"));
    assert.ok(puede("TALLER", "cambiarEstado"));
    assert.ok(!puede("ATENCION", "cambiarEstado"));
  });
});

describe("formato", () => {
  test("dinero sin punto flotante", () => {
    assert.equal(aCentimos("22.00"), 2200);
    assert.equal(aCentimos("0.29"), 29);
    assert.equal(aCentimos("1188"), 118800);
    assert.equal(aCentimos(0.29), 29);
    assert.equal(deCentimos(118800), "1188.00");
    assert.equal(deCentimos(5), "0.05");
    assert.match(soles(132000), /^S\/\s?1,320\.00$/);
  });
  test("fechas dd/mm/aaaa", () => {
    assert.equal(formatearFecha("2026-11-23"), "23/11/2026");
  });
});
