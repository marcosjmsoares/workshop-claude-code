"use client";
// Tooltip padrão para Recharts. Dono: líder.
// Uso: <Tooltip content={<ChartTooltip format={fmtBRL} />} cursor={{ fill: "var(--grid)", opacity: 0.4 }} />

type Item = { name?: string | number; value?: number | string; color?: string; dataKey?: string | number; payload?: Record<string, unknown> };

export function ChartTooltip({
  active,
  payload,
  label,
  format = (v: number) => String(v),
  labelFormat,
}: {
  active?: boolean;
  payload?: Item[];
  label?: string | number;
  format?: (v: number) => string;
  labelFormat?: (l: string | number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-md">
      {label !== undefined && <p className="mb-1 font-medium text-primary">{labelFormat ? labelFormat(label) : label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2 text-secondary">
          <span className="inline-block h-2 w-2 rounded-sm" style={{ background: p.color }} />
          <span>{p.name}</span>
          <span className="ml-auto pl-3 font-medium text-primary tabular">{typeof p.value === "number" ? format(p.value) : p.value}</span>
        </p>
      ))}
    </div>
  );
}
