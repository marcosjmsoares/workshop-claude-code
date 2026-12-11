status: PRONTO PARA QA (rodada QA-02 corrigida — aguardando revalidação)
dono: T4-clientes
data: 2026-11-19

# Seção Clientes & Comportamento

## Arquivos
- `sections/clientes/index.tsx`: Server Component async. Fluxo: `getDataset()` → metrics → `<section id="clientes">`. O header usa o id `clientes-topo` para não repetir o id da seção. A narrativa muda conforme limiares definidos nos dados.
- `sections/clientes/metrics.ts`: funções puras `pseudonimo`, `resumoPorCliente`, `inicioJanela`, `fimJanela`, `diasEntre`, `clientesAtivos`, `receitaPorCliente`, `frequencia`, `concentracao`, `nivelConcentracao`, `omnicanal`, `porEstado`, `porSafra`, `amplitudeRelativa`, `categoriaPreferida` e `receitaVenda`.
- `sections/clientes/kpis.md`: 8 KPIs e os limiares da narrativa.
- `sections/clientes/charts/ConcentracaoChart.tsx`, `MixCanalChart.tsx`, `SafraChart.tsx`, `RankingHorizontalChart.tsx`.

## Rodada QA-02: corrigida (ver `.team/qa/QA-02-clientes.resolucao.md`)
- **LGPD:** a página mostra só o pseudônimo, no formato "Cliente 2b1b3e · A. P.". Conferi em localhost:3000 que nenhum nome completo aparece no HTML.
- **Narrativa:** muda conforme os dados, com limiares documentados em `kpis.md`.
- **Código:** `canalPorCliente` foi removida; `diasJanela` passou a contar dias de calendário; `concentracao` ordena internamente; `cadastrado` vem de lookup em `clientes`; não há mais `Math.max(...spread)`.
- **Testes:** 32 de 35 passam. As 3 falhas são os testes que documentavam os bugs, e a atualização foi pedida ao QA em `.team/tasks/T4-01-qa-atualizar-testes-clientes.md`.
- **`npm run typecheck`:** não há erros em `sections/clientes/**`. O erro ligado a esta seção é `tests/clientes.test.ts(10,3)`, que ainda importa `canalPorCliente`; a correção cabe ao QA. Há também erros em `sections/vendas/index.tsx`, que é de outro dono.
- **Pedido ao líder:** `.team/tasks/T4-02-excecao-grid-barras-horizontais.md`.

## Headline (gerada dos dados e conferida na página)
"Todos os 50 clientes cadastrados compraram na janela, todos nos dois canais, e a receita é pulverizada: os 10 maiores somam só 26,8% da receita (uma divisão igual daria 20,0%) e são precisos 37 clientes para chegar a 80% — o limite está no tamanho da base, não em dependência de poucos nomes."

## KPIs (cards), validados via MCP execute_sql (SELECT) e na página
| KPI | Valor |
|---|---|
| Clientes ativos | 50 de 50; 50 nos últimos 7 dias |
| Receita por cliente | R$ 19.437,66 (mediana R$ 19.104,77; maior/menor 3,2×) |
| Compras por cliente | 60,4 (compra em 25,7 de 30 dias) |
| Participação dos top 10 | 26,8% (maior cliente: 3,2%) |

Outros números validados:
- Omnicanal: 50 compram nos dois canais, 0 só no e-commerce, 0 só na loja.
- 46 clientes fazem de 60% a 90% do gasto online.
- 22 estados; o maior é AM, com 8,2% da receita.
- Gasto médio por safra entre R$ 18,1 mil e R$ 20,6 mil (diferença de 13,4%).
- Moda é a categoria nº 1 para 30 clientes.
- 37 clientes fazem 80% da receita.

## Desvios
- `RankingHorizontalChart`:
  - usa altura `max(CHART_HEIGHT, n×22+40)`;
  - usa grid vertical, porque em barras horizontais o eixo de valor é o X.
  - As duas exceções foram pedidas ao líder na T4-02.
