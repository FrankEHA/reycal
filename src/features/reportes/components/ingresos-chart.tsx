// Ingresos cobrados por semana (línea). Una sola serie; tooltip con el monto exacto.
"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const formato = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", minimumFractionDigits: 2 });

export function IngresosChart({ datos }: { datos: { semana: string; soles: number }[] }) {
  return (
    <div className="ad-chart" role="img" aria-label="Gráfico de líneas de ingresos por semana">
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={datos} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
          <CartesianGrid vertical={false} stroke="var(--ad-line)" />
          <XAxis dataKey="semana" tick={{ fill: "var(--ad-muted)", fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fill: "var(--ad-muted)", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            width={64}
            tickFormatter={(v: number) => `S/ ${v >= 1000 ? `${Math.round(v / 100) / 10}k` : v}`}
          />
          <Tooltip
            contentStyle={{ background: "var(--ad-card)", border: "1px solid var(--ad-line)", borderRadius: 10, color: "var(--ad-ink)" }}
            labelFormatter={(l) => `Semana del ${l}`}
            formatter={(v) => [formato.format(Number(v)), "Ingresos"]}
          />
          <Line type="monotone" dataKey="soles" stroke="#16a34a" strokeWidth={2} dot={{ r: 4, fill: "#16a34a" }} activeDot={{ r: 6 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
