# Sistema de design comum (dono: líder)

Todos seguem isto. Mudança no sistema = pedir ao líder via `.team/tasks/`.

## Fundamentos
- **Tipografia:** só a sans do sistema (`system-ui, Segoe UI…`). Sem serif/display. Hierarquia: título de seção `text-2xl font-semibold`; título de gráfico `text-base font-semibold`; corpo `text-sm text-secondary`; notas `text-xs text-muted`. Números em tabelas/eixos com `.tabular`.
- **Espaçamento:** grade de 4px (Tailwind). Entre seções `space-y-16`; dentro da seção blocos com `gap-4`/`space-y-6`; cartões `p-4 rounded-xl border border-line bg-surface`.
- **Layout da seção:** `SectionHeader` → `KpiGrid` (4 KPIs) → gráficos em `grid gap-4 lg:grid-cols-2` (gráfico principal pode ocupar `lg:col-span-2`) → `Insight` final. Deve funcionar em 360px de largura.
- **Cores:** apenas tokens de `app/globals.css` (classes `bg-surface`, `text-secondary`, `border-line`, `text-up`, `text-down`…) e constantes de `lib/design.ts` para gráficos. **Nunca hex solto nas seções.** Dark mode automático pelos tokens.

## Gráficos (Recharts 3)
- Componentes de gráfico são **client components** (`"use client"`) em `sections/<secao>/charts/*.tsx`, recebem **dados já agregados** (arrays pequenos e serializáveis) por props. Nada de buscar dados no client.
- Sempre `<ResponsiveContainer width="100%" height={CHART_HEIGHT}>`.
- Eixos/grid: espalhe `AXIS` e `GRID` de `lib/design.ts`. A grade acompanha o **eixo de valor**: horizontal em barras verticais/linhas; **vertical** em barras horizontais (`{...GRID, vertical: true, horizontal: false}`).
- Barras horizontais ranqueadas (muitas categorias): altura = `Math.max(CHART_HEIGHT, n * 22 + 40)` para manter rótulos legíveis. Demais gráficos: `CHART_HEIGHT` fixo.
- Barras: `radius={BAR_RADIUS_V}` (ou `_H` para horizontais), `maxBarSize={40}`. Linhas: `strokeWidth={LINE_WIDTH}`, `dot={false}`, `type="monotone"`.
- **Cor segue a entidade:** canais → `CANAL_COLOR`; concorrentes → `CONCORRENTE_COLOR`; série única/"nós" → `ACCENT`; contexto → `MUTED_MARK`. Categóricas em ordem fixa `SERIES[0..4]`, nunca cicladas; > 5 categorias num gráfico colorido → agrupar "Outros" ou usar uma cor só (barras ranqueadas usam **uma cor**).
- Comparação acima/abaixo de referência → `DIVERGING` (azul = abaixo/mais barato, vermelho = acima/mais caro).
- `STATUS` é reservado para estado (bom/alerta/crítico) e sempre com ícone + texto.
- **Um eixo Y só.** Nunca dual-axis. Duas grandezas → dois gráficos.
- Tooltip em todo gráfico: `<Tooltip content={<ChartTooltip format={fmtBRL} />} />` de `components/ui/ChartTooltip`.
- ≥ 2 séries → `<Legend items=…/>` de `components/ui` acima do gráfico.
- Formatos: sempre `lib/format.ts` (`fmtBRL`, `fmtBRLCompact` em eixos, `fmtPct`, `fmtDeltaPct`, `fmtInt`, `fmtDiaMes`).

## Storytelling (obrigatório)
- `SectionHeader.headline` = **a conclusão principal em uma frase com número** (ex.: "E-commerce trouxe 71% da receita, mas a loja física tem ticket 18% maior").
- Título de cada `ChartCard` = **o achado**, não o nome da métrica. Subtítulo = o que é medido.
- Todo `KpiCard` tem `formula` (fórmula + tabela de origem).
- `Insight` fecha a seção com 2-4 frases: o que significa e qual ação recomendada.
- Textos gerados a partir dos dados (não hardcode números na narrativa).
