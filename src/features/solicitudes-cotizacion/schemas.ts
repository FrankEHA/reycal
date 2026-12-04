// Validación compartida del formulario público y las operaciones del personal.
import { z } from "zod";
import { prendas } from "@/features/sitio/catalogo";

export const materiales = [
  "Algodón",
  "Piqué",
  "Dry-fit",
  "Poliéster",
  "Franela",
  "No sé, recomiéndenme",
] as const;
export const personalizaciones = [
  "ESTAMPADO",
  "SUBLIMACION",
  "BORDADO",
  "NINGUNA",
] as const;
export const estados = [
  "NUEVA",
  "CONTACTADA",
  "CONVERTIDA",
  "DESCARTADA",
] as const;
export const tallas = ["S", "M", "L", "XL", "XXL"] as const;
export const etiquetasPersonalizacion: Record<
  (typeof personalizaciones)[number],
  string
> = {
  ESTAMPADO: "Estampado",
  SUBLIMACION: "Sublimación",
  BORDADO: "Bordado",
  NINGUNA: "Ninguna",
};
export function hoyPeru(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map((key) => parts.find((p) => p.type === key)!.value)
    .join("-");
}
const contador = z.number().int().min(0).max(10000);
export const solicitudSchema = z
  .object({
    prendaSlug: z
      .string()
      .refine(
        (slug) => prendas.some((p) => p.slug === slug),
        "Selecciona una prenda válida",
      ),
    cantidad: z.number().int().min(1, "Indica al menos una prenda").max(10000),
    material: z.enum(materiales),
    personalizacion: z.enum(personalizaciones),
    tallas: z.object({
      S: contador,
      M: contador,
      L: contador,
      XL: contador,
      XXL: contador,
    }),
    listaPosterior: z.boolean(),
    detalles: z.string().trim().max(2000).default(""),
    fechaNecesaria: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Indica una fecha válida")
      .refine((value) => {
        const date = new Date(`${value}T12:00:00Z`);
        return (
          Number.isFinite(date.getTime()) &&
          date.toISOString().slice(0, 10) === value &&
          value >= hoyPeru()
        );
      }, "La fecha no puede estar en el pasado"),
    tipoCliente: z.enum(["PERSONA", "INSTITUCION"]),
    nombre: z.string().trim().min(2, "Escribe tu nombre").max(120),
    whatsapp: z
      .string()
      .trim()
      .regex(
        /^9\d{8}$/,
        "Ingresa un celular peruano de 9 dígitos que empiece con 9",
      ),
    email: z
      .union([
        z.literal(""),
        z.string().trim().email("Correo inválido").max(254),
      ])
      .optional(),
    aceptaContacto: z.literal(true, {
      error: "Debes aceptar que Reycal te contacte",
    }),
    website: z.string().max(200).default(""),
  })
  .superRefine((data, ctx) => {
    if (
      !data.listaPosterior &&
      Object.values(data.tallas).reduce((a, b) => a + b, 0) !== data.cantidad
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["tallas"],
        message:
          "La suma de las tallas debe ser igual a la cantidad de prendas",
      });
    }
  });
export type SolicitudInput = z.infer<typeof solicitudSchema>;
export const gestionSchema = z.object({
  accion: z.enum(["CONTACTAR", "CONVERTIR", "DESCARTAR", "NOTAS"]),
  notasInternas: z.string().trim().max(5000).optional(),
});
