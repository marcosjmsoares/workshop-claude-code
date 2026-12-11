"use client";
// Receita diária + média móvel 7d, com a janela Natal → Ano-Novo sombreada. Dono: T2-vendas.
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { Legend } from "@/components/ui";
import { ACCENT, AXIS, CHART_HEIGHT, GRID, LINE_WIDTH, MUTED_MARK } from "@/lib/design";
import { fmtBRL, fmtBRLCompact, fmtData, fmtDiaMes } from "@/lib/format";

export type PontoReceitaDiaria = { dia: string; receita: number; mm7: number | null };

export function ReceitaDiariaChart({
  data,
  destaque,
}: {
  data: PontoReceitaDiaria[];
  /** faixa sombreada (ex.: Natal → Ano-Novo), chaves "YYYY-MM-DD" */
  destaque?: { de: string; ate: string; rotulo: string };
}) {
  return (
    <div>
      <Legend
        items={[
          { label: "Receita do dia", color: MUTED_MARK },
          { label: "Média móvel 7 dias", color: ACCENT },
        ]}
      />
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid {...GRID} />
          {destaque && (
            <ReferenceArea
              x1={destaque.de}
              x2={destaque.ate}
              fill="var(--grid)"
              fillOpacity={0.6}
              stroke="none"
              label={{ value: destaque.rotulo, position: "insideTop", fill: "var(--text-muted)", fontSize: 12 }}
            />
          )}
          <XAxis dataKey="dia" {...AXIS} tickFormatter={fmtDiaMes} minTickGap={16} />
          <YAxis {...AXIS} tickFormatter={fmtBRLCompact} width={72} domain={[0, "auto"]} />
          <Tooltip
            content={<ChartTooltip format={fmtBRL} labelFormat={(l) => fmtData(String(l))} />}
            cursor={{ stroke: "var(--axis)" }}
          />
          <Line
            name="Receita do dia"
            dataKey="receita"
            type="monotone"
            stroke={MUTED_MARK}
            strokeWidth={LINE_WIDTH}
            dot={false}
            activeDot={{ r: 4 }}
          />
          <Line
            name="Média móvel 7 dias"
            dataKey="mm7"
            type="monotone"
            stroke={ACCENT}
            strokeWidth={LINE_WIDTH}
            dot={false}
            activeDot={{ r: 4 }}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
