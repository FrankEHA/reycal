// Alta local de personal con contraseña oculta; nunca crea cuentas por defecto.
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { hash } from "bcryptjs";
import { z } from "zod";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/lib/generated/prisma/client";

async function main() {
  if (!process.stdin.isTTY)
    throw new Error("Ejecuta este comando en una terminal interactiva.");
  let hidden = false;
  const output = new Writable({
    write(chunk, _encoding, callback) {
      if (!hidden) process.stdout.write(chunk);
      callback();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  const prisma = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 8000,
    }),
  });
  try {
    const nombre = (await rl.question("Nombre del personal: ")).trim();
    const email = (await rl.question("Correo: ")).trim().toLowerCase();
    const rol = (await rl.question("Rol (ADMIN o ATENCION): "))
      .trim()
      .toUpperCase();
    process.stdout.write("Contraseña (mínimo 12 caracteres, no se mostrará): ");
    hidden = true;
    const password = await rl.question("");
    hidden = false;
    process.stdout.write("\n");
    process.stdout.write("Repite la contraseña: ");
    hidden = true;
    const repeat = await rl.question("");
    hidden = false;
    process.stdout.write("\n");
    const data = z
      .object({
        nombre: z.string().min(2).max(120),
        email: z.string().email(),
        rol: z.enum(["ADMIN", "ATENCION"]),
        password: z.string().min(12).max(128),
      })
      .safeParse({ nombre, email, rol, password });
    if (!data.success || password !== repeat)
      throw new Error("Datos inválidos o contraseñas diferentes.");
    await prisma.usuarioPersonal.create({
      data: {
        nombre,
        email,
        rol: data.data.rol,
        passwordHash: await hash(password, 12),
      },
    });
    console.log("Usuario de personal creado. Ya puedes entrar por /login.");
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}
main().catch(() => {
  console.error(
    "No se pudo crear el usuario. Comprueba los datos, la conexión y que el correo no exista.",
  );
  process.exitCode = 1;
});
