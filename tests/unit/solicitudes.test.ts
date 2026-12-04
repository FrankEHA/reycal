// Reglas relevantes: descuento, manipulación de precios, consentimiento, fechas y tallas.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calcularEstimado,
  codigoSolicitud,
} from "../../src/features/solicitudes-cotizacion/pricing";
import {
  hoyPeru,
  solicitudSchema,
} from "../../src/features/solicitudes-cotizacion/schemas";

const fecha = new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10);
const valid = {
  prendaSlug: "buzo-deportivo-escolar",
  cantidad: 25,
  material: "No sé, recomiéndenme",
  personalizacion: "BORDADO",
  tallas: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
  listaPosterior: true,
  detalles: "Logo del equipo",
  fechaNecesaria: fecha,
  tipoCliente: "INSTITUCION",
  nombre: "Cliente de prueba",
  whatsapp: "900000001",
  email: "",
  aceptaContacto: true,
  website: "",
};

// El descuento sale de la tabla DescuentoVolumen; se prueba con la regla anterior y la nueva.
const regla25 = [{ cantidadMinima: 25, porcentaje: 10 }];
const rangosEjemplo = [
  { cantidadMinima: 12, porcentaje: 5 },
  { cantidadMinima: 50, porcentaje: 10 },
];

test("el descuento empieza exactamente en la cantidad mínima y se calcula en céntimos", () => {
  assert.equal(calcularEstimado(valid.prendaSlug, 24, regla25).descuentoPorcentaje, 0);
  assert.equal(calcularEstimado(valid.prendaSlug, 25, regla25).totalCentimos, 191250);
  assert.equal(
    calcularEstimado("polo-dry-fit-sublimado", 26, regla25).totalCentimos,
    58500,
  );
  assert.equal(calcularEstimado(valid.prendaSlug, 12, rangosEjemplo).descuentoPorcentaje, 5);
  assert.equal(calcularEstimado(valid.prendaSlug, 50, rangosEjemplo).descuentoPorcentaje, 10);
  assert.equal(calcularEstimado(valid.prendaSlug, 50, []).descuentoPorcentaje, 0);
  assert.throws(() => calcularEstimado("inexistente", 1, regla25));
  assert.throws(() => calcularEstimado(valid.prendaSlug, -1, regla25));
});
test("no confía en el precio ni en campos internos enviados por el navegador", () => {
  const result = solicitudSchema.parse({
    ...valid,
    totalCentimos: 1,
    estado: "CONVERTIDA",
    notasInternas: "inyectado",
  });
  assert.equal("totalCentimos" in result, false);
  assert.equal("estado" in result, false);
  assert.equal("notasInternas" in result, false);
});
test("rechaza ausencia de consentimiento y celulares que no son peruanos", () => {
  for (const whatsapp of [
    "123456789",
    "90000000",
    "+51900000001",
    "9000000000",
  ])
    assert.equal(
      solicitudSchema.safeParse({ ...valid, whatsapp }).success,
      false,
    );
  assert.equal(
    solicitudSchema.safeParse({ ...valid, aceptaContacto: false }).success,
    false,
  );
});
test("no admite fechas pasadas o inexistentes y usa el día de Perú", () => {
  assert.equal(
    solicitudSchema.safeParse({ ...valid, fechaNecesaria: "2020-01-01" })
      .success,
    false,
  );
  assert.equal(
    solicitudSchema.safeParse({ ...valid, fechaNecesaria: "2099-02-30" })
      .success,
    false,
  );
  assert.equal(hoyPeru(new Date("2026-11-16T02:00:00Z")), "2026-11-15");
});
test("las tallas suman la cantidad excepto cuando se enviará una lista", () => {
  assert.equal(
    solicitudSchema.safeParse({ ...valid, listaPosterior: false }).success,
    false,
  );
  assert.equal(
    solicitudSchema.safeParse({
      ...valid,
      listaPosterior: false,
      tallas: { ...valid.tallas, M: 25 },
    }).success,
    true,
  );
  assert.equal(solicitudSchema.safeParse(valid).success, true);
});
test("el código es legible y no se trunca al superar seis dígitos", () => {
  assert.equal(codigoSolicitud(123), "SC-000123");
  assert.equal(codigoSolicitud(1000000), "SC-1000000");
});
