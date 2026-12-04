// Panel del personal: conserva el navbar público y monta el panel debajo.
// El marco (menú y barra) se muestra al instante con esqueletos; la sesión y los
// contadores llegan por streaming. En la navegación entre secciones el layout no
// se vuelve a renderizar: solo cambia la página (cada una con su loading.tsx).
import { cache, Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import "@/features/sitio/home.css";
import "@/features/admin/admin.css";
import { SiteHeader } from "@/components/layout/publico/site-header";
import { AdminSidebar } from "@/features/admin/components/admin-sidebar";
import { UserBar } from "@/features/admin/components/user-bar";
import { ModoOscuroBoton } from "@/features/admin/components/modo-oscuro";
import { SesionInactividad } from "@/features/auth/components/sesion-inactividad";
import { EsqueletoBarraUsuario, EsqueletoLateral } from "@/features/admin/components/esqueletos";
import { exigirPersonal } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { ETIQUETA_ROL, puede } from "@/config/permissions";
import { contarPorVencer } from "@/features/pedidos/servicio";
import { MINUTOS_INACTIVIDAD } from "@/lib/auth/config";

export const metadata: Metadata = {
  title: "Panel | Reycal",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="rc-site ad-tema">
      <SiteHeader
        extra={<ModoOscuroBoton />}
        busqueda={{
          action: "/panel/pedidos",
          name: "cliente",
          placeholder: "Buscar pedido por cliente o N.°…",
          etiqueta: "Buscar pedidos por cliente o número",
        }}
      />
      <div className="ad-shell">
        <Suspense fallback={<EsqueletoLateral />}>
          <Lateral />
        </Suspense>
        <div className="ad-main">
          <Suspense fallback={<EsqueletoBarraUsuario />}>
            <Barra />
          </Suspense>
          {children}
        </div>
      </div>
      <SesionInactividad minutos={MINUTOS_INACTIVIDAD} />
    </div>
  );
}

// Compartido entre el menú y la barra en la misma petición.
const contadores = cache(async (rol: Parameters<typeof puede>[0]) => {
  const [solicitudesNuevas, porVencer] = await Promise.all([
    puede(rol, "solicitudes") ? prisma.solicitudCotizacion.count({ where: { estado: "NUEVA" } }) : 0,
    contarPorVencer(prisma),
  ]);
  return { solicitudesNuevas, porVencer };
});

async function Lateral() {
  const user = await exigirPersonal();
  const c = await contadores(user.rol);
  return <AdminSidebar rol={user.rol} solicitudesNuevas={c.solicitudesNuevas} porVencer={c.porVencer} />;
}

async function Barra() {
  const user = await exigirPersonal();
  const c = await contadores(user.rol);
  return <UserBar nombre={user.nombre} rol={ETIQUETA_ROL[user.rol]} porVencer={c.porVencer} />;
}
