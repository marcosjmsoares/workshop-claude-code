"use client";
// Receita MÉDIA por dia da semana, com linha de referência na média diária geral. Dono: T2-vendas.
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { ACCENT, AXIS, BAR_RADIUS_V, CHART_HEIGHT, GRID, MUTED_MARK } from "@/lib/design";
import { fmtBRL, fmtBRLCompact } from "@/lib/format";

export type DiaSemanaPonto = { dia: string; receitaMediaDia: number };

export function DiaSemanaChart({ data, media, destaque }: { data: DiaSemanaPonto[]; media: number; destaque?: string }) {
  return (
    <div>
      {/* rótulo da linha de referência FORA da área de plotagem (dentro dela ficava sob/sobre as barras) */}
      <p className="mb-2 flex items-center gap-1.5 text-xs text-muted">
        <span aria-hidden className="inline-block w-4 border-t border-dashed" style={{ borderColor: "var(--text-muted)" }} />
        Média dos dias: <span className="tabular">{fmtBRL(media)}</span>
      </p>
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey="dia" {...AXIS} />
        <YAxis {...AXIS} tickFormatter={fmtBRLCompact} width={72} />
        <Tooltip content={<ChartTooltip format={fmtBRL} />} cursor={{ fill: "var(--grid)", opacity: 0.4 }} />
        <ReferenceLine y={media} stroke="var(--text-muted)" strokeDasharray="4 4" />
        <Bar name="Receita média/dia" dataKey="receitaMediaDia" radius={BAR_RADIUS_V} maxBarSize={40}>
          {data.map((d) => (
            <Cell key={d.dia} fill={!destaque || d.dia === destaque ? ACCENT : MUTED_MARK} />
          ))}
        </Bar>
      </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
