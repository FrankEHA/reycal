// Alta de cliente desde su página: al guardar abre la ficha del cliente.
"use client";

import { useRouter } from "next/navigation";
import { ClienteForm } from "./cliente-form";

export function NuevoCliente() {
  const router = useRouter();
  return (
    <ClienteForm onGuardado={(c) => c && router.push(`/panel/clientes/${c.id}?creado=1`)} />
  );
}
