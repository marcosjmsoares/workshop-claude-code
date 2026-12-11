"use client";
// Histograma: nº de produtos por faixa de preço vs média do mercado.
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { Legend } from "@/components/ui";
import { AXIS, BAR_RADIUS_V, CHART_HEIGHT, DIVERGING, GRID, MUTED_MARK } from "@/lib/design";
import { fmtInt } from "@/lib/format";

export type FaixaDatum = { faixa: string; posicao: "abaixo" | "paridade" | "acima"; produtos: number };

/** Rótulos curtos (em % vs média do mercado) para caber em 360px; o tooltip mostra a faixa completa. */
const ROTULO_CURTO: Record<string, string> = {
  "< −5%": "<−5",
  "−5 a −2%": "−5/−2",
  "−2 a 0%": "−2/0",
  Paridade: "=",
  "0 a +2%": "0/+2",
  "+2 a +5%": "+2/+5",
  "+5 a +10%": "+5/+10",
  "> +10%": ">+10",
};

const COR = { abaixo: DIVERGING.neg, paridade: MUTED_MARK, acima: DIVERGING.pos } as const;

export function DistribuicaoIndiceChart({ data }: { data: FaixaDatum[] }) {
  return (
    <div>
      <Legend
        items={[
          { label: "Abaixo da média", color: COR.abaixo },
          { label: "Paridade", color: COR.paridade },
          { label: "Acima da média", color: COR.acima },
        ]}
      />
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid {...GRID} />
          <XAxis
            dataKey="faixa"
            {...AXIS}
            interval={0}
            tickFormatter={(v: string) => ROTULO_CURTO[v] ?? v}
            angle={-35}
            textAnchor="end"
            height={44}
            tick={{ ...AXIS.tick, fontSize: 11 }}
          />
          <YAxis {...AXIS} width={36} allowDecimals={false} tickFormatter={fmtInt} />
          <Tooltip content={<ChartTooltip format={(v) => `${fmtInt(v)} produtos`} />} cursor={{ fill: "var(--grid)", opacity: 0.4 }} />
          <Bar dataKey="produtos" name="Produtos" maxBarSize={40} radius={BAR_RADIUS_V}>
            {data.map((d) => (
              <Cell key={d.faixa} fill={COR[d.posicao]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
