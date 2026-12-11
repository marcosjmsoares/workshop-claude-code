# QA-04 — Seção Pricing & Margem (T07)

Auditor: T5-qa · Data: 2026-11-19 · Escopo: `sections/pricing/**`.
Testes: `tests/pricing.test.ts` (22 testes).
Também confirmei os textos na página real (GET em http://localhost:3000).

## Conferência numérica (MCP `execute_sql`, só SELECT): todos os números batem
| KPI | kpis.md | SQL |
|---|---|---|
| Captura (geral · e-com · loja) | 96,6% · 96,9% · 95,8% | 0,9661 · 0,9690 · 0,9584 |
| Desconto / abaixo / acima / paridade | 38.619,15 / 21.031,93 / 17.349,80 / 237,42 | 38.619,15 / 21.031,93 / 17.349,80 / (resto 237,42) |
| Prêmio acima da tabela | 4.645,08 | 4.645,08 |
| Índice simples / ponderado | 1,07 / 1,01 | 1,0735 / 1,0103 |
| Mais caro que o menor preço | 88,4% (190/215) | 190/215 |
| Receita exposta (> 5% acima do mínimo) | 637.694,49 (65,9%) | 637.694,49 / 0,6590 |
| Base de vendas | 3.000 / 967.643,09 | 3.000 / 967.643,09 |
| Muito acima (> 1,10) | 15 Tênis, 2,00, 0 vendas | 15 / 2,00 / Tênis / 0 |
| Faixas do índice | 6 · 23 · 53 · 6 · 63 · 36 · 13 · 15 | idem |
| Por concorrente | Amazon 52,2 · Magalu 52,7 · ML 51,4 · Shopee 53,6 | 0,5220 · 0,5275 · 0,5138 · 0,5355 |
| Oportunidades | 20 / 1.658,01 | 20 / 1.658,01 |
| Cenário PREMISSA | custo 600.970,30; margem 366.672,79; 9,5% | idem / 0,0953 |

## Pontos que o especialista pediu para verificar
- **Arredondamento das barras negativas no divergente (`PosicionamentoCategoriaChart`): OK.** Em Recharts 3.2.1 (`lib/cartesian/Bar.js`, layout vertical), `x` é a linha de base e `width = scale(valor) − scale(base)` fica **negativo** para desvios < 0. Em `lib/shape/Rectangle.js` os raios `[tl, tr, br, bl]` são aplicados em relação a `x` e `x + width` (com `xSign`). Assim, `BAR_RADIUS_H = [0,4,4,0]` arredonda sempre a **ponta de dados**: à direita nas barras positivas, à esquerda nas negativas. Nada a corrigir. Fica só a ressalva de que vale olhar no navegador depois de qualquer upgrade do Recharts.
- **Eixo do histograma em 360px: problema (QA-04.02).**
- **Margem e custo como PREMISSA: OK.** Título "Cenário com premissa…", subtítulo "PREMISSA ilustrativa — … nada aqui é dado medido", linhas da tabela "Custo — PREMISSA", "Margem … — PREMISSA" e rodapé "Custo (premissa)". Nenhum KPI, o headline e o Insight não citam margem. `PREMISSA_CUSTO` está documentado como premissa em `metrics.ts:18` e `kpis.md:31`. O único uso de "Margem" sem rótulo é o título da seção ("Pricing & Margem"), que é o nome definido em DECISOES. Aceitável.
- **`fmtIndice` local: achado QA-04.05.**

## Conformidade verificada (OK)
- QA-01.15: `metrics.ts` importa apenas tipos (teste automático).
- Órfãs: ficam fora (não têm `preco_atual`) e são citadas na nota com n e R$. Produto sem concorrente sai dos índices (sem 0/NaN), mas o desconto dele entra no total. Ambos testados.
- Design: sem hex; `DIVERGING` (azul = mais barato, vermelho = mais caro) aplicado corretamente; `MUTED_MARK` para paridade; `CONCORRENTE_COLOR` por concorrente; um eixo Y por gráfico; Tooltip em todos; Legend em todos os gráficos com mais de 1 cor; `ReferenceLine x=0` no divergente.
- Fórmulas iguais às de DECISOES ("margem proxy"); venda acima da tabela não abate desconto (prêmio separado).
- Eficiência: O(n) no geral. `capturaPorCanal` é O(canais × n) e `posicionamentoPorCategoria` usa spread por produto (O(k²) por categoria), ambos irrelevantes com 215 produtos.

## Resumo dos achados
| # | Sev. | Tema |
|---|---|---|
| 01 | média | "Desconto" mistura desconto real com reajuste de tabela posterior à venda |
| 02 | média | Histograma: 8 rótulos com `interval={0}` se sobrepõem em 360px |
| 03 | média | Conclusões fixas na narrativa |
| 04 | baixa | KPI principal mostra o índice simples (1,07, inflado por Tênis sem venda) |
| 05 | baixa | Helper local `fmtIndice` em vez de `fmtDec2` |
| 06 | baixa | Um preço de concorrente ≤ 0 exclui o produto inteiro |
| 07 | baixa | Robustez para mais de um snapshot de preços |
| 08 | baixa | Detalhes de gráfico |
| 09 | baixa (info, líder) | 5 vendas anteriores à `data_criacao` do produto |

---

## QA-04.01 — média — "desconto" medido contra o preço de tabela de hoje
- **Arquivos:** `index.tsx:21-23,71-75,94,187-196`; `metrics.ts:111`
- **Problema:** `desconto = qtd × max(0, preco_atual − preco_unitario)`, mas `preco_atual` é a tabela **de hoje** e a venda é de dez/jan. Se a tabela subiu depois da venda, a diferença aparece como "desconto concedido". O headline afirma como fato que "R$ 38.619,15 **saíram em descontos**", e a ação "travar desconto" parte disso. A ressalva existe, mas só na nota de rodapé (`index.tsx:200`).
- **Correção sugerida:** chamar o KPI de "Diferença vs tabela atual (proxy de desconto)" ou deixar a ressalva visível no próprio KPI/headline ("medido contra a tabela de hoje"). Vale pedir ao líder um registro em DECISOES de que não há histórico de preço de tabela.
- dono: T3-pricing
- verificado: sim (2026-11-19) — KPI "Desconto vs tabela atual (proxy)"; página: "Contra a tabela de hoje… (proxy de desconto)". Pendente só o registro em DECISOES (líder).

## QA-04.02 — média — eixo X do histograma em 360px
- **Arquivo:** `charts/DistribuicaoIndiceChart.tsx:26`
- **Problema:** 8 rótulos ("< −5%", "−5 a −2%", …, "+5 a +10%", "> +10%") com `interval={0}` (todos forçados) em fonte 11px. Em 360px, a área útil do gráfico fica em ~250px (360 − 2×16 de margem da página − 2×16 do card − 36 do eixo Y − 8 de margem), ou ~31px por faixa. "+5 a +10%" ocupa ~50px em 11px, então os rótulos se sobrepõem. Recharts não esconde ticks quando `interval={0}`.
- **Correção sugerida:** rótulos curtos (ex.: "<−5", "−5/−2", "−2/0", "=", "0/2", "2/5", "5/10", ">10", com "% vs média" no subtítulo), ou `angle={-35}` + `textAnchor="end"` + `height={48}`, ou layout horizontal (barras deitadas) abaixo de `sm`. Obs.: `ConcorrentesChart.tsx:15` tem o mesmo risco, menor ("Mercado Livre" ~75px em ~62px por coluna); `tickFormatter` que quebre ou abrevie para "M. Livre" resolve.
- dono: T3-pricing
- verificado: sim (2026-11-19) — rótulos curtos (≤ 6 caracteres) + `angle={-35}` + `height={44}`; "M. Livre". Verificado no código; não houve verificação visual em 360px (sem navegador nesta rodada).

## QA-04.03 — média — conclusões fixas na narrativa
- **Arquivo:** `index.tsx:52,120,189-191`
- **Problema:** julgamentos que não dependem dos dados: "A tabela não é o problema" (com índice ponderado 1,15 o texto continuaria igual), "renderia **só** R$ X" (título e Insight), "padrão de preço **dobrado**, provável erro de cadastro" (fixo, só correto porque o índice médio do grupo é 2,00). O resto da narrativa já é ramificado (`amplitudeOk`, `mA.comVenda`), o que é bom.
- **Correção sugerida:** ramificar por limiar ("A tabela não é o problema" só se `|indicePonderado − 1| < 0,03`; "só" se `ganhoOpp < 10% do desconto`; "dobrado" só se `mA.indiceMedio ≥ 1,9`, senão "X× o mercado").
- dono: T3-pricing
- verificado: sim (2026-11-19) — limiares `PARIDADE_NARRATIVA` 3%, `oppPequena` < 10%, "dobrado" só com índice médio em [1,9; 2,1].

## QA-04.04 — baixa — índice exibido como valor principal
- **Arquivo:** `index.tsx:76-81`
- **Problema:** o valor grande do KPI é a média simples (1,07), inflada por 15 Tênis a 2,00× **sem nenhuma venda**; o ponderado (1,01), que a própria Insight usa como conclusão, fica no delta. O executivo lê "7% mais caros que o mercado", ao contrário da mensagem da seção.
- **Correção sugerida:** trocar os dois (valor = ponderado pela receita; delta = "média simples 1,07, inflada por Tênis") ou excluir produtos sem venda da média simples.
- dono: T3-pricing
- verificado: sim (2026-11-19) — valor = ponderado (1,01); delta com média simples e média sem os 30 sem venda; página confere.

## QA-04.05 — baixa — `fmtIndice` local
- **Arquivo:** `index.tsx:13` (usado em 78, 79, 120, 156, 189, 195)
- **Problema:** o DESIGN_SYSTEM proíbe formatadores locais ("Use SEMPRE estes"). `lib/format.ts` já tem `fmtDec2` (pedido T3-01, atendido), que dá o mesmo resultado (testado em `tests/format.test.ts`).
- **Correção sugerida:** substituir `fmtIndice` por `fmtDec2` e fechar a tarefa T3-01.
- dono: T3-pricing
- verificado: sim (2026-11-19) — `fmtIndice` removido; `fmtDec2` em todos os usos (grep sem `toLocaleString`/`Intl.` nas seções).

## QA-04.06 — baixa — preço de concorrente inválido exclui o produto
- **Arquivo:** `metrics.ts:69`
- **Problema:** `if (!m || m.media <= 0 || m.minimo <= 0) continue;`: uma única linha com `preco_concorrente = 0` (o CHECK do banco permite `>= 0`) faz o produto sumir de todos os índices, mesmo com outros 3 concorrentes válidos (testado). Em `comparacaoConcorrentes` a linha é ignorada, então os dois tratamentos são inconsistentes.
- **Correção sugerida:** filtrar `preco_concorrente > 0` em `mercadoPorProduto` (linha a linha).
- dono: T3-pricing
- verificado: sim (2026-11-19) — `precosVigentes` ignora preço ≤ 0 linha a linha; teste atualizado (P1 permanece, média 115).

## QA-04.07 — baixa — mais de uma coleta de preço
- **Arquivo:** `metrics.ts:49-61,278-293`
- **Problema:** hoje há uma só coleta (11/01). Com uma segunda carga, `mercadoPorProduto` e `comparacaoConcorrentes` misturariam datas (média de preços antigos e novos) e contariam o mesmo concorrente duas vezes por produto.
- **Correção sugerida:** usar só a coleta mais recente por (produto, concorrente), ou documentar a premissa "um snapshot" em `metrics.ts`/kpis.md (já está em kpis.md:8, mas não há proteção no código).
- dono: T3-pricing
- verificado: sim (2026-11-19) — `precosVigentes` mantém só a coleta mais recente por (produto, concorrente); teste novo.

## QA-04.08 — baixa — detalhes de gráfico
- `charts/DescontoCategoriaChart.tsx:38`: o raio vai só na série "acima" (última da pilha). Em categorias sem desconto "acima", a ponta visível (abaixo/paridade) fica quadrada. Aceitável; para resolver, calcular o raio por `Cell` conforme o último segmento não-zero.
- `charts/DescontoCategoriaChart.tsx:24` e `PosicionamentoCategoriaChart.tsx:25`: `GRID` (só horizontal) em gráfico de barras deitadas desenha linhas paralelas às barras, sem função de leitura. Nas outras seções usou-se `vertical horizontal={false}`. Padronizar e pedir ao líder para registrar no DESIGN_SYSTEM (ver QA-02.09/QA-03.07).
- `charts/DescontoCategoriaChart.tsx:18`, `PosicionamentoCategoriaChart.tsx:14`: altura mínima 220 em vez de `CHART_HEIGHT` (280). Pequena inconsistência visual.
- dono: T3-pricing
- verificado: sim (2026-11-19) — grid `vertical horizontal={false}`, altura mínima `CHART_HEIGHT`, raio no último segmento não-zero via `shape`.

## QA-04.09 — baixa (informativo) — qualidade de dados
- **Fonte:** SQL — 5 vendas (R$ 325,88, 2 produtos) têm `data_venda` anterior a `produtos.data_criacao`.
- **Problema:** é inconsistência de cadastro, sem impacto relevante nos KPIs.
- **Correção sugerida:** registrar em DECISOES ("Problemas de dados conhecidos").
- dono: T1-lider
- verificado: não (n/a — fora do escopo por decisão do coordenador; fica como informação para o líder)
