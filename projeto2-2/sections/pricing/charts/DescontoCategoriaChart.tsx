"use client";
// Desconto concedido (R$) por categoria, empilhado pela posição do produto vs média do mercado.
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { Legend } from "@/components/ui";
import { Bar, BarChart, CartesianGrid, Rectangle, ResponsiveContainer, Tooltip, XAxis, YAxis, type RectangleProps } from "recharts";
import { AXIS, BAR_RADIUS_H, CHART_HEIGHT, DIVERGING, GRID, MUTED_MARK } from "@/lib/design";
import { fmtBRL, fmtBRLCompact } from "@/lib/format";

export type DescontoCategoriaDatum = { categoria: string; abaixo: number; paridade: number; acima: number };

const SERIES = [
  { key: "abaixo", label: "Produto já abaixo do mercado", color: DIVERGING.neg },
  { key: "paridade", label: "Na média do mercado", color: MUTED_MARK },
  { key: "acima", label: "Produto acima do mercado", color: DIVERGING.pos },
] as const;

/** Raio só na ponta de dados: o último segmento não-zero de cada barra empilhada. */
const topoDe = (d: DescontoCategoriaDatum) => [...SERIES].reverse().find((s) => d[s.key] > 0)?.key;

export function DescontoCategoriaChart({ data }: { data: DescontoCategoriaDatum[] }) {
  const height = Math.max(CHART_HEIGHT, data.length * 32 + 40);
  return (
    <div>
      <Legend items={SERIES.map((s) => ({ label: s.label, color: s.color }))} />
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid {...GRID} vertical horizontal={false} />
          <XAxis type="number" {...AXIS} tickFormatter={fmtBRLCompact} />
          <YAxis type="category" dataKey="categoria" {...AXIS} width={92} />
          <Tooltip content={<ChartTooltip format={fmtBRL} />} cursor={{ fill: "var(--grid)", opacity: 0.4 }} />
          {SERIES.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stackId="d"
              fill={s.color}
              stroke="var(--surface)"
              strokeWidth={1}
              maxBarSize={40}
              shape={(props: unknown) => {
                const r = props as RectangleProps & { payload?: DescontoCategoriaDatum };
                return <Rectangle {...r} radius={r.payload && topoDe(r.payload) === s.key ? BAR_RADIUS_H : 0} />;
              }}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
