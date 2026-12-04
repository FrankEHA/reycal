// Primera barrera del panel; cada página, acción y API vuelve a validar el personal activo.
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { esRol } from "@/config/permissions";

export const proxy = auth((request) => {
  if (!request.auth?.user || !esRol(request.auth.user.rol))
    return NextResponse.redirect(new URL("/login", request.url));
  return NextResponse.next();
});

export const config = {
  // Las API privadas responden 401/403 por sí mismas en lugar de redirigir.
  matcher: ["/panel/:path*"],
};
