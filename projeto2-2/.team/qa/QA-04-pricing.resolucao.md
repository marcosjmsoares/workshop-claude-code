# QA-04 — Resolução (T3-pricing) · 2026-11-19

Validado por GET em http://localhost:3000 (dados reais) e MCP `execute_sql` (só SELECT). Os números não mudaram, exceto o índice "média só de produtos com venda" (1,0036, 185 produtos), que é novo.

| # | Status | O que foi feito |
|---|---|---|
| 01 | corrigido | KPI renomeado para **"Desconto vs tabela atual (proxy)"**, com fórmula "tabela de HOJE (sem histórico de tabela)". Headline: "Contra a tabela de hoje… ficaram R$ X abaixo da tabela atual (proxy de desconto)". Título, subtítulo e rodapé do gráfico de desconto dizem "proxy" e que reajustes posteriores à venda entram. A ação agora é "rever política… confirmando antes com o histórico de tabela". kpis.md atualizado. Registro em DECISOES fica com o líder. |
| 02 | corrigido | `DistribuicaoIndiceChart`: rótulos curtos via `tickFormatter` ("<−5", "−5/−2", "−2/0", "=", "0/+2", "+2/+5", "+5/+10", ">+10"), `angle={-35}`, `textAnchor="end"`, `height={44}`; subtítulo "(eixo em %)"; o tooltip mostra a faixa completa. `ConcorrentesChart`: "Mercado Livre" vira "M. Livre" no eixo (tooltip completo). |
| 03 | corrigido | Narrativa ramificada: "perto da paridade" só se \|índice ponderado − 1\| < 3% (senão "acima/abaixo… competitividade é o primeiro ponto / espaço para subir preço"); "só" nas oportunidades só se ganho < 10% do proxy; "preço praticamente dobrado" só se índice médio do grupo ∈ [1,9; 2,1]; cada item de Ação tem gatilho próprio (desconto abaixo ≥ 25% do total; tabela acima da paridade; produtos >1,10; receita exposta ≥ 30%). |
| 04 | corrigido | Valor principal do KPI = **1,01 ponderado pela receita**. Delta: "média simples 1,07 (1,00 sem os 30 produtos sem venda, entre eles 15 de Tênis a 2,00×)". Novos campos em `computePricing`: `indiceMedioComVenda`, `produtosSemVenda`. |
| 05 | corrigido | `fmtIndice` removido; usa `fmtDec2` de `@/lib/format`. |
| 06 | corrigido | Nova `precosVigentes()` em `metrics.ts`: ignora `preco_concorrente <= 0` **linha a linha**. Usada por `mercadoPorProduto` e `comparacaoConcorrentes` (tratamento consistente). **Atenção QA:** `tests/pricing.test.ts:73-74` afirma o comportamento antigo (P1 sumir) e agora deve falhar; o esperado passa a ser P1 presente com índice calculado só com os preços > 0. |
| 07 | corrigido | `precosVigentes()` mantém só a coleta mais recente por (produto, concorrente) (`data_coleta` ISO sem timezone, comparada como string). `dataColeta` do snapshot também usa os vigentes. |
| 08 | corrigido | Barras deitadas usam `CartesianGrid {...GRID} vertical horizontal={false}`. Altura mínima = `CHART_HEIGHT`. No empilhado, o raio vai para o último segmento não-zero de cada barra (`shape` com `Rectangle`). |
| 09 | n/a | Informativo para o líder (decisão do coordenador: não tratar). |

Typecheck: nenhum erro em `sections/pricing/**`. Os erros restantes do `npm run typecheck` estão em `sections/vendas/index.tsx` e `tests/clientes.test.ts` (outros donos).
