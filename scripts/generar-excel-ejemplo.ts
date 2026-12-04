// Genera el Excel de ejemplo con 35 personas (S 8, M 14, L 9, XL 4) para la prueba manual.
// Uso: npx tsx scripts/generar-excel-ejemplo.ts
import { writeFile, mkdir } from "node:fs/promises";
import { crearPlantillaTallas } from "../src/lib/excel/importar-tallas";

const nombres = [
  "Ana Quispe", "Luis Huamán", "Rosa Pérez", "Jorge Rojas", "Carmen Vílchez", "Pedro Salazar",
  "Lucía Torres", "Miguel Ccahuana", "Sofía Ramos", "Diego Poma", "Valeria Mendoza", "Raúl Inga",
  "Daniela Rivera", "Kevin Laura", "Fiorella Ñaupari", "José Taype", "Milagros Huaroc", "Carlos Lazo",
  "Andrea Cóndor", "Renzo Paucar", "Gabriela Soto", "Brayan Chuco", "Yesenia Cerrón", "Óscar Ticse",
  "Marisol Arana", "Frank Mallma", "Diana Camposano", "Alex Yupanqui", "Nataly Orihuela", "Hugo Cárdenas",
  "Paola Baquerizo", "Iván Quinto", "Karen Limaylla", "Edwin Zárate", "Rocío Hinostroza",
];
const tallas = [...Array(8).fill("S"), ...Array(14).fill("M"), ...Array(9).fill("L"), ...Array(4).fill("XL")];

async function main() {
  await mkdir("tests/fixtures", { recursive: true });
  const archivo = crearPlantillaTallas(nombres.map((nombre, i) => ({ nombre, talla: tallas[i] })));
  await writeFile("tests/fixtures/tallas_35_personas.xlsx", archivo);
  console.log("Creado tests/fixtures/tallas_35_personas.xlsx (35 personas: S 8, M 14, L 9, XL 4)");
}
main();
