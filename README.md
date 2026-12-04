<!-- Documentación del esqueleto y organización de Reycal. -->
# Reycal

Sistema web de gestión de pedidos para una mype textil de Huancayo, Perú. Permitirá gestionar prendas confeccionadas y personalizadas para clientes individuales, colegios y equipos deportivos.

El sitio público (catálogo con precio "desde" y formulario "Cotizar") y el **panel del personal** en `/panel` están operativos. El panel implementa los **sprints 1 y 2**: usuarios y roles, clientes, pedidos con tallas o medidas (incluida la carga desde Excel), búsqueda de pedidos, lista de precios, descuento por volumen, cotizaciones, conversión en pedido, tablero de estados y alerta de vencimiento. Pagos, almacén y reportes se muestran como vista previa con datos de ejemplo (sprints posteriores).

## Stack instalado

Next.js 16 (App Router, `cacheComponents`), React, TypeScript y Tailwind CSS; Prisma 7 y PostgreSQL; Auth.js v5, bcryptjs, Zod, SheetJS (`xlsx`), lucide-react. Pruebas con `node:test` + `tsx` y PostgreSQL en memoria (PGlite) para integración.

## Desarrollo local

1. Copiar `.env.example` a `.env` (si no existe) y completar `DATABASE_URL` (PostgreSQL o Neon) y `AUTH_SECRET` (una cadena aleatoria de 32 o más caracteres).
2. Aplicar migraciones: `npm run db:migrate`.
3. Cargar datos de ejemplo: `npm run db:seed` (idempotente; no se ejecuta con `NODE_ENV=production`).
4. `npm run dev` y abrir http://localhost:3000. El personal entra por http://localhost:3000/login (o el enlace "Acceso del personal" del pie de página).
5. Verificar con `npm run lint`, `npx tsc --noEmit` y `npm test`. En PowerShell con scripts bloqueados, usar `npm.cmd` y `npx.cmd`.
6. Producción: `npm run build` seguido de `npm start`.

### Usuarios de desarrollo (creados por el seed)

Solo para desarrollo local; están escritos en `prisma/seed.ts`. Cámbialos en cualquier entorno compartido.

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@reycal.pe | Admin-Reycal-2026 |
| Atención | atencion@reycal.pe | Atencion-Reycal-2026 |
| Taller | taller@reycal.pe | Taller-Reycal-2026 |

El seed también crea las prendas del catálogo público (mismo `slug`), "Polo cuello redondo", 7 materiales, una lista de precios de ejemplo (polo cuello redondo + jersey algodón = S/ 22,00), los descuentos 12 → 5 % y 50 → 10 %, vigencia de cotización de 7 días y el cliente institucional "Club Deportivo Huancayo Juniors". Para crear personal real sin contraseñas de ejemplo: `npm run personal:crear`.

### Pruebas

| Comando | Qué ejecuta |
|---|---|
| `npm test` | Unitarias + integración (no necesita base de datos: usa PGlite en memoria con las migraciones reales) |
| `npm run test:unit` | Funciones puras: `generarNumero`, `resumirTallas`, `validarPedido`, `calcularCotizacion`, `estaVencida`, `estaPorVencer`, permisos, Excel |
| `npm run test:integracion` | Servicios contra la base: crear pedido con tallas e historial, 403 de TALLER, conversión de cotización, transiciones de estado, DNI/RUC duplicado, último administrador y búsqueda con 5 000 pedidos |
| `npm run test:panel:e2e` | Tras `npm run build`: levanta la app con PGlite + seed y recorre pantallas y permisos por rol |
| `npm run test:cotizaciones:e2e` | Tras `npm run build`: flujo del formulario público de solicitudes |

`npm run excel:ejemplo` regenera `tests/fixtures/tallas_35_personas.xlsx` (35 personas: S 8, M 14, L 9, XL 4) para la prueba manual de carga de tallas. La plantilla vacía se descarga desde el formulario del pedido (`/api/excel/plantilla-tallas`, archivo `plantilla_tallas.xlsx`).

## Panel del personal (sprints 1 y 2)

| Acción | ADMIN | ATENCION | TALLER |
|---|---|---|---|
| Usuarios, lista de precios, descuentos y configuración | ✔ | ✘ | ✘ |
| Clientes: registrar, consultar, editar | ✔ | ✔ | ✘ |
| Pedidos: crear y editar | ✔ | ✔ | ✘ |
| Pedidos: ver y buscar | ✔ | ✔ | ✔ (sin precios) |
| Cotizaciones y solicitudes web | ✔ | ✔ | ✘ |
| Cambiar estado de confección | ✔ | ✘ | ✔ |

- Los permisos están en `src/config/permissions.ts` y se revisan en el servidor (servicios de `src/features/*/servicio.ts`); el menú solo los refleja. Sin sesión, `/panel` redirige a `/login`. `/admin` redirige a `/panel`.
- Reglas puras y probadas en `src/lib/pedidos/` (numeración, tallas, validación, estados y vencimiento) y `src/lib/cotizaciones/calculo.ts`. Montos en céntimos enteros en los cálculos y `Decimal(10,2)` en la base; fechas `dd/mm/aaaa` calculadas con `America/Lima` (`src/lib/fechas.ts`).
- El número de pedido se genera dentro de una transacción con un candado de PostgreSQL y restricción única: dos personas guardando a la vez reciben números distintos.
- Transiciones: Registrado → En confección → Control de calidad → En almacén, y Control de calidad → En confección (si no pasa). En almacén → Entregado queda deshabilitado ("Disponible en el sprint 3").
- "Por vencer": entrega en 3 días o menos (incluye hoy y atrasados) en Registrado, En confección o Control de calidad. Se resalta en rojo en lista, tablero e inicio.
- Las solicitudes del catálogo público y el estimado que ve el cliente usan la misma tabla de descuento por volumen que las cotizaciones.

## Interfaz de inicio

- Las pestañas del catálogo filtran los productos ilustrativos; las flechas cambian su orden. El banner es un carrusel Swiper de tres diapositivas completas con flechas, paginación, teclado, gestos táctiles, reproducción automática y pausa. Respeta la preferencia de movimiento reducido. Las categorías se despliegan en móvil y Temporada escolar está debajo del menú lateral.
- El formulario de búsqueda navega a la ruta existente de prendas con sus parámetros. Esa página y las rutas de destino continúan en construcción.
- Iniciar sesión en el encabezado abre un modal Radix con cierre por botón o Escape y manejo del foco. El formulario permite mostrar u ocultar la contraseña; el envío permanece deshabilitado hasta integrar Auth.js. El catálogo ya no contiene un formulario de acceso.
- El aviso superior anuncia la campaña navideña del 10 % con fecha de cierre absoluta (24 de diciembre de 2026 a las 23:59, Perú). Se puede cerrar con la X y desaparece al vencer; no reinicia el contador al recargar. Descuento y fecha se editan en `christmasCampaign`, dentro de `src/config/site.ts`. El aviso no aplica descuentos a operaciones del sistema.
- Los medios de pago (Yape, Plin, efectivo y transferencia) se muestran una sola vez, debajo de WhatsApp. Los logos locales y sus fuentes se documentan en `public/images/fuentes.md`.
- Configurar `whatsappNumber` con el número real (solo dígitos, incluido 51) en `src/config/site.ts`. Mientras esté vacío, los botones de cotización llevan a contacto; no se usa un teléfono ficticio.
- Los datos ilustrativos están en `src/features/sitio/catalogo.ts`. Las fotos se almacenan en `public/images/prendas` y `public/images/galeria`; sus fuentes y licencias están en `public/images/fuentes.md`. No representan trabajos reales de Reycal.
- `src/features/sitio/home.css` usa clases con prefijo `rc-`, compatibles con el cargador CSS existente y separadas de los estilos de panel y cuenta. No se modifica la hoja global ni los componentes UI de shadcn.
- La imagen de referencia del diseño no estaba incluida en el adjunto disponible. La implementación sigue la especificación textual; las fotografías son aproximaciones temporales.

## Organización

- `src/app/(publico)`: inicio, prendas, personalización, colegios y equipos, galería, contacto, privacidad y seguimiento por código. Los grupos entre paréntesis no forman parte de la URL.
- `src/app/(auth)`: login único, registro y recuperación. La futura redirección según rol se implementará con Auth.js.
- `src/app/panel`: área del personal ADMIN, ATENCION y TALLER.
- `src/app/mi-cuenta`: portal del CLIENTE.
- `src/app/api`: autenticación, PDF, Excel y uploads; respuestas provisionales 501.
- `src/features`: módulos independientes con componentes, consultas, validaciones, tipos y server actions según corresponda. Los comentarios indican RF y RN cuando aplican.
- `src/components`: UI de shadcn conservada, layouts compartidos, componentes comunes y futuro proveedor de sesión y notificaciones.
- `src/lib`: utilidades transversales e integraciones pendientes de Prisma, Auth.js, PDF, Excel, almacenamiento, auditoría y WhatsApp.
- `src/config`, `src/hooks` y `src/types`: futura configuración, hooks y ampliación de tipos de sesión.
- `src/proxy.ts`: entrada válida de Next.js 16, preparada para futura protección de rutas.
- `prisma`: esquema, migraciones y seed de desarrollo.
- `public/images`: marca, prendas y galería; `tests/unit`, `tests/integracion` y `tests/e2e`: pruebas.

El código original se trasladó a `src/` conservando componentes, estilos, utilidades y fuentes. El alias `@/*` apunta a `./src/*` y shadcn usa `src/app/globals.css`.

## Árbol completo

```text
src/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   │   └── page.tsx
│   │   ├── recuperar-contrasena/
│   │   │   └── page.tsx
│   │   ├── registro/
│   │   │   └── page.tsx
│   │   └── layout.tsx
│   ├── (publico)/
│   │   ├── colegios-y-equipos/
│   │   │   └── page.tsx
│   │   ├── contacto/
│   │   │   └── page.tsx
│   │   ├── galeria/
│   │   │   └── page.tsx
│   │   ├── personalizacion/
│   │   │   └── page.tsx
│   │   ├── prendas/
│   │   │   ├── [slug]/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── privacidad/
│   │   │   └── page.tsx
│   │   ├── seguimiento/
│   │   │   ├── [codigo]/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── api/
│   │   ├── auth/
│   │   │   └── [...nextauth]/
│   │   │       └── route.ts
│   │   ├── excel/
│   │   │   ├── plantilla-tallas/
│   │   │   │   └── route.ts
│   │   │   └── reportes/
│   │   │       └── route.ts
│   │   ├── pdf/
│   │   │   ├── cotizacion/
│   │   │   │   └── [id]/
│   │   │   │       └── route.ts
│   │   │   ├── orden-trabajo/
│   │   │   │   └── [id]/
│   │   │   │       └── route.ts
│   │   │   └── recibo/
│   │   │       └── [id]/
│   │   │           └── route.ts
│   │   └── uploads/
│   │       └── route.ts
│   ├── mi-cuenta/
│   │   ├── cotizaciones/
│   │   │   └── page.tsx
│   │   ├── pagos/
│   │   │   └── page.tsx
│   │   ├── pedidos/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── perfil/
│   │   │   └── page.tsx
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── panel/
│   │   ├── almacen/
│   │   │   └── page.tsx
│   │   ├── bitacora/
│   │   │   └── page.tsx
│   │   ├── catalogo/
│   │   │   ├── descuentos/
│   │   │   │   └── page.tsx
│   │   │   ├── materiales/
│   │   │   │   └── page.tsx
│   │   │   ├── personalizaciones/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── clientes/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx
│   │   │   ├── nuevo/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── configuracion/
│   │   │   └── page.tsx
│   │   ├── cotizaciones/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx
│   │   │   ├── nueva/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── galeria/
│   │   │   └── page.tsx
│   │   ├── notificaciones/
│   │   │   └── page.tsx
│   │   ├── pagos/
│   │   │   ├── caja/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── pedidos/
│   │   │   ├── [id]/
│   │   │   │   ├── editar/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── page.tsx
│   │   │   ├── nuevo/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── reportes/
│   │   │   └── page.tsx
│   │   ├── taller/
│   │   │   ├── calendario/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── usuarios/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx
│   │   │   ├── nuevo/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── favicon.ico
│   ├── globals.css
│   ├── layout.tsx
│   └── not-found.tsx
├── components/
│   ├── layout/
│   │   ├── auth/
│   │   │   └── auth-side-panel.tsx
│   │   ├── cuenta/
│   │   │   └── cuenta-nav.tsx
│   │   ├── panel/
│   │   │   ├── panel-sidebar.tsx
│   │   │   ├── panel-topbar.tsx
│   │   │   └── user-menu.tsx
│   │   └── publico/
│   │       ├── site-footer.tsx
│   │       ├── site-header.tsx
│   │       ├── site-nav.tsx
│   │       └── site-topbar.tsx
│   ├── providers/
│   │   └── app-providers.tsx
│   ├── shared/
│   │   ├── confirm-dialog.tsx
│   │   ├── data-table.tsx
│   │   ├── empty-state.tsx
│   │   ├── logo.tsx
│   │   ├── money.tsx
│   │   ├── page-header.tsx
│   │   ├── search-input.tsx
│   │   ├── stat-card.tsx
│   │   └── status-badge.tsx
│   └── ui/
│       ├── avatar.tsx
│       ├── badge.tsx
│       ├── button.tsx
│       ├── card.tsx
│       ├── checkbox.tsx
│       ├── dialog.tsx
│       ├── dropdown-menu.tsx
│       ├── input.tsx
│       ├── label.tsx
│       ├── select.tsx
│       ├── separator.tsx
│       ├── sheet.tsx
│       ├── skeleton.tsx
│       ├── sonner.tsx
│       ├── table.tsx
│       ├── tabs.tsx
│       ├── textarea.tsx
│       └── tooltip.tsx
├── config/
│   ├── constants.ts
│   ├── navigation.ts
│   ├── permissions.ts
│   └── site.ts
├── features/
│   ├── almacen/
│   │   ├── components/
│   │   │   ├── almacen-table.tsx
│   │   │   ├── aviso-whatsapp-button.tsx
│   │   │   └── entrega-form.tsx
│   │   ├── actions.ts
│   │   ├── queries.ts
│   │   ├── schemas.ts
│   │   └── types.ts
│   ├── auth/
│   │   ├── components/
│   │   │   ├── login-form.tsx
│   │   │   ├── recover-password-form.tsx
│   │   │   └── register-form.tsx
│   │   ├── actions.ts
│   │   └── schemas.ts
│   ├── bitacora/
│   │   ├── components/
│   │   │   └── bitacora-table.tsx
│   │   └── queries.ts
│   ├── catalogo/
│   │   ├── components/
│   │   │   ├── descuentos-form.tsx
│   │   │   ├── materiales-table.tsx
│   │   │   ├── personalizaciones-table.tsx
│   │   │   ├── prenda-form.tsx
│   │   │   └── prendas-table.tsx
│   │   ├── actions.ts
│   │   ├── queries.ts
│   │   ├── schemas.ts
│   │   └── types.ts
│   ├── clientes/
│   │   ├── components/
│   │   │   ├── cliente-detalle.tsx
│   │   │   ├── cliente-form.tsx
│   │   │   ├── clientes-table.tsx
│   │   │   └── medidas-cliente.tsx
│   │   ├── actions.ts
│   │   ├── queries.ts
│   │   ├── schemas.ts
│   │   └── types.ts
│   ├── configuracion/
│   │   ├── components/
│   │   │   └── configuracion-form.tsx
│   │   ├── actions.ts
│   │   ├── queries.ts
│   │   └── schemas.ts
│   ├── cotizaciones/
│   │   ├── components/
│   │   │   ├── cotizacion-detalle.tsx
│   │   │   ├── cotizacion-form.tsx
│   │   │   └── cotizaciones-table.tsx
│   │   ├── pdf/
│   │   │   └── cotizacion-pdf.tsx
│   │   ├── actions.ts
│   │   ├── pricing.ts
│   │   ├── queries.ts
│   │   ├── schemas.ts
│   │   └── types.ts
│   ├── dashboard/
│   │   ├── components/
│   │   │   ├── accesos-rapidos.tsx
│   │   │   ├── admin-dashboard.tsx
│   │   │   ├── atencion-dashboard.tsx
│   │   │   └── taller-dashboard.tsx
│   │   └── queries.ts
│   ├── galeria/
│   │   ├── components/
│   │   │   ├── galeria-admin.tsx
│   │   │   └── galeria-grid.tsx
│   │   ├── actions.ts
│   │   ├── queries.ts
│   │   └── schemas.ts
│   ├── mi-cuenta/
│   │   ├── components/
│   │   │   ├── mis-pedidos-list.tsx
│   │   │   └── perfil-form.tsx
│   │   ├── actions.ts
│   │   ├── queries.ts
│   │   └── schemas.ts
│   ├── notificaciones/
│   │   ├── components/
│   │   │   ├── notificaciones-list.tsx
│   │   │   └── notification-bell.tsx
│   │   ├── actions.ts
│   │   ├── alerts.ts
│   │   ├── queries.ts
│   │   └── types.ts
│   ├── pagos/
│   │   ├── components/
│   │   │   ├── cierre-caja.tsx
│   │   │   ├── pago-form.tsx
│   │   │   ├── pagos-table.tsx
│   │   │   └── resumen-saldo.tsx
│   │   ├── pdf/
│   │   │   └── recibo-pdf.tsx
│   │   ├── actions.ts
│   │   ├── queries.ts
│   │   ├── rules.ts
│   │   ├── schemas.ts
│   │   └── types.ts
│   ├── pedidos/
│   │   ├── components/
│   │   │   ├── medidas-form.tsx
│   │   │   ├── pedido-detalle.tsx
│   │   │   ├── pedido-form.tsx
│   │   │   ├── pedido-timeline.tsx
│   │   │   ├── pedidos-table.tsx
│   │   │   ├── tallas-import.tsx
│   │   │   └── tallas-table.tsx
│   │   ├── pdf/
│   │   │   └── orden-trabajo-pdf.tsx
│   │   ├── actions.ts
│   │   ├── queries.ts
│   │   ├── schemas.ts
│   │   └── types.ts
│   ├── produccion/
│   │   ├── components/
│   │   │   ├── calendario-entregas.tsx
│   │   │   ├── kanban-board.tsx
│   │   │   ├── kanban-column.tsx
│   │   │   ├── pedido-card.tsx
│   │   │   └── vista-taller-movil.tsx
│   │   ├── actions.ts
│   │   ├── queries.ts
│   │   ├── stages.ts
│   │   └── types.ts
│   ├── reportes/
│   │   ├── components/
│   │   │   ├── ingresos-chart.tsx
│   │   │   ├── kpi-cards.tsx
│   │   │   ├── pedidos-por-etapa-chart.tsx
│   │   │   └── reportes-filtros.tsx
│   │   ├── queries.ts
│   │   └── types.ts
│   ├── seguimiento/
│   │   ├── components/
│   │   │   ├── seguimiento-estado.tsx
│   │   │   └── seguimiento-form.tsx
│   │   ├── queries.ts
│   │   └── schemas.ts
│   ├── sitio/
│   │   ├── components/
│   │   │   ├── categorias-circulos.tsx
│   │   │   ├── cta-whatsapp.tsx
│   │   │   ├── features-strip.tsx
│   │   │   ├── hero.tsx
│   │   │   ├── metodos-pago.tsx
│   │   │   ├── prendas-destacadas.tsx
│   │   │   ├── promo-banners.tsx
│   │   │   └── trabajos-recientes.tsx
│   │   ├── catalogo.ts
│   │   ├── home.css
│   │   └── queries.ts
│   └── usuarios/
│       ├── components/
│       │   ├── usuario-form.tsx
│       │   └── usuarios-table.tsx
│       ├── actions.ts
│       ├── queries.ts
│       ├── schemas.ts
│       └── types.ts
├── hooks/
│   └── use-debounce.ts
├── lib/
│   ├── auth/
│   │   ├── auth.config.ts
│   │   ├── auth.ts
│   │   ├── password.ts
│   │   └── session.ts
│   ├── excel/
│   │   ├── exportar-excel.ts
│   │   └── importar-tallas.ts
│   ├── pdf/
│   │   └── estilos-pdf.ts
│   ├── storage/
│   │   └── upload.ts
│   ├── audit.ts
│   ├── format.ts
│   ├── prisma.ts
│   ├── utils.ts
│   └── whatsapp.ts
├── types/
│   └── next-auth.d.ts
└── proxy.ts

prisma/
├── schema.prisma
└── seed.ts

public/
└── images/
    ├── galeria/
    │   ├── .gitkeep
    │   ├── a-la-medida.jpg
    │   ├── casacas.jpg
    │   ├── colegio.jpg
    │   ├── empresa.jpg
    │   ├── equipo-futbol.jpg
    │   └── voley.jpg
    ├── marca/
    │   ├── .gitkeep
    │   ├── plin.png
    │   └── yape.png
    ├── prendas/
    │   ├── .gitkeep
    │   ├── bordado.jpg
    │   ├── buzo-azul.jpg
    │   ├── buzo-escolar.jpg
    │   ├── camiseta-futbol.jpg
    │   ├── casaca-cortaviento.jpg
    │   ├── conjunto-futbol.jpg
    │   ├── conjunto-verde.jpg
    │   ├── polo-deportivo.jpg
    │   ├── polo-pique.jpg
    │   ├── prendas-apiladas.jpg
    │   ├── short-deportivo.jpg
    │   └── terno.jpg
    ├── fuentes.md
    └── logo-reycal.png

tests/
├── e2e/
│   └── .gitkeep
└── unit/
    └── .gitkeep
```

## Pendientes sugeridos

- Implementar autenticación, protección por rol y redirección tras el login antes de usar datos reales.
- Acordar modelos, migraciones y ubicación del cliente generado: el esquema actual apunta a `../lib/generated/prisma` y se conserva sin cambios.
- Definir la estrategia de pruebas y de almacenamiento de archivos.
- Permitir versionar `.env.example` si se desea: la regla existente `.env*` de `.gitignore` también lo ignora.
