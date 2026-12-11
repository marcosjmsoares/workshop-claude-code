"use client";
// % dos produtos em que nosso preço de tabela é maior que o de cada concorrente.
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { AXIS, BAR_RADIUS_V, CHART_HEIGHT, CONCORRENTE_COLOR, GRID, MUTED_MARK } from "@/lib/design";
import { fmtPct } from "@/lib/format";

/** Rótulo curto no eixo para caber em 360px; o tooltip mostra o nome completo. */
const ROTULO_CURTO: Record<string, string> = { "Mercado Livre": "M. Livre" };

export type ConcorrenteDatum = { concorrente: string; pctMaisCaro: number };

export function ConcorrentesChart({ data }: { data: ConcorrenteDatum[] }) {
  return (
    <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <BarChart data={data} margin={{ top: 16, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey="concorrente" {...AXIS} interval={0} tickFormatter={(v: string) => ROTULO_CURTO[v] ?? v} />
        <YAxis {...AXIS} width={52} domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} tickFormatter={fmtPct} />
        {/* Linha de 50% explicada no subtítulo do ChartCard (rótulo interno era cortado na borda). */}
        <ReferenceLine y={0.5} stroke="var(--axis)" strokeDasharray="4 4" />
        <Tooltip content={<ChartTooltip format={fmtPct} />} cursor={{ fill: "var(--grid)", opacity: 0.4 }} />
        <Bar dataKey="pctMaisCaro" name="Somos mais caros em" maxBarSize={40} radius={BAR_RADIUS_V}>
          {data.map((d) => (
            <Cell key={d.concorrente} fill={CONCORRENTE_COLOR[d.concorrente] ?? MUTED_MARK} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
