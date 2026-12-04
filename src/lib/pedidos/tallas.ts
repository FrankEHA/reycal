// Tallas aceptadas y resumen de la lista de personas (HU-02).

/** Lista editable de tallas válidas: adulto e infantiles numéricas. */
export const TALLAS_VALIDAS = [
  "4",
  "6",
  "8",
  "10",
  "12",
  "14",
  "16",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
] as const;

export type Talla = (typeof TALLAS_VALIDAS)[number];

export type FilaTalla = { nombre: string; talla: string };

export function normalizarTalla(talla: unknown): string {
  return String(talla ?? "").trim().toUpperCase();
}

export function esTallaValida(talla: unknown): talla is Talla {
  return (TALLAS_VALIDAS as readonly string[]).includes(normalizarTalla(talla));
}

/** Una fila es válida si tiene nombre y una talla de la lista. */
export function esFilaValida(fila: FilaTalla): boolean {
  return fila.nombre.trim().length > 0 && esTallaValida(fila.talla);
}

/**
 * Cuenta personas por talla. `total` es el número de filas (prendas);
 * `invalidas` son los índices (base 0) de filas a corregir antes de guardar.
 */
export function resumirTallas(filas: FilaTalla[]): {
  porTalla: Record<string, number>;
  total: number;
  invalidas: number[];
} {
  const porTalla: Record<string, number> = {};
  const invalidas: number[] = [];
  filas.forEach((fila, i) => {
    if (!esFilaValida(fila)) {
      invalidas.push(i);
      return;
    }
    const talla = normalizarTalla(fila.talla);
    porTalla[talla] = (porTalla[talla] ?? 0) + 1;
  });
  // Orden estable según la lista de tallas.
  const ordenado: Record<string, number> = {};
  for (const t of TALLAS_VALIDAS) if (porTalla[t]) ordenado[t] = porTalla[t];
  return { porTalla: ordenado, total: filas.length, invalidas };
}
