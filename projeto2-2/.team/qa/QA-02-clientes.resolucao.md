# Resolução QA-02 — Clientes (dono: T4-clientes) · 2026-11-19

Validado em http://localhost:3000 (GET, dados reais): headline, KPIs e tabela batem com o QA-02. Procurei 5 nomes reais de clientes no HTML: 0 ocorrências, ou seja, nenhum nome completo aparece.

| # | Status | O que mudou |
|---|---|---|
| 01 | corrigido | `metrics.ts`: nova função `pseudonimo(id, nome)` que gera "Cliente 2b1b3e · A. P." (id sem o prefixo `cus_`, 6 caracteres, mais as iniciais; ignora partículas como "da/dos" e pronomes como "Sr/Sra/Dr"). `ClienteResumo.nome` passa a ser esse pseudônimo, nunca o nome completo. A tabela ("Cliente (pseudônimo)") e o tooltip do ranking usam só ele. |
| 02 | corrigido | A narrativa agora depende de limiares documentados em `kpis.md`: `nivelConcentracao` usa a razão shareTop/shareIgual (< 1,5 pulverizada · < 2,0 moderada · senão concentrada); safra < 20%; estado < 15%; frequência atípica acima de 0,5 compra/dia. Headline, título do Pareto, Insight e ação recomendada mudam conforme o nível. "não reter quem já está" virou "além de reter os atuais — a janela de 30 dias não permite medir churn". |
| 03 | corrigido | "Todos os N clientes cadastrados compraram" vale só quando `ativos === cadastrados`; caso contrário o texto diz "N de M (x%)". `todosOmni` controla apenas "todos nos dois canais". |
| 04 | corrigido | `frequencia().diasJanela` passa a contar dias de calendário (`diasEntre(inicioJanela, fimJanela) + 1`), com a nova função `inicioJanela`. Na fixture, o resultado vira 30. |
| 05 | corrigido | `concentracao` ordena internamente, sobre uma cópia filtrada, sem alterar a entrada. `PontoPareto` ganhou `id_cliente`, usado só no servidor; o gráfico continua recebendo apenas rank, rótulo e receita. |
| 06 | corrigido | `maxOf`/`minOf` com `reduce` em `receitaPorCliente`, `frequencia` e `amplitudeRelativa`. Em `index.tsx`, o máximo de clientes por estado também usa `reduce`. |
| 07 | corrigido | `canalPorCliente` removida, por decisão do líder. |
| 08 | corrigido | Novo campo `ClienteResumo.cadastrado: boolean`, por lookup em `clientes`. `clientesAtivos.cadastrados` e `porSafra` usam esse campo. As categorias já usavam lookup em `produtos`. |
| 09 | corrigido / pedido | O título "Receita sem dono" virou "Receita bem distribuída…" (ou "concentrada", conforme o nível). Subtítulo, rodapé e tabela do top 10 agora usam a mesma base (`conc.ranking`). Grid vertical nas barras horizontais: mantido; a exceção foi pedida ao líder em `.team/tasks/T4-02-excecao-grid-barras-horizontais.md`. `data.find` no hover: mantido, porque são só 50 pontos. |

## Efeito nos testes (esperado; não editei `tests/`)
O pedido de atualização ao QA está em `.team/tasks/T4-01-qa-atualizar-testes-clientes.md`.
- O `it.fails` "ordena internamente…" agora falha porque a função está correta: trocar por `it`.
- "diasJanela conta só dias com venda" falha porque agora o valor é 30: esperar 30.
- Com `canalPorCliente` removida, o teste e o import quebram, e `npm run typecheck` acusa `tests/clientes.test.ts(10,3) TS2305`. Não há erros de tipo em `sections/clientes/**`.
- `npx vitest run tests/clientes.test.ts`: 32 passam e 3 falham, exatamente as 3 acima.
