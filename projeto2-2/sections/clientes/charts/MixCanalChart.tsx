"use client";
// Histograma: quantos clientes em cada faixa de participação do e-commerce no próprio gasto.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { AXIS, BAR_RADIUS_V, CANAL_COLOR, CHART_HEIGHT, GRID } from "@/lib/design";
import { fmtInt } from "@/lib/format";

export function MixCanalChart({ data }: { data: { faixa: string; clientes: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
        <CartesianGrid {...GRID} />
        <XAxis
          {...AXIS}
          dataKey="faixa"
          interval={0}
          height={44}
          angle={-35}
          textAnchor="end"
          tickFormatter={(f: string) => f.replace("%", "")}
        />
        <YAxis {...AXIS} allowDecimals={false} width={36} />
        <Tooltip
          cursor={{ fill: "var(--grid)", opacity: 0.4 }}
          content={<ChartTooltip format={(v) => `${fmtInt(v)} clientes`} labelFormat={(l) => `${l} do gasto no e-commerce`} />}
        />
        <Bar dataKey="clientes" name="Clientes" fill={CANAL_COLOR.ecommerce} radius={BAR_RADIUS_V} maxBarSize={40} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
