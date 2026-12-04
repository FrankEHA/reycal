// Acceso exclusivo de personal existente, sin registro público ni contraseñas por defecto.
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clientIp, consumirLimite } from "@/lib/security/rate-limit";
import { esRol, type Rol } from "@/config/permissions";
import { SEGUNDOS_SESION } from "./config";

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});
export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET || process.env.BETTER_AUTH_SECRET,
  trustHost: true,
  pages: { signIn: "/login" },
  // RNF-07: la sesión vence tras 30 min sin uso. Cada petición al panel pasa por el
  // proxy, que renueva el token (vencimiento deslizante).
  session: { strategy: "jwt", maxAge: SEGUNDOS_SESION, updateAge: 0 },
  providers: [
    Credentials({
      credentials: { email: {}, password: { type: "password" } },
      async authorize(credentials, request) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;
        if (
          !(await consumirLimite("login", clientIp(request.headers), 10, 900))
        )
          return null;
        const user = await prisma.usuarioPersonal.findUnique({
          where: { email: parsed.data.email.toLowerCase().trim() },
        });
        // La comparación también se realiza cuando no existe la cuenta para reducir diferencias de tiempo.
        const valid = await compare(
          parsed.data.password,
          user?.passwordHash ??
            "$2b$12$kCejLkyvYZ0YOD.tLSaS3OIk6tCcE1mDLJaImLeE54Zew5bWSWczu",
        );
        if (
          !user?.activo ||
          !valid ||
          !esRol(user.rol)
        )
          return null;
        return {
          id: user.id,
          name: user.nombre,
          email: user.email,
          rol: user.rol,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.rol = user.rol;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.rol = token.rol as Rol;
      }
      return session;
    },
  },
});
