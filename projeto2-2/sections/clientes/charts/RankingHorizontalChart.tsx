"use client";
// Barras horizontais ranqueadas, uma cor só (ACCENT). Usado para estados e categoria preferida.
// Altura cresce com o nº de linhas (mín. CHART_HEIGHT) para manter rótulos legíveis.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { ACCENT, AXIS, BAR_RADIUS_H, CHART_HEIGHT, GRID } from "@/lib/design";
import { fmtBRL, fmtBRLCompact, fmtInt } from "@/lib/format";

type Formato = "brl" | "int";
const FMT: Record<Formato, { valor: (v: number) => string; eixo: (v: number) => string }> = {
  brl: { valor: fmtBRL, eixo: fmtBRLCompact },
  int: { valor: fmtInt, eixo: fmtInt },
};

export function RankingHorizontalChart({
  data,
  serie,
  formato,
  larguraRotulo = 48,
}: {
  data: { rotulo: string; valor: number }[];
  serie: string;
  formato: Formato;
  larguraRotulo?: number;
}) {
  const f = FMT[formato];
  const altura = Math.max(CHART_HEIGHT, data.length * 22 + 40);
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
        <CartesianGrid {...GRID} vertical horizontal={false} />
        <XAxis {...AXIS} type="number" tickFormatter={f.eixo} allowDecimals={false} />
        <YAxis {...AXIS} type="category" dataKey="rotulo" width={larguraRotulo} interval={0} />
        <Tooltip cursor={{ fill: "var(--grid)", opacity: 0.4 }} content={<ChartTooltip format={f.valor} />} />
        <Bar dataKey="valor" name={serie} fill={ACCENT} radius={BAR_RADIUS_H} maxBarSize={40} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
