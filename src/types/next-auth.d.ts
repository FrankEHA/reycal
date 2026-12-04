// La sesión representa solo al personal (ADMIN, ATENCION o TALLER), nunca a clientes.
import type { DefaultSession } from "next-auth";
declare module "next-auth" {
  interface Session {
    user: { id: string; rol: "ADMIN" | "ATENCION" | "TALLER" } & DefaultSession["user"];
  }
  interface User {
    rol: "ADMIN" | "ATENCION" | "TALLER";
  }
}
declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    rol?: "ADMIN" | "ATENCION" | "TALLER";
  }
}
