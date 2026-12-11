"use client";
// Desvio do preço vs média do mercado por categoria (divergente: azul = mais barato, vermelho = mais caro).
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { Legend } from "@/components/ui";
import { AXIS, BAR_RADIUS_H, CHART_HEIGHT, DIVERGING, GRID, MUTED_MARK } from "@/lib/design";
import { fmtDeltaPct } from "@/lib/format";

export type PosicionamentoDatum = { categoria: string; desvio: number };

const corDoDesvio = (d: number) => (Math.abs(d) < 0.0005 ? MUTED_MARK : d < 0 ? DIVERGING.neg : DIVERGING.pos);

export function PosicionamentoCategoriaChart({ data }: { data: PosicionamentoDatum[] }) {
  const height = Math.max(CHART_HEIGHT, data.length * 28 + 40);
  return (
    <div>
      <Legend
        items={[
          { label: "Mais barato que o mercado", color: DIVERGING.neg },
          { label: "Mais caro que o mercado", color: DIVERGING.pos },
        ]}
      />
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid {...GRID} vertical horizontal={false} />
          <XAxis type="number" {...AXIS} tickFormatter={(v: number) => fmtDeltaPct(v)} />
          <YAxis type="category" dataKey="categoria" {...AXIS} width={92} />
          <ReferenceLine x={0} stroke="var(--axis)" />
          <Tooltip content={<ChartTooltip format={fmtDeltaPct} />} cursor={{ fill: "var(--grid)", opacity: 0.4 }} />
          <Bar dataKey="desvio" name="vs média do mercado" maxBarSize={40} radius={BAR_RADIUS_H}>
            {data.map((d) => (
              <Cell key={d.categoria} fill={corDoDesvio(d.desvio)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
