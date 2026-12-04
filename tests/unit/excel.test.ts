// Lectura de tallas desde .xlsx (HU-02).
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import * as XLSX from "xlsx";
import { crearPlantillaTallas, leerTallasExcel } from "../../src/lib/excel/importar-tallas";
import { resumirTallas } from "../../src/lib/pedidos/tallas";

function excel(filas: unknown[][]): Uint8Array {
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filas), "Hoja1");
  return new Uint8Array(XLSX.write(libro, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
}

test("lee el Excel de ejemplo de 35 personas", async () => {
  const r = leerTallasExcel(new Uint8Array(await readFile("tests/fixtures/tallas_35_personas.xlsx")));
  assert.ok(r.ok);
  const resumen = resumirTallas(r.filas);
  assert.equal(resumen.total, 35);
  assert.deepEqual(resumen.porTalla, { S: 8, M: 14, L: 9, XL: 4 });
});

test("encabezados sin distinguir mayúsculas ni tildes, con N.° opcional y filas vacías", () => {
  const r = leerTallasExcel(
    excel([
      ["Lista del club"],
      ["n.°", "NOMBRE", "talla"],
      [1, "Ana", "s"],
      ["", "", ""],
      [2, "Beto", "XXXL"],
      [3, "Carla", ""],
    ]),
  );
  assert.ok(r.ok);
  assert.deepEqual(r.filas, [
    { nombre: "Ana", talla: "S" },
    { nombre: "Beto", talla: "XXXL" },
    { nombre: "Carla", talla: "" },
  ]);
  assert.deepEqual(resumirTallas(r.filas).invalidas, [1, 2]);
});

test("rechaza archivos sin columnas obligatorias o que no son .xlsx", () => {
  const sinTalla = leerTallasExcel(excel([["Nombre", "Edad"], ["Ana", 12]]));
  assert.equal(sinTalla.ok, false);
  const csv = leerTallasExcel(new TextEncoder().encode("Nombre,Talla\nAna,M"));
  assert.equal(csv.ok, false);
});

test("la plantilla se puede volver a leer", () => {
  const r = leerTallasExcel(crearPlantillaTallas());
  assert.ok(r.ok);
  assert.equal(r.filas.length, 3);
});
