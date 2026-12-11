// Tokens de design para os gráficos (Recharts). Dono: líder.
// Os valores são CSS custom properties definidas em app/globals.css (light + dark).
// Recharts aceita "var(--x)" em fill/stroke porque renderiza SVG.

/** Cores categóricas em ORDEM FIXA. Nunca cicle; >5 séries => agrupe em "Outros". */
export const SERIES = [
  "var(--series-1)", // azul
  "var(--series-2)", // laranja
  "var(--series-3)", // água
  "var(--series-4)", // amarelo
  "var(--series-5)", // magenta
] as const;

/** Cores FIXAS por entidade — a cor segue a entidade em todas as seções. */
export const CANAL_COLOR: Record<string, string> = {
  ecommerce: "var(--series-1)",
  loja_fisica: "var(--series-2)",
};

export const CONCORRENTE_COLOR: Record<string, string> = {
  Amazon: "var(--series-1)",
  "Mercado Livre": "var(--series-2)",
  Magalu: "var(--series-3)",
  Shopee: "var(--series-4)",
};

/** Cor de destaque/foco (1 série ou "nós") e cor neutra de contexto. */
export const ACCENT = "var(--series-1)";
export const MUTED_MARK = "var(--mark-muted)";

/** Divergente (ex.: nosso preço vs concorrência): abaixo = azul, acima = vermelho, meio = cinza. */
export const DIVERGING = { neg: "var(--div-neg)", mid: "var(--div-mid)", pos: "var(--div-pos)" } as const;

/** Status (reservado: nunca usar como cor de série). Sempre com ícone + rótulo. */
export const STATUS = {
  good: "var(--status-good)",
  warning: "var(--status-warning)",
  critical: "var(--status-critical)",
} as const;

/** Props padrão de eixos/grid do Recharts — recessivos. */
export const AXIS = {
  stroke: "var(--axis)",
  tick: { fill: "var(--text-muted)", fontSize: 12 },
  tickLine: false,
  axisLine: { stroke: "var(--axis)" },
} as const;

export const GRID = { stroke: "var(--grid)", strokeDasharray: "0", vertical: false } as const;

/** Barras: cantos de 4px só na ponta de dados. Linhas: 2px. */
export const BAR_RADIUS_V: [number, number, number, number] = [4, 4, 0, 0];
export const BAR_RADIUS_H: [number, number, number, number] = [0, 4, 4, 0];
export const LINE_WIDTH = 2;
export const CHART_HEIGHT = 280;
