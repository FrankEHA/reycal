// Límite móvil persistente y atómico entre instancias; no almacena IPs en claro.
import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { prisma } from "@/lib/prisma";

export function clientIp(headers: Headers) {
  // Habilitar solo detrás de un proxy que sobrescriba los encabezados entrantes.
  if (process.env.TRUST_PROXY_HEADERS !== "true") return "sin-proxy-confiable";
  const value = (
    headers.get("x-forwarded-for")?.split(",")[0] ??
    headers.get("x-real-ip") ??
    ""
  ).trim();
  return isIP(value) ? value : "ip-no-disponible";
}
export async function consumirLimite(
  namespace: string,
  ip: string,
  max: number,
  segundos: number,
) {
  const secret =
    process.env.RATE_LIMIT_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("Falta configurar el secreto de seguridad");
  const clave = createHmac("sha256", secret)
    .update(`${namespace}:${ip}`)
    .digest("hex");
  const desde = new Date(Date.now() - segundos * 1000);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${clave}, 0))`;
    await tx.intentoEnvio.deleteMany({
      where: { clave, creadoEn: { lte: desde } },
    });
    const total = await tx.intentoEnvio.count({
      where: { clave, creadoEn: { gt: desde } },
    });
    if (total >= max) return false;
    await tx.intentoEnvio.create({ data: { clave } });
    return true;
  });
}
