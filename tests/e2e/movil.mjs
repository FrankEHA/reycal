// Pruebas de sistema en navegador (Playwright, Chromium) a 360 px de ancho:
//  · RNF-04: sin desplazamiento horizontal de la página y botones usables con el dedo.
//  · RNF-06: opciones del menú visibles por rol.
//  · Meta de navegación: esqueleto inmediato y contenido completo al hacer clic en el menú.
// Requiere la app corriendo (npm run build && npm start) con el seed cargado.
// Uso: node tests/e2e/movil.mjs [http://localhost:3000]
// (iniciar la app con TRUST_PROXY_HEADERS=true para no agotar el límite de intentos de acceso)
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const BASE = process.argv[2] || "http://localhost:3000";
const CAPTURAS = "tests/e2e/capturas";
const ROLES = {
  ADMIN: { email: "admin@reycal.pe", password: "Admin-Reycal-2026" },
  ATENCION: { email: "atencion@reycal.pe", password: "Atencion-Reycal-2026" },
  TALLER: { email: "taller@reycal.pe", password: "Taller-Reycal-2026" },
};
const MENU_ESPERADO = {
  ADMIN: ["Inicio", "Pedidos", "Cotizaciones", "Solicitudes web", "Clientes", "Taller", "Pagos y caja", "Almacén y entregas", "Reportes", "Catálogo y precios", "Usuarios", "Configuración"],
  ATENCION: ["Inicio", "Pedidos", "Cotizaciones", "Solicitudes web", "Clientes", "Taller", "Pagos y caja", "Almacén y entregas"],
  TALLER: ["Inicio", "Pedidos", "Taller"],
};

let fallos = 0;
const ok = (c, m) => {
  console.log(`${c ? "OK  " : "FALLA"} ${m}`);
  if (!c) fallos++;
};

await mkdir(CAPTURAS, { recursive: true });
const navegador = await chromium.launch();
const tiempos = [];
try {
  for (const [rol, cred] of Object.entries(ROLES)) {
    // IP de prueba distinta por rol: con TRUST_PROXY_HEADERS=true el límite de intentos de
    // acceso no se comparte entre las pruebas (sin esa variable el encabezado se ignora).
    const ctx = await navegador.newContext({
      viewport: { width: 360, height: 760 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
      extraHTTPHeaders: { "x-forwarded-for": `198.51.100.${10 + Object.keys(ROLES).indexOf(rol)}` },
    });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/login`);
    await page.fill("#staff-email", cred.email);
    await page.fill("#staff-password", cred.password);
    await Promise.all([page.waitForURL(/\/panel/), page.click("button[type=submit]")]);
    await page.waitForSelector(".ad-sidebar nav a");

    // RNF-06: el menú muestra exactamente las opciones del rol.
    const menu = await page.$$eval(".ad-sidebar nav a span:first-of-type", (els) => els.map((e) => e.textContent?.trim()));
    ok(JSON.stringify(menu) === JSON.stringify(MENU_ESPERADO[rol]), `${rol}: menú ${menu.join(", ")}`);

    for (const nombre of MENU_ESPERADO[rol]) {
      const enlace = page.locator(".ad-sidebar nav a", { hasText: nombre }).first();
      const href = await enlace.getAttribute("href");
      const t0 = Date.now();
      await enlace.click();
      // Esqueleto o contenido nuevo: lo primero que cambia en pantalla.
      await page.waitForFunction(
        (h) => location.pathname === h || document.querySelector(".ad-main [role=status]") !== null,
        href,
        { timeout: 10_000 },
      );
      const tVisible = Date.now() - t0;
      await page.waitForURL((u) => u.pathname === href, { timeout: 15_000 });
      await page.waitForFunction(() => !document.querySelector(".ad-main [role=status][aria-label=Cargando]") && document.querySelector(".ad-page-head h1"), null, { timeout: 15_000 });
      const tCompleto = Date.now() - t0;
      tiempos.push({ rol, pantalla: href, tVisible, tCompleto });

      // RNF-04: sin desplazamiento horizontal de la página.
      const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
      ok(ancho <= 360, `${rol} ${href}: ancho de página ${ancho}px (≤ 360)`);
      // Botones e íconos táctiles de al menos 36 px de alto.
      const chicos = await page.$$eval(".ad-main .ad-btn, .ad-main .ad-icon-btn", (els) =>
        els.filter((e) => e.offsetParent !== null && e.getBoundingClientRect().height < 36).map((e) => e.textContent?.trim().slice(0, 20)),
      );
      ok(chicos.length === 0, `${rol} ${href}: botones ≥ 36 px${chicos.length ? ` (chicos: ${chicos.join(" | ")})` : ""}`);
      await page.screenshot({ path: `${CAPTURAS}/${rol.toLowerCase()}${href.replaceAll("/", "_")}.png`, fullPage: true });
    }
    await ctx.close();
  }
} finally {
  await navegador.close();
}

console.log("\nNavegación desde el menú a 360 px (ms):");
console.table(tiempos);
const max = Math.max(...tiempos.map((t) => t.tCompleto));
console.log(`Máximo contenido completo: ${max} ms · capturas en ${CAPTURAS}/`);
console.log(fallos ? `\n${fallos} FALLA(S)` : "\nTodo OK");
process.exit(fallos ? 1 : 0);
