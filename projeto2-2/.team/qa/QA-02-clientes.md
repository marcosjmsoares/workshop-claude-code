# QA-02 — Seção Clientes & Comportamento (T07)

Auditor: T5-qa · Data: 2026-11-19 · Escopo: `sections/clientes/**` (metrics.ts, index.tsx, charts/*, kpis.md).
Testes: `tests/clientes.test.ts` (35 testes, incluindo 1 `it.fails` que documenta QA-02.05).

## Conferência numérica (MCP `execute_sql`, só SELECT): todos os números batem
| KPI | kpis.md / status | SQL |
|---|---|---|
| Ativos / cadastrados / recentes 7d | 50 / 50 / 50 | 50 / 50 / 50 |
| Receita média / mediana | R$ 19.437,66 / R$ 19.104,78 | 19.437,66 / 19.104,78 |
| Máx / mín / razão | 30.716,63 / 9.665,29 / 3,2× | idem / 3,178 |
| Compras por cliente (mín–máx) / dias com compra | 60,4 (36–81) / 25,7 | 60,40 (36–81) / 25,72 |
| Top 10: receita / participação / maior cliente | R$ 260.612,04 / 26,8% / 3,2% | 260.612,04 / 0,2682 / 0,0316 |
| Clientes para 80% | 37 | 37 |
| Omnicanal / 60–90% online / % online global / mediana | 50 / 46 / 72,6% / — | 50 / 46 / 0,7259 / 0,7207 |
| Estados / maior | 22 / AM R$ 79.474,67 (8,2%), 4 clientes | 22 / AM 79.474,67 (0,0818), 4 |
| Safras 2022–2025 | 18.134 (3) · 19.367 (21) · 20.562 (11) · 18.973 (15) | idem |
| Categoria preferida | Moda 30 · Acessórios 9 · Áudio 6 · Cozinha 2 · Casa 2 · Beleza 1 | idem |
| Categorias distintas por cliente | 9,9 | 9,90 |
| Vendas com id_cliente fora do cadastro | 0 | 0 |

## Conformidade verificada (OK)
- **QA-01.15:** `metrics.ts` importa só `import type` de `@/lib/types` e `diaKey` de `@/lib/format` (teste automático em `tests/clientes.test.ts`).
- Design system: nenhum hex solto; todas as cores vêm de `lib/design.ts` (`ACCENT`, `MUTED_MARK`, `CANAL_COLOR.ecommerce`); um eixo Y por gráfico; `ChartTooltip` em todos os gráficos; `Legend` no único gráfico com 2 cores (Concentração); ranking em uma cor só; `ResponsiveContainer` + `CHART_HEIGHT`; `AXIS`/`GRID` espalhados; `BAR_RADIUS_*` e `maxBarSize`.
- Cor segue a entidade: histograma de % online usa `CANAL_COLOR.ecommerce`.
- Formatação só por `lib/format.ts`; agrupamento por dia via `diaKey`; `diasEntre` usa `Date.UTC` sobre a chave (sem fuso).
- Eficiência: todas as agregações são O(n) com `Map`/`Set` (`resumoPorCliente`, `categoriaPreferida` = O(n + c·k log k)). O filtro do histograma é O(10²), irrelevante.
- Fronteira com Vendas respeitada: não exibe receita total nem ticket médio global.
- Payload para o client: `ConcentracaoChart` recebe nome só para o top 10; os demais vão como "Nº cliente".
- Órfãos: venda com produto órfão entra na receita do cliente e vira "Sem cadastro" na preferência; id_cliente fora do cadastro vira linha "Sem cadastro" (testado).

## Resumo dos achados
| # | Sev. | Tema |
|---|---|---|
| 01 | média | Nomes de clientes reais em página sem autenticação (LGPD) |
| 02 | média | Narrativa com conclusões fixas que não dependem dos dados |
| 03 | média | Headline usa `todosOmni` para afirmar "Todos os N clientes compraram" |
| 04 | baixa | `diasJanela` conta dias com venda, não dias de calendário |
| 05 | baixa | `concentracao` depende de o resumo chegar ordenado |
| 06 | baixa | `Math.max(...xs)` com spread (limite de pilha em escala) |
| 07 | baixa | `canalPorCliente` não é usada e exporia o nome de todos os clientes |
| 08 | baixa | "Cadastrados" é identificado pelo nome "Sem cadastro" |
| 09 | baixa | Ajustes de texto e grid |

---

## QA-02.01 — média — dados pessoais expostos
- **Arquivo:** `sections/clientes/index.tsx:50-56,144-159` (DataTable top 10) e `:44-49` (rótulos do tooltip)
- **Problema:** o dashboard não tem autenticação e publica o nome completo dos 10 maiores clientes junto com o gasto, o nº de compras e o % online de cada um. É dado pessoal associado a comportamento de compra (LGPD: finalidade e minimização). O comentário "dado pessoal mínimo" não se sustenta: para a pergunta de negócio (concentração) o nome não é necessário.
- **Correção sugerida:** exibir o identificador (`id_cliente`) ou um pseudônimo/iniciais ("Ana S.", "Cliente #12") mais o estado. Se o nome for requisito do executivo, deixar a decisão registrada pelo líder em `DECISOES.md` e mostrar só com autenticação. Ajustar também o rótulo do tooltip do `ConcentracaoChart`.
- dono: T4-clientes
- verificado: sim (2026-11-19) — `pseudonimo()` no resumo; GET na página real: 0 de 50 nomes completos, 0 de 72 sobrenomes/nomes (≥5 letras), 10 pseudônimos "Cliente xxxxxx". Testado.

## QA-02.02 — média — conclusões fixas na narrativa
- **Arquivo:** `sections/clientes/index.tsx:61-63` (headline), `:101` (título), `:164-174` (Insight)
- **Problema:** os números vêm dos dados, mas os julgamentos estão fixos no texto: "a receita é pulverizada", "os 10 maiores somam **só**", "o risco não é concentração", "Receita sem dono", "A carteira é saudável e não depende de poucos nomes", "crescer exige gente nova — não reter quem já está". Se os dados mudarem (por exemplo, top 10 com 60%), o texto passa a afirmar o contrário dos números. O DESIGN_SYSTEM exige "textos gerados a partir dos dados". Além disso, "não reter quem já está" é uma recomendação forte, tirada de uma janela de só 30 dias, sem dado de retenção.
- **Correção sugerida:** derivar o adjetivo de limiares explícitos (ex.: `shareTop < 2 × shareIgual` → "pulverizada"; senão "concentrada") e ramificar headline, título e Insight. Trocar "não reter quem já está" por "além de reter" e explicar que a janela de 30 dias não permite medir churn.
- dono: T4-clientes
- verificado: sim (2026-11-19) — `nivelConcentracao` (limiares 1,5/2,0 testados) ramifica headline, título e Insight; "além de reter os atuais" na página.

## QA-02.03 — média — condição errada no headline
- **Arquivo:** `sections/clientes/index.tsx:41,60`
- **Problema:** `todosOmni = omni.grupos.ambos.clientes === ativos.ativos` controla o trecho "Todos os N clientes compraram na janela". Se 40 de 50 clientes cadastrados comprarem e todos os 40 forem omnicanal, o headline diz "Todos os 40 clientes compraram na janela", o que dá a entender 100% de ativação quando ela é de 80%. Hoje o valor sai certo só porque, nos dados atuais, ativos = cadastrados = omnicanal = 50.
- **Correção sugerida:** usar `ativos.ativos === ativos.cadastrados` para "Todos os N clientes compraram" e manter `todosOmni` só para ", usaram os dois canais". Senão, escrever "N de M clientes compraram".
- dono: T4-clientes
- verificado: sim (2026-11-19) — `todosAtivos = ativos === cadastrados`; página: "Todos os 50 clientes cadastrados compraram…".

## QA-02.04 — baixa — `diasJanela` não é a janela de calendário
- **Arquivo:** `sections/clientes/metrics.ts:137,143`; usado em `index.tsx:87,173`
- **Problema:** `diasJanela` = nº de dias distintos **com venda**. Hoje dá 30 porque há venda todos os dias, mas o rótulo "compra em X de **N dias**" e o "em N dias" do Insight descrevem dias de calendário. Na fixture: a janela tem 30 dias de calendário e a função devolve 4 (o teste documenta isso).
- **Correção sugerida:** `diasEntre(inicioJanela, fimJanela(vendas)) + 1`, ou renomear o campo para `diasComVenda` e ajustar o texto.
- dono: T4-clientes
- verificado: sim (2026-11-19) — `diasJanela` = calendário via `inicioJanela`/`fimJanela`; teste espera 30.

## QA-02.05 — baixa — `concentracao` pressupõe entrada ordenada
- **Arquivo:** `sections/clientes/metrics.ts:151-163`
- **Problema:** o ranking, o top N e o `clientesPara80` assumem que `resumo` já vem ordenado por receita desc (o que só vale para a saída de `resumoPorCliente`). Uma função pura exportada não deveria depender disso: recebendo o array invertido, o "top 1" passa a ser o menor cliente. Há um teste `it.fails` cobrindo o caso.
- **Correção sugerida:** `const ativos = resumo.filter(r => r.receita > 0).sort((a, b) => b.receita - a.receita)`. Depois da correção, trocar o `it.fails` por `it` em `tests/clientes.test.ts` (a troca fica com o QA).
- dono: T4-clientes
- verificado: sim (2026-11-19) — ordena sobre cópia; teste `it.fails` virou `it` e verifica que a entrada não é mutada.

## QA-02.06 — baixa — spread em `Math.max/min`
- **Arquivo:** `sections/clientes/metrics.ts:129-130,140-141,254`; `index.tsx:139`
- **Problema:** `Math.max(...xs)` estoura a pilha a partir de ~10⁵ elementos. Com 50 clientes é irrelevante, mas `frequencia` escala com o nº de clientes.
- **Correção sugerida:** usar `reduce` (como já é feito em `recenciaMax`).
- dono: T4-clientes
- verificado: sim (2026-11-19) — `maxOf`/`minOf` com reduce; index usa reduce.

## QA-02.07 — baixa — código morto com PII
- **Arquivo:** `sections/clientes/metrics.ts:209-214`
- **Problema:** `canalPorCliente` não é usada. Se alguém a passar a um gráfico, envia ao browser o nome de **todos** os clientes.
- **Correção sugerida:** remover a função, ou devolver `id_cliente` em vez de `nome`.
- dono: T4-clientes
- verificado: sim (2026-11-19) — `canalPorCliente` removida; teste e import removidos.

## QA-02.08 — baixa — identificação de cliente cadastrado pelo nome
- **Arquivo:** `sections/clientes/metrics.ts:102,240`
- **Problema:** `cadastrados` usa `r.nome !== SEM_CADASTRO` e `porSafra` usa `r.safra === "—"` como marcador. Um cliente real chamado "Sem cadastro" (ou um nome nulo tratado assim no futuro) seria contado errado.
- **Correção sugerida:** acrescentar `cadastrado: boolean` ao `ClienteResumo`.
- dono: T4-clientes
- verificado: sim (2026-11-19) — campo `cadastrado` (testado com id_cliente órfão).

## QA-02.09 — baixa — ajustes menores
- `index.tsx:101`: o título "Receita sem dono" é ambíguo (dá a entender receita sem cliente associado). Sugestão: "Receita bem distribuída…".
- `index.tsx:101`: "do 1º ao {ranking.length}º" usa `concentracao` (receita > 0), enquanto o KPI usa `ativos` (compras > 0). Só divergem com venda de preço 0, mas convém usar a mesma base.
- `charts/RankingHorizontalChart.tsx:31`: grid vertical. O DESIGN_SYSTEM pede "grid só horizontal"; em barras horizontais a grade do eixo de valor é vertical, o que é aceitável. Peça ao líder para registrar essa exceção no DESIGN_SYSTEM.
- `charts/ConcentracaoChart.tsx:27` e `SafraChart.tsx:10`: `data.find` a cada hover é O(n). Irrelevante com 50 pontos.
- dono: T4-clientes
- verificado: sim (2026-11-19) — título "Receita bem distribuída…" na página; exceção de grid registrada no DESIGN_SYSTEM (T4-02).
