// Pedidos del periodo por estado (barras). Una sola serie: un solo color, sin leyenda.
"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function PedidosPorEtapaChart({ datos }: { datos: { etapa: string; completo: string; pedidos: number }[] }) {
  return (
    <div className="ad-chart" role="img" aria-label="Gráfico de barras de pedidos por estado">
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={datos} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid vertical={false} stroke="var(--ad-line)" />
          <XAxis dataKey="etapa" tick={{ fill: "var(--ad-muted)", fontSize: 12 }} axisLine={false} tickLine={false} interval={0} />
          <YAxis allowDecimals={false} tick={{ fill: "var(--ad-muted)", fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: "var(--ad-soft)" }}
            contentStyle={{ background: "var(--ad-card)", border: "1px solid var(--ad-line)", borderRadius: 10, color: "var(--ad-ink)" }}
            formatter={(v) => [`${v} pedido(s)`, "Pedidos"]}
            labelFormatter={(_, p) => p?.[0]?.payload?.completo ?? ""}
          />
          <Bar dataKey="pedidos" fill="#16a34a" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
