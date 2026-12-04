// Tarjetas de total, pagado y saldo con barra de avance (RF-06).
import { Banknote, CircleCheck, Wallet } from "lucide-react";
import { soles } from "@/lib/format";
import { Barra, Kpi, Nota } from "@/features/admin/components/ui";

export function ResumenSaldo({
  total,
  pagado,
  saldo,
  porcentaje,
}: {
  total: number;
  pagado: number;
  saldo: number;
  porcentaje: number;
}) {
  return (
    <>
      <section className="ad-kpis ad-kpis-3" aria-label="Resumen de pagos">
        <Kpi titulo="Total del pedido" valor={soles(total)} Icon={Banknote} tono="gray" />
        <Kpi titulo="Pagado" valor={soles(pagado)} Icon={CircleCheck} tono="green">
          <Nota>{porcentaje} % del total</Nota>
        </Kpi>
        <Kpi titulo="Saldo" valor={soles(Math.max(saldo, 0))} Icon={Wallet} tono={saldo > 0 ? "red" : "green"}>
          <Nota>{saldo > 0 ? "Pendiente de cobro" : "Pedido pagado"}</Nota>
        </Kpi>
      </section>
      <div className="ad-avance" aria-label={`Avance de pago: ${porcentaje} %`}>
        <Barra valor={porcentaje} color={saldo > 0 ? "#f97316" : "#16a34a"} />
        <span>{porcentaje} % pagado</span>
      </div>
    </>
  );
}

export function EstadoPagoBadge({ estado }: { estado: "PENDIENTE" | "PAGADO" }) {
  return (
    <span className={`ad-status ${estado === "PAGADO" ? "ad-st-green" : "ad-st-orange"}`}>
      {estado === "PAGADO" ? "Pagado" : "Pendiente"}
    </span>
  );
}
