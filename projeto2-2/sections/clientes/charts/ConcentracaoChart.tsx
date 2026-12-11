"use client";
// Receita por cliente, ranqueada (curva de concentração). Top N em ACCENT, demais em MUTED_MARK.
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { Legend } from "@/components/ui";
import { ACCENT, AXIS, BAR_RADIUS_V, CHART_HEIGHT, GRID, MUTED_MARK } from "@/lib/design";
import { fmtBRL, fmtBRLCompact } from "@/lib/format";

export type PontoConcentracao = { rank: number; rotulo: string; receita: number; top: boolean };

export function ConcentracaoChart({ data, topN }: { data: PontoConcentracao[]; topN: number }) {
  return (
    <div>
      <Legend
        items={[
          { label: `Top ${topN} clientes`, color: ACCENT },
          { label: "Demais clientes", color: MUTED_MARK },
        ]}
      />
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }} barCategoryGap={1}>
          <CartesianGrid {...GRID} />
          <XAxis {...AXIS} dataKey="rank" interval={4} tickFormatter={(r: number) => `${r}º`} />
          <YAxis {...AXIS} tickFormatter={fmtBRLCompact} width={72} />
          <Tooltip
            cursor={{ fill: "var(--grid)", opacity: 0.4 }}
            content={<ChartTooltip format={fmtBRL} labelFormat={(l) => data.find((d) => d.rank === Number(l))?.rotulo ?? String(l)} />}
          />
          <Bar dataKey="receita" name="Receita na janela" radius={BAR_RADIUS_V} maxBarSize={40} isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.rank} fill={d.top ? ACCENT : MUTED_MARK} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
