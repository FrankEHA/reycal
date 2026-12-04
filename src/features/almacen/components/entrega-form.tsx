// Registro de entrega (RF-08): pide quién recoge; solo con saldo 0 (configurable).
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PackageCheck } from "lucide-react";
import { Dialogo } from "@/features/admin/components/dialogo";
import { Mensajes } from "@/features/usuarios/components/usuario-form";
import { registrarEntregaAction } from "../actions";

export function RegistrarEntrega({
  pedidoId,
  numero,
  habilitado,
  compacto = false,
}: {
  pedidoId: number;
  numero: string;
  habilitado: boolean;
  compacto?: boolean;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);

  if (!habilitado)
    return (
      <span className="ad-entrega-bloqueada">
        <button type="button" className="ad-btn ad-btn-sm" disabled title="Requiere pago del saldo">
          <PackageCheck size={14} /> {compacto ? "Entregar" : "Registrar entrega"}
        </button>
        <small>
          Requiere pago del saldo ·{" "}
          <Link href={`/panel/pedidos/${pedidoId}#pagos`} className="ad-link">
            Registrar pago
          </Link>
        </small>
      </span>
    );

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setEnviando(true);
    setErrores([]);
    const r = await registrarEntregaAction(pedidoId, {
      recibidoPor: String(f.get("recibidoPor") ?? ""),
      dniRecibe: String(f.get("dniRecibe") ?? ""),
      observacion: String(f.get("observacion") ?? ""),
    });
    setEnviando(false);
    if (!r.ok) return setErrores(r.errores.length ? r.errores : [r.error]);
    setAbierto(false);
    router.refresh();
  }

  return (
    <>
      <button type="button" className="ad-btn ad-btn-sm ad-btn-primary" onClick={() => setAbierto(true)}>
        <PackageCheck size={14} /> {compacto ? "Entregar" : "Registrar entrega"}
      </button>
      <Dialogo titulo={`Registrar entrega del pedido #${numero}`} abierto={abierto} onCerrar={() => setAbierto(false)}>
        <form className="ad-form" onSubmit={guardar}>
          <div className="ad-form-grid">
            <label>
              Quién recoge (nombre)
              <input name="recibidoPor" required minLength={3} maxLength={120} />
            </label>
            <label>
              DNI (opcional)
              <input name="dniRecibe" inputMode="numeric" pattern="\d{8}" maxLength={8} title="8 dígitos" />
            </label>
          </div>
          <label>
            Observación (opcional)
            <textarea name="observacion" rows={2} maxLength={500} />
          </label>
          <Mensajes errores={errores} />
          <div className="ad-form-actions">
            <button type="button" className="ad-btn" onClick={() => setAbierto(false)}>
              Cancelar
            </button>
            <button type="submit" className="ad-btn ad-btn-primary" disabled={enviando}>
              <PackageCheck size={16} /> {enviando ? "Registrando…" : "Confirmar entrega"}
            </button>
          </div>
        </form>
      </Dialogo>
    </>
  );
}
