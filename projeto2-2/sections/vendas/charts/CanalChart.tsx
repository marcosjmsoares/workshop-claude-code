"use client";
// Receita por canal (cor fixa por canal). Dono: T2-vendas.
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { Legend } from "@/components/ui";
import { AXIS, BAR_RADIUS_V, CANAL_COLOR, CHART_HEIGHT, GRID } from "@/lib/design";
import { CANAL_LABEL, fmtBRL, fmtBRLCompact } from "@/lib/format";

export type CanalPonto = { canal: string; receita: number };

export function CanalChart({ data }: { data: CanalPonto[] }) {
  const rows = data.map((d) => ({ ...d, rotulo: CANAL_LABEL[d.canal] ?? d.canal }));
  return (
    <div>
      <Legend items={rows.map((d) => ({ label: d.rotulo, color: CANAL_COLOR[d.canal] }))} />
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="rotulo" {...AXIS} />
          <YAxis {...AXIS} tickFormatter={fmtBRLCompact} width={72} />
          <Tooltip content={<ChartTooltip format={fmtBRL} />} cursor={{ fill: "var(--grid)", opacity: 0.4 }} />
          <Bar name="Receita" dataKey="receita" radius={BAR_RADIUS_V} maxBarSize={40}>
            {rows.map((d) => (
              <Cell key={d.canal} fill={CANAL_COLOR[d.canal]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
