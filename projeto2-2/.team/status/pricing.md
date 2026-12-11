status: PRONTO PARA QA
dono: T3-pricing
data: 2026-11-19

# Seção Pricing & Margem

## Arquivos
- `sections/pricing/index.tsx` — Server Component (getDataset → computePricing → `<section id="pricing">`)
- `sections/pricing/metrics.ts` — funções puras (`computePricing` agrega tudo; funções individuais exportadas)
- `sections/pricing/kpis.md` — definições, fórmulas, fontes, valores
- `sections/pricing/charts/DescontoCategoriaChart.tsx` — barras horizontais empilhadas (DIVERGING por posição vs mercado)
- `sections/pricing/charts/PosicionamentoCategoriaChart.tsx` — divergente por categoria
- `sections/pricing/charts/DistribuicaoIndiceChart.tsx` — histograma de índice (DIVERGING)
- `sections/pricing/charts/ConcorrentesChart.tsx` — % mais caro por concorrente (CONCORRENTE_COLOR)

## KPIs (validados via MCP execute_sql, só SELECT)
| KPI | Valor |
|---|---|
| Captura de preço | 96,6% (e-com 96,9% · loja 95,8%) |
| Desconto vs tabela atual (proxy) | R$ 38.619,15 (54,5% em produtos já abaixo da média do mercado) |
| Índice vs mercado | **1,01 ponderado pela receita** (principal) · média simples 1,07 (1,00 só com produtos vendidos) |
| % mais caros que o menor preço | 88,4% (receita exposta >5%: R$ 637.694,49 = 65,9%) |
Apoio: oportunidades 20 produtos / R$ 1.658,01; Tênis 15 produtos a 2,00× e 0 vendas; cenário PREMISSA custo 60% → margem 37,9%, desconto consome 9,5%.

## Notas para QA
- 20 vendas órfãs (R$ 4.240,01) excluídas destas métricas e citadas na nota do Insight (base 3.000 vendas, R$ 967.643,09).
- Produto sem preço de concorrente: excluído de índices (não vira 0/NaN); seu desconto entra no total, mas não no split por posição.
- Paridade usa tolerância 1e-6. Faixas do histograma: intervalos [de, ate).
- Typecheck: OK. Validado também rodando `computePricing` sobre `tests/fixtures.ts` (sem erros de runtime).
- T3-01 resolvida pelo líder: usa `fmtDec2`.

## Rodada QA-04 (2026-11-19)
Achados 01–08 corrigidos; 09 é do líder. Ver `.team/qa/QA-04-pricing.resolucao.md`. Validado por GET em localhost:3000 com dados reais.
- `tests/pricing.test.ts:73-74` precisa ser atualizado pelo QA (preço 0 não exclui mais o produto).
- Typecheck: pricing sem erros; erros atuais são de vendas/index.tsx e tests/clientes.test.ts.
