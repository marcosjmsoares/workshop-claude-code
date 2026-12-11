status: PRONTO PARA QA (revalidação QA-03)
dono: T2-vendas
data: 2026-11-19

# Seção Vendas & Receita

## Arquivos
- sections/vendas/index.tsx: Server Component; narrativa gerada dos dados, com conclusões condicionais a limiares (diferença 3%, concentração 25%, CV de volume 5%)
- sections/vendas/metrics.ts: funções puras: resumoVendas, mixPorCanal, receitaDiaria, variabilidadeDiaria, receitaPorCategoria, rankingProdutos (com `marca` e `rotulo` desambiguado), produtosCadastradosVendidos, topProdutos, concentracaoTopN, vendasSemCadastro, diaDaSemana, receitaPorDiaSemana(vendas, excluir), diasFestivos, padraoSemanal, periodosFestas, efeitoFestas, PERIODOS_FESTAS (referência derivada), diasDoCalendario, proximoDia, variacao, round2, receitaLinha
- sections/vendas/kpis.md: 13 KPIs com fórmula, fonte e valor validado
- sections/vendas/charts/ReceitaDiariaChart.tsx, RankingBarChart.tsx (chave por id), CanalChart.tsx, DiaSemanaChart.tsx

## KPIs validados (SQL via MCP e conferidos na página real)
| KPI | Valor |
|---|---|
| Receita total | R$ 971.883,10 |
| Nº de vendas | 3.020 (4.322 unidades, 1,43 un./venda) |
| Ticket médio | R$ 321,82 (e-com R$ 327,37 · loja R$ 307,97, +6,3%) |
| Participação e-commerce | 72,6% da receita / 71,4% das vendas |
| Receita média/dia | R$ 32.396,10 (30 dias) |
| Top 3 categorias | Moda, Áudio, Acessórios = 51,8% |
| Produtos | 185 cadastrados vendidos (+20 ids órfãos = 205 ids) |
| Top 3 produtos (por id) | 30,2%; líder Camisa Social 11,9%; 2º Fone de Ouvido Esportivo · Consul 11,8% |
| Sem cadastro | 20 vendas, R$ 4.240,01 (incluídas no total) |
| Dia da semana | sem padrão robusto fora das festas (sexta −14,6% na janela inteira → −1,8% sem 24–26/12 e 31/12–02/01) |
| Pré-Natal vs pós-festas | +8,9% receita média/dia |
| CV diário | receita 15,1% · nº de vendas 0,6% |

## Headline (como aparece na página)
"Vendemos R$ 971.883,10 em 30 dias (R$ 32,4 mil/dia). O e-commerce trouxe 72,6% da receita e os 3 maiores de 185 produtos cadastrados respondem por 30,2% dela."

## Verificação
- `npm run typecheck`: sem erros em sections/vendas. O único erro restante é em tests/clientes.test.ts (export `canalPorCliente` ausente em sections/clientes), fora da minha pasta.
- `vitest tests/vendas.test.ts`: 22 passam; o `it.fails` "períodos se adaptam ao ano da janela" agora "falha", como esperado (QA troca por `it`).
- Página real (GET localhost:3000) conferida: headline, títulos, rodapés e Insight batem com os valores acima.
- Correções do QA-03: ver .team/qa/QA-03-vendas.resolucao.md.
