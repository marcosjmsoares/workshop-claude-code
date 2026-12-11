// Componentes de UI compartilhados (server-safe). Dono: líder.
// Seções importam daqui; NÃO edite este arquivo — peça mudanças ao líder via .team/tasks.
import type { ReactNode } from "react";

/** Cabeçalho de seção: número, título e a "manchete" da história contada. */
export function SectionHeader({ id, eyebrow, title, headline }: { id: string; eyebrow: string; title: string; headline: ReactNode }) {
  return (
    <header id={id} className="scroll-mt-20 mb-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-semibold text-primary">{title}</h2>
      <p className="mt-2 max-w-3xl text-base leading-relaxed text-secondary">{headline}</p>
    </header>
  );
}

/** Linha de KPIs: 2 colunas no celular, até 4 no desktop. */
export function KpiGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>;
}

/**
 * Cartão de KPI. `formula` aparece como tooltip nativo (title) e no rodapé do cartão,
 * para que todo número tenha origem explícita.
 */
export function KpiCard({
  label,
  value,
  delta,
  deltaTone = "neutral",
  formula,
}: {
  label: string;
  value: string;
  delta?: string;
  deltaTone?: "up" | "down" | "neutral";
  formula?: string;
}) {
  const tone = deltaTone === "up" ? "text-up" : deltaTone === "down" ? "text-down" : "text-secondary";
  const arrow = deltaTone === "up" ? "▲ " : deltaTone === "down" ? "▼ " : "";
  return (
    <div className="min-w-0 rounded-xl border border-line bg-surface p-4" title={formula}>
      <p className="text-sm text-secondary">{label}</p>
      <p className="mt-1 text-xl font-semibold text-primary sm:text-2xl">{value}</p>
      {delta && (
        <p className={`mt-1 text-sm ${tone}`}>
          {arrow}
          {delta}
        </p>
      )}
      {formula && <p className="mt-2 text-xs leading-snug text-muted">{formula}</p>}
    </div>
  );
}

/** Moldura de gráfico: título = a conclusão, subtítulo = o que está sendo medido. */
export function ChartCard({
  title,
  subtitle,
  children,
  footnote,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footnote?: ReactNode;
  className?: string;
}) {
  return (
    // min-w-0: item de grid não pode crescer além da coluna por causa do gráfico (overflow em 360px).
    <figure className={`min-w-0 rounded-xl border border-line bg-surface p-4 ${className}`}>
      <figcaption className="mb-3">
        <p className="text-base font-semibold text-primary">{title}</p>
        {subtitle && <p className="text-sm text-secondary">{subtitle}</p>}
      </figcaption>
      {children}
      {footnote && <p className="mt-3 text-xs text-muted">{footnote}</p>}
    </figure>
  );
}

/** Caixa de insight narrativo: "o que isso significa / o que fazer". */
export function Insight({ title = "Leitura executiva", children }: { title?: string; children: ReactNode }) {
  return (
    <aside className="rounded-xl border border-line bg-surface-2 p-4">
      <p className="text-sm font-semibold text-primary">{title}</p>
      <div className="mt-1 text-sm leading-relaxed text-secondary">{children}</div>
    </aside>
  );
}

/** Legenda simples (obrigatória para ≥2 séries). */
export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-secondary">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/** Tabela compacta (visão acessível/alternativa aos gráficos). */
export function DataTable({ columns, rows }: { columns: { key: string; label: string; align?: "left" | "right" }[]; rows: Record<string, ReactNode>[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular">
        <thead>
          <tr className="border-b border-line text-left text-muted">
            {columns.map((c) => (
              <th key={c.key} className={`py-2 pr-3 font-medium ${c.align === "right" ? "text-right" : ""}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line last:border-0">
              {columns.map((c) => (
                <td key={c.key} className={`py-2 pr-3 text-primary ${c.align === "right" ? "text-right" : ""}`}>
                  {r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
