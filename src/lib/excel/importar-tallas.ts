// Lectura de la lista de tallas desde .xlsx (HU-02) y generación de la plantilla.
// Columnas obligatorias: Nombre y Talla (sin distinguir mayúsculas ni tildes);
// la columna N.° es opcional y se ignora. Se ejecuta en el servidor.
import * as XLSX from "xlsx";
import { normalizarTalla, TALLAS_VALIDAS, type FilaTalla } from "@/lib/pedidos/tallas";

export const MAX_BYTES_EXCEL = 2 * 1024 * 1024;
export const MAX_FILAS_EXCEL = 2000;

const normalizar = (t: unknown) =>
  String(t ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

/** true si los primeros bytes son los de un ZIP (formato .xlsx). */
export function esXlsx(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

export type LecturaTallas =
  | { ok: true; filas: FilaTalla[] }
  | { ok: false; error: string };

export function leerTallasExcel(bytes: Uint8Array): LecturaTallas {
  if (bytes.length > MAX_BYTES_EXCEL) return { ok: false, error: "El archivo supera 2 MB." };
  if (!esXlsx(bytes)) return { ok: false, error: "El archivo debe ser un Excel .xlsx." };

  let hoja: XLSX.WorkSheet | undefined;
  try {
    const libro = XLSX.read(bytes, { type: "array", cellFormula: false, cellHTML: false });
    hoja = libro.Sheets[libro.SheetNames[0]];
  } catch {
    return { ok: false, error: "No se pudo leer el archivo. Verifica que sea un .xlsx válido." };
  }
  if (!hoja) return { ok: false, error: "El archivo no tiene hojas." };

  const tabla = XLSX.utils.sheet_to_json<unknown[]>(hoja, { header: 1, defval: "", raw: false });

  // La fila de encabezados es la primera (de las 10 iniciales) con Nombre y Talla.
  let fila = -1;
  let colNombre = -1;
  let colTalla = -1;
  for (let i = 0; i < Math.min(tabla.length, 10); i++) {
    const celdas = (tabla[i] ?? []).map(normalizar);
    const n = celdas.indexOf("nombre");
    const t = celdas.indexOf("talla");
    if (n >= 0 && t >= 0) {
      fila = i;
      colNombre = n;
      colTalla = t;
      break;
    }
  }
  if (fila < 0)
    return { ok: false, error: 'Faltan las columnas obligatorias "Nombre" y "Talla".' };

  const filas: FilaTalla[] = [];
  for (const celdas of tabla.slice(fila + 1)) {
    const nombre = String(celdas?.[colNombre] ?? "").trim().slice(0, 120);
    const talla = normalizarTalla(celdas?.[colTalla]).slice(0, 10);
    if (!nombre && !talla) continue; // fila vacía
    filas.push({ nombre, talla });
    if (filas.length > MAX_FILAS_EXCEL)
      return { ok: false, error: `El archivo supera ${MAX_FILAS_EXCEL} personas.` };
  }
  if (!filas.length) return { ok: false, error: "El archivo no tiene personas debajo de los encabezados." };
  return { ok: true, filas };
}

/** Plantilla descargable: hoja "Tallas" con ejemplo y hoja con las tallas válidas. */
export function crearPlantillaTallas(filas: FilaTalla[] = [
  { nombre: "Ana Quispe", talla: "S" },
  { nombre: "Luis Huamán", talla: "M" },
  { nombre: "Rosa Pérez", talla: "L" },
]): Uint8Array {
  const libro = XLSX.utils.book_new();
  const hoja = XLSX.utils.aoa_to_sheet([
    ["N.°", "Nombre", "Talla"],
    ...filas.map((f, i) => [i + 1, f.nombre, f.talla]),
  ]);
  hoja["!cols"] = [{ wch: 6 }, { wch: 32 }, { wch: 8 }];
  XLSX.utils.book_append_sheet(libro, hoja, "Tallas");
  XLSX.utils.book_append_sheet(
    libro,
    XLSX.utils.aoa_to_sheet([["Tallas válidas"], ...TALLAS_VALIDAS.map((t) => [t])]),
    "Tallas válidas",
  );
  return new Uint8Array(XLSX.write(libro, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
}
