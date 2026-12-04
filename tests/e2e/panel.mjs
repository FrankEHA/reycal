// E2E del panel: build de producción + PGlite con migraciones y seed; recorre pantallas y permisos por rol.
// Nunca usa DATABASE_URL del proyecto. Ejecutar después de npm run build: npm run test:panel:e2e
import { readdir, readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function freePort() { const s = createServer(); await new Promise((r) => s.listen(0, "127.0.0.1", r)); const p = s.address().port; await new Promise((r) => s.close(r)); return p; }

const db = await PGlite.create();
for (const m of (await readdir("prisma/migrations", { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort())
  await db.exec(await readFile(join("prisma/migrations", m, "migration.sql"), "utf8"));
const dbPort = await freePort(), port = await freePort(), base = `http://127.0.0.1:${port}`;
const socket = new PGLiteSocketServer({ db, port: dbPort, host: "127.0.0.1", maxConnections: 15 });
await socket.start();
const DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${dbPort}/postgres?sslmode=disable`;
// Asíncrono: la base en memoria vive en este proceso y no puede bloquearse.
const seedSalida = await new Promise((resolve) => {
  const p = spawn(process.execPath, ["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"], { env: { ...process.env, DATABASE_URL }, windowsHide: true });
  let out = "";
  p.stdout.on("data", (d) => (out += d));
  p.stderr.on("data", (d) => (out += d));
  p.on("close", () => resolve(out.trim()));
});
console.log("seed:", seedSalida);

const secret = randomBytes(32).toString("base64url");
// RNF-07: sesión de 25 s solo en esta prueba (en la app son 30 min).
const SESION = 25;
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", String(port)], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, DATABASE_URL, AUTH_SECRET: secret, AUTH_URL: base, TRUST_PROXY_HEADERS: "true", RATE_LIMIT_SECRET: secret, SESSION_IDLE_SECONDS: String(SESION), DATABASE_POOL_MAX: "4" } });
let stderr = ""; app.stderr.on("data", (d) => (stderr += d));
let fallos = 0;
const ok = (c, m) => { console.log(`${c ? "OK  " : "FALLA"} ${m}`); if (!c) fallos++; };
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(base)).ok) break; } catch {} await delay(500); }

  async function sesion(email, password, ip) {
    const jar = new Map();
    const guardar = (res) => { for (const l of res.headers.getSetCookie()) { const f = l.split(";")[0]; const i = f.indexOf("="); jar.set(f.slice(0, i), f.slice(i + 1)); } };
    const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
    const c = await fetch(base + "/api/auth/csrf", { headers: { "x-forwarded-for": ip } }); guardar(c);
    const { csrfToken } = await c.json();
    const r = await fetch(base + "/api/auth/callback/credentials", { method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Auth-Return-Redirect": "1", Cookie: cookie(), Origin: base, "x-forwarded-for": ip }, body: new URLSearchParams({ email, password, csrfToken, callbackUrl: base + "/panel" }) });
    guardar(r);
    return { get: async (path) => { const res = await fetch(base + path, { redirect: "manual", headers: { Cookie: cookie(), "x-forwarded-for": ip } }); return { status: res.status, location: res.headers.get("location") ?? "", html: res.status === 200 ? await res.text() : "" }; } };
  }

  // Con prerender parcial, redirect() dentro de Suspense llega en el cuerpo (la respuesta ya empezó con 200).
  const bloqueada = (r) =>
    (r.status === 307 && r.location.includes("sin-permiso")) ||
    (r.status === 200 && r.html.includes("sin-permiso=1") && !r.html.includes("admin@reycal.pe") && !r.html.includes("Club Deportivo Huancayo Juniors") && !r.html.includes("Lista de precios") && !r.html.includes("Ingresos cobrados"));

  // Sin sesión
  const anon = await fetch(base + "/panel/pedidos", { redirect: "manual" });
  ok(anon.status === 307 && (anon.headers.get("location") ?? "").includes("/login"), "Sin sesión /panel redirige al login");
  const adminRedir = await fetch(base + "/admin/pedidos", { redirect: "manual" });
  ok(String(adminRedir.status).startsWith("30") && (adminRedir.headers.get("location") ?? "").includes("/panel/pedidos"), "/admin redirige a /panel");
  ok((await fetch(base + "/api/excel/plantilla-tallas")).status === 401, "Plantilla exige sesión");
  const desc = await (await fetch(base + "/api/descuentos-volumen")).json();
  ok(desc.rangos?.length === 2 && desc.rangos[0].porcentaje === 5, "API pública de descuentos devuelve 12→5 % y 50→10 %");

  const admin = await sesion("admin@reycal.pe", "Admin-Reycal-2026", "198.51.100.10");
  const atencion = await sesion("atencion@reycal.pe", "Atencion-Reycal-2026", "198.51.100.11");
  const taller = await sesion("taller@reycal.pe", "Taller-Reycal-2026", "198.51.100.12");

  const paginas = ["/panel", "/panel/pedidos", "/panel/pedidos/nuevo", "/panel/clientes", "/panel/clientes/nuevo", "/panel/cotizaciones", "/panel/cotizaciones/nueva", "/panel/taller", "/panel/solicitudes-cotizacion", "/panel/catalogo", "/panel/catalogo/descuentos", "/panel/catalogo/materiales", "/panel/usuarios", "/panel/usuarios/nuevo", "/panel/configuracion", "/panel/pagos", "/panel/almacen", "/panel/reportes", "/panel/pedidos?porVencer=1&estado=REGISTRADO&cliente=juniors"];
  for (const p of paginas) {
    const r = await admin.get(p);
    ok(r.status === 200 && r.html.includes("ad-shell") && !r.html.includes("Application error"), `ADMIN ve ${p} (${r.status})`);
  }
  const cli = await admin.get("/panel/clientes?q=juniors");
  ok(cli.html.includes("Club Deportivo Huancayo Juniors"), "Búsqueda de clientes encuentra al club del seed");
  const cat = await admin.get("/panel/catalogo");
  ok(cat.html.includes("Polo cuello redondo") && cat.html.includes("22.00"), "Lista de precios muestra polo cuello redondo a 22.00");
  const plantilla = await fetch(base + "/api/excel/plantilla-tallas", { headers: { Cookie: "" } });
  ok(plantilla.status === 401, "Plantilla sin cookie sigue en 401");

  for (const [p, permitido] of [["/panel/pedidos/nuevo", true], ["/panel/clientes", true], ["/panel/cotizaciones", true], ["/panel/usuarios", false], ["/panel/catalogo", false], ["/panel/taller", true], ["/panel/pagos", true], ["/panel/almacen", true], ["/panel/reportes", false]]) {
    const r = await atencion.get(p);
    ok(permitido ? r.status === 200 && !bloqueada(r) : bloqueada(r), `ATENCION ${permitido ? "entra a" : "no entra a"} ${p} (${r.status})`);
  }
  for (const [p, permitido] of [["/panel", true], ["/panel/pedidos", true], ["/panel/taller", true], ["/panel/pedidos/nuevo", false], ["/panel/clientes", false], ["/panel/cotizaciones", false], ["/panel/solicitudes-cotizacion", false], ["/panel/pagos", false], ["/panel/almacen", false], ["/panel/reportes", false]]) {
    const r = await taller.get(p);
    ok(permitido ? r.status === 200 && !bloqueada(r) : bloqueada(r), `TALLER ${permitido ? "entra a" : "no entra a"} ${p} (${r.status})`);
  }
  const menuTaller = (await taller.get("/panel")).html;
  ok(!menuTaller.includes('href="/panel/cotizaciones"') && !menuTaller.includes('href="/panel/usuarios"') && !menuTaller.includes('href="/panel/pagos"') && !menuTaller.includes('href="/panel/reportes"') && menuTaller.includes('href="/panel/taller"'), "Menú de TALLER solo muestra sus secciones (sin pagos ni reportes)");
  const pedidosTaller = (await taller.get("/panel/pedidos")).html;
  ok(!pedidosTaller.includes("S/") , "TALLER no ve precios ni saldos en la lista de pedidos");

  // RNF-06: API de reportes y descargas.
  for (const [quien, ses, esperado] of [["ADMIN", admin, 200], ["ATENCION", atencion, 403], ["TALLER", taller, 403]])
    for (const ruta of ["/api/excel/reportes", "/api/pdf/reporte"]) {
      const r = await ses.get(ruta);
      ok(r.status === esperado, `${quien} ${ruta} → ${r.status} (esperado ${esperado})`);
    }
  ok((await fetch(base + "/api/excel/reportes")).status === 401, "Descarga de reportes sin sesión → 401");


  const apiTaller = await taller.get("/api/panel/solicitudes-cotizacion");
  ok(apiTaller.status === 403, "API de solicitudes rechaza a TALLER (403)");

  // RNF-07: tras el tiempo de inactividad la sesión vence y el panel redirige al login.
  const antes = await admin.get("/panel");
  ok(antes.status === 200, "La sesión sigue activa mientras hay uso");
  // Auth.js admite 15 s de tolerancia de reloj al validar el vencimiento del token.
  await delay((SESION + 18) * 1000);
  const despues = await admin.get("/panel/pedidos");
  ok(despues.status === 307 && despues.location.includes("/login"), `Tras ${SESION} s sin uso, /panel redirige al login (${despues.status})`);
} finally {
  app.kill();
  await delay(500);
  await socket.stop();
  await db.close();
  const errores = stderr.split("\n").filter((l) => /error/i.test(l)).slice(0, 15);
  if (errores.length) console.log("stderr del servidor:\n" + errores.join("\n"));
  console.log(fallos ? `\n${fallos} FALLA(S)` : "\nTodo OK");
  process.exit(fallos ? 1 : 0);
}
