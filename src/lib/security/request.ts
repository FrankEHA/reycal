// Rechaza escrituras desde otro origen y limita el tamaño del cuerpo JSON.
export function mismoOrigen(request: Request) {
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  if (!origin) return true;
  try {
    // Next puede usar un hostname interno en request.url. Host conserva el origen solicitado.
    const url = new URL(request.url);
    const host = request.headers.get("host") || url.host;
    const protocol = process.env.TRUST_PROXY_HEADERS === "true"
      ? (request.headers.get("x-forwarded-proto")?.split(",")[0].trim() || url.protocol.slice(0, -1))
      : url.protocol.slice(0, -1);
    return new URL(origin).origin === new URL(`${protocol}://${host}`).origin;
  } catch { return false; }
}
export async function jsonLimitado(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json"))
    throw new Error("INVALID_BODY");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("INVALID_BODY");
  let size = 0;
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 16384) {
      await reader.cancel();
      throw new Error("BODY_TOO_LARGE");
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
