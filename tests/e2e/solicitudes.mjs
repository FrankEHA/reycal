// Integración aislada: PostgreSQL en memoria de las dependencias de Prisma + build de Next.
// Nunca lee DATABASE_URL ni escribe en la base del proyecto. Ejecutar después de npm run build.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { hash } from "bcryptjs";

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function freePort() { const server = createServer(); await new Promise(resolve => server.listen(0, "127.0.0.1", resolve)); const port = server.address().port; await new Promise(resolve => server.close(resolve)); return port; }
const db = await PGlite.create();
const dbPort = await freePort(), port = await freePort(), base = `http://127.0.0.1:${port}`;
const socket = new PGLiteSocketServer({ db, port: dbPort, host: "127.0.0.1", maxConnections: 15 });
let app;
let passed = 0;
function ok(value, label) { assert.ok(value, label); passed++; console.log(`OK: ${label}`); }
const payload = { prendaSlug: "buzo-deportivo-escolar", cantidad: 25, material: "No sé, recomiéndenme", personalizacion: "BORDADO", tallas: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 }, listaPosterior: true, detalles: "Logo de prueba", fechaNecesaria: new Date(Date.now() + 172800000).toISOString().slice(0, 10), tipoCliente: "INSTITUCION", nombre: "Solicitud de prueba", whatsapp: "900000001", email: "", aceptaContacto: true, website: "" };
const cookies = new Map();
function remember(response, jar) { for (const line of response.headers.getSetCookie()) { const first = line.split(";")[0], split = first.indexOf("="); jar.set(first.slice(0, split), first.slice(split + 1)); } }
function cookieHeader(jar) { return [...jar].map(([key, value]) => `${key}=${value}`).join("; "); }
async function request(path, { method = "GET", data, ip = "198.51.100.1", jar = cookies, origin = base } = {}) {
  const response = await fetch(base + path, { method, redirect: "manual", headers: { ...(data ? { "Content-Type": "application/json" } : {}), "x-forwarded-for": ip, Cookie: cookieHeader(jar), ...(method !== "GET" ? { Origin: origin } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}) });
  remember(response, jar); return response;
}
try {
  for (const m of (await readdir("prisma/migrations", { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name).sort()) await db.exec(await readFile(`prisma/migrations/${m}/migration.sql`, "utf8"));
  await db.exec(`INSERT INTO "DescuentoVolumen" ("cantidadMinima", porcentaje) VALUES (25, 10)`);
  await socket.start();
  const password = randomBytes(20).toString("base64url"), secret = randomBytes(32).toString("base64url");
  for (const [id, rol] of [["staff-admin", "ADMIN"], ["staff-atencion", "ATENCION"]]) await db.query('INSERT INTO "UsuarioPersonal" (id,email,nombre,"passwordHash",rol,"actualizadoEn") VALUES ($1,$2,$3,$4,$5,NOW())', [id, `${rol.toLowerCase()}@example.test`, rol, await hash(password, 4), rol]);
  app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", String(port)], { windowsHide: true, stdio: "ignore", env: { ...process.env, DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${dbPort}/postgres?sslmode=disable`, AUTH_SECRET: secret, AUTH_URL: base, TRUST_PROXY_HEADERS: "true", RATE_LIMIT_SECRET: secret } });
  let ready = false;
  for (let i = 0; i < 80; i++) { try { const response = await fetch(base); if (response.ok) { ready = true; break; } } catch {} await delay(500); }
  ok(ready, "Servidor de producción inicia con la base aislada");
  ok((await request("/registro")).status === 404 && (await request("/mi-cuenta")).status === 404, "No existen registro ni portal de clientes");
  ok((await request("/api/panel/solicitudes-cotizacion")).status === 401, "Listado privado rechaza visitantes");
  ok((await request("/api/panel/solicitudes-cotizacion/1", { method: "PATCH", data: { accion: "CONVERTIR" } })).status === 401, "Escrituras privadas rechazan visitantes");
  const panel = await request("/panel/solicitudes-cotizacion");
  ok(panel.status >= 300 && panel.status < 400 && panel.headers.get("location")?.includes("/login"), "Panel anónimo redirige al acceso de personal");
  for (const invalid of [{ whatsapp: "123456789" }, { fechaNecesaria: "2020-01-01" }, { aceptaContacto: false }, { listaPosterior: false }, { website: "bot.test" }]) ok((await request("/api/solicitudes-cotizacion", { method: "POST", data: { ...payload, ...invalid } })).status === 400, `Servidor rechaza ${Object.keys(invalid)[0]}`);
  ok((await request("/api/solicitudes-cotizacion", { method: "POST", data: payload, origin: "https://otro.example" })).status === 403, "Rechaza origen externo");
  const firstResponse = await request("/api/solicitudes-cotizacion", { method: "POST", data: { ...payload, totalCentimos: 1, estado: "CONVERTIDA", notasInternas: "ataque" } });
  const first = await firstResponse.json();
  ok(firstResponse.status === 201, `Envío persistido: ${first.codigo || first.error}`);
  const stored = (await db.query('SELECT * FROM "SolicitudCotizacion" WHERE codigo=$1', [first.codigo])).rows[0];
  ok(/^SC-\d{6}$/.test(first.codigo) && first.totalCentimos === 191250 && stored.totalCentimos === 191250 && stored.estado === "NUEVA" && stored.notasInternas === "", "Código e importe se generan en servidor y no admite campos internos");
  for (let i = 0; i < 4; i++) ok((await request("/api/solicitudes-cotizacion", { method: "POST", data: payload })).status === 201, "Admite envío dentro del límite");
  const limited = await Promise.all(Array.from({ length: 2 }, () => request("/api/solicitudes-cotizacion", { method: "POST", data: payload })));
  ok(limited.every(response => response.status === 429), "No permite un sexto envío, incluso con solicitudes simultáneas");
  const parallel = await Promise.all(Array.from({ length: 6 }, () => request("/api/solicitudes-cotizacion", { method: "POST", data: payload, ip: "198.51.100.44" })));
  ok(parallel.filter(response => response.status === 201).length === 5 && parallel.filter(response => response.status === 429).length === 1, "La ventana móvil es atómica ante seis envíos concurrentes");
  const hashes = (await db.query('SELECT clave FROM "IntentoEnvio"')).rows;
  ok(hashes.every(row => /^[0-9a-f]{64}$/.test(row.clave)), "El antispam conserva huellas, no las IP en claro");
  async function login(rol, jar, ip) {
    const csrfResponse = await request("/api/auth/csrf", { jar, ip });
    const csrf = await csrfResponse.json();
    const result = await fetch(base + "/api/auth/callback/credentials", { method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Auth-Return-Redirect": "1", Cookie: cookieHeader(jar), Origin: base, "x-forwarded-for": ip }, body: new URLSearchParams({ csrfToken: csrf.csrfToken, email: `${rol.toLowerCase()}@example.test`, password, callbackUrl: base + "/panel" }) });
    remember(result, jar);
    const session = await (await request("/api/auth/session", { jar, ip })).json();
    ok(session.user?.rol === rol, `Auth.js autentica a ${rol} con contraseña`);
  }
  const admin = new Map(), atencion = new Map();
  await login("ADMIN", admin, "198.51.100.80");
  await login("ATENCION", atencion, "198.51.100.81");
  const list = await request("/api/panel/solicitudes-cotizacion?estado=NUEVA&buscar=" + first.codigo, { jar: admin });
  const listData = await list.json();
  ok(list.status === 200 && listData.total === 1 && listData.rows[0].codigo === first.codigo, "Admin filtra por estado y busca código");
  ok((await request("/api/panel/solicitudes-cotizacion", { jar: atencion })).status === 200, "Atención tiene acceso al listado");
  const rowId = stored.id;
  ok((await request(`/api/panel/solicitudes-cotizacion/${rowId}`, { method: "PATCH", jar: atencion, data: { accion: "NOTAS", notasInternas: "Revisar logo" } })).status === 200, "Atención guarda notas internas");
  const contact = await request(`/api/panel/solicitudes-cotizacion/${rowId}`, { method: "PATCH", jar: atencion, data: { accion: "CONTACTAR" } });
  const contactData = await contact.json();
  const updated = (await db.query('SELECT estado,"notasInternas","contactadaEn" FROM "SolicitudCotizacion" WHERE id=$1', [rowId])).rows[0];
  ok(contact.status === 200 && contactData.whatsappUrl.startsWith("https://wa.me/51900000001?") && updated.estado === "CONTACTADA" && updated.contactadaEn && updated.notasInternas === "Revisar logo", "Marca contactada antes de devolver el enlace de WhatsApp");
  ok((await request(`/api/panel/solicitudes-cotizacion/${rowId}`, { method: "PATCH", jar: admin, data: { accion: "CONVERTIR" } })).status === 200, "Marca como convertida");
  ok((await request(`/api/panel/solicitudes-cotizacion/${rowId}`, { method: "PATCH", jar: admin, data: { accion: "DESCARTAR" } })).status === 409, "No sobrescribe un estado terminal");
  const other = (await db.query('SELECT id FROM "SolicitudCotizacion" WHERE id<>$1 LIMIT 1', [rowId])).rows[0];
  ok((await request(`/api/panel/solicitudes-cotizacion/${other.id}`, { method: "PATCH", jar: admin, data: { accion: "DESCARTAR" } })).status === 200, "Permite descartar otra solicitud");
  await db.query('UPDATE "UsuarioPersonal" SET activo=false WHERE id=$1', ["staff-atencion"]);
  ok((await request("/api/panel/solicitudes-cotizacion", { jar: atencion })).status === 401, "Una cuenta desactivada pierde acceso aun con JWT vigente");
  const rows = (await db.query('SELECT codigo FROM "SolicitudCotizacion"')).rows;
  ok(new Set(rows.map(row => row.codigo)).size === rows.length && rows.every(row => /^SC-\d+$/.test(row.codigo)), "No hay códigos duplicados ni transitorios después del commit");
  await db.exec('DROP TABLE "SolicitudCotizacion" CASCADE'); // Solo en esta instancia PGlite creada en memoria por la prueba.
  ok((await request("/api/solicitudes-cotizacion", { method: "POST", data: payload, ip: "198.51.100.99" })).status === 503, "Un fallo de persistencia nunca muestra un éxito ficticio");
  console.log(`Integración: ${passed} verificaciones correctas en base temporal.`);
} finally {
  if (app) { const exited = new Promise(resolve => app.once("exit", resolve)); app.kill(); await Promise.race([exited, delay(3000)]); }
  await socket.stop(); await db.close();
}
