"use client";
// Barras horizontais ranqueadas (uma cor só). Itens de contexto (ex.: "Sem cadastro") em cor neutra. Dono: T2-vendas.
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { ACCENT, AXIS, BAR_RADIUS_H, CHART_HEIGHT, GRID, MUTED_MARK } from "@/lib/design";
import { fmtBRL, fmtBRLCompact } from "@/lib/format";

/** `id` = chave estável (id_produto ou nome da categoria); `nome` = rótulo único exibido no eixo. */
export type ItemRanking = { id: string; nome: string; receita: number };

export function RankingBarChart({
  data,
  contexto = [],
  larguraRotulo = 120,
  altura = CHART_HEIGHT,
}: {
  data: ItemRanking[];
  /** ids pintados em cor neutra (não fazem parte do ranking "real") */
  contexto?: string[];
  larguraRotulo?: number;
  altura?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid {...GRID} vertical horizontal={false} />
        <XAxis type="number" {...AXIS} tickFormatter={fmtBRLCompact} />
        <YAxis type="category" dataKey="nome" {...AXIS} width={larguraRotulo} interval={0} />
        <Tooltip content={<ChartTooltip format={fmtBRL} />} cursor={{ fill: "var(--grid)", opacity: 0.4 }} />
        <Bar name="Receita" dataKey="receita" radius={BAR_RADIUS_H} maxBarSize={40} fill={ACCENT}>
          {data.map((d) => (
            <Cell key={d.id} fill={contexto.includes(d.id) ? MUTED_MARK : ACCENT} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
