"use client";
// Gasto médio por cliente na janela, por ano de cadastro (safra).
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { ACCENT, AXIS, BAR_RADIUS_V, CHART_HEIGHT, GRID } from "@/lib/design";
import { fmtBRL, fmtBRLCompact } from "@/lib/format";

export function SafraChart({ data }: { data: { safra: string; clientes: number; receitaPorCliente: number }[] }) {
  const rotulo = (l: string | number) => {
    const d = data.find((x) => x.safra === String(l));
    return d ? `Cadastro em ${d.safra} · ${d.clientes} clientes` : String(l);
  };
  return (
    <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
        <CartesianGrid {...GRID} />
        <XAxis {...AXIS} dataKey="safra" />
        <YAxis {...AXIS} tickFormatter={fmtBRLCompact} width={72} />
        <Tooltip cursor={{ fill: "var(--grid)", opacity: 0.4 }} content={<ChartTooltip format={fmtBRL} labelFormat={rotulo} />} />
        <Bar dataKey="receitaPorCliente" name="Receita por cliente" fill={ACCENT} radius={BAR_RADIUS_V} maxBarSize={40} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
