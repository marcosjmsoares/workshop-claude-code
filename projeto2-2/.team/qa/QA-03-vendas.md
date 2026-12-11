# QA-03 — Seção Vendas & Receita (T07)

Auditor: T5-qa · Data: 2026-11-19 · Escopo: `sections/vendas/**`.
Testes: `tests/vendas.test.ts` (23 testes, incluindo 1 `it.fails` que documenta QA-03.02).
Também confirmei os textos na página real (GET em http://localhost:3000, servidor do líder).

## Conferência numérica (MCP `execute_sql`, só SELECT)
| KPI | kpis.md / status | SQL | Página renderizada |
|---|---|---|---|
| Receita / vendas / unidades | 971.883,10 / 3.020 / 4.322 | idem | — |
| Ticket (geral · e-com · loja) | 321,82 · 327,37 · 307,97 | idem | — |
| % e-commerce (receita) | 72,6% | 0,7259 | — |
| Dias / janela | 30 / 13/12→11/01 | idem | — |
| Categorias top 3 | Moda 248.124,15 · Áudio 134.867,29 · Acessórios 120.909,94 | idem | — |
| Sem cadastro | 20 vendas / 4.240,01 | idem | — |
| Vendas por dia | 100–102 | 100–102 | — |
| Festas (média/dia) | 33.859,16 · 31.827,82 · 31.095,06 | idem | — |
| MM7 último dia | 32.362,77 | 32.362,77 | — |
| Dia da semana | Sex 27.674,94 (−14,6%), Ter 34.753,61 | **Sex 27.674,94; Qua (isodow 3) 34.753,61** | "−14,6%" |
| **Produto líder** | **Fone de Ouvido Esportivo R$ 118.263,36 (12,2%)** | por id: **Camisa Social 115.794,92 (11,9%)**; Fone 114.268,47 | **Camisa Social, 11,9%** |
| **Top 3 produtos** | **30,6%** | por id: **30,2%** | **30,2%** |
| Produtos vendidos | 205 | 205 ids distintos, **dos quais 20 são órfãos** | "de 205 produtos" |

## Conformidade verificada (OK)
- QA-01.15: `metrics.ts` importa só `diaKey` e tipos (teste automático).
- Dias agrupados por `diaKey`; `Date.UTC` só para dia da semana e para avançar o calendário; série diária preenche dias sem venda com 0; MM7 inclui os dias zerados; `dias` = dias de calendário. Tudo testado.
- Média por dia da semana = total ÷ ocorrências de calendário (5 sáb/dom, 4 dos demais), e não o total bruto. Correto e testado.
- Design: sem hex solto; um eixo Y por gráfico; `ChartTooltip` em todos; `Legend` nos gráficos com 2 séries/cores; `CANAL_COLOR` por canal; ranking de uma cor com "Sem cadastro" em `MUTED_MARK`; `ReferenceArea`/`ReferenceLine` com tokens CSS.
- Órfãos incluídos na receita total e mostrados como "Sem cadastro" (sempre por último), com nota de rodapé.
- Eficiência: O(n) por agregação. `receitaDiaria` roda 3× (direto, em `receitaPorDiaSemana` e em `efeitoFestas`), o que é desprezível com 30 dias.

## Resumo dos achados
| # | Sev. | Tema |
|---|---|---|
| 01 | alta | kpis.md/status documentam o produto líder e o top 3 com agrupamento por **nome**; o código agrupa por **id** (55 nomes duplicados) |
| 02 | média | `PERIODOS_FESTAS` fixo em 2025/26 |
| 03 | alta | "Sexta é o dia mais fraco" vem dos dias seguintes a feriados (n = 4); a ação recomendada se apoia nesse artefato |
| 04 | média | Conclusões fixas na narrativa (Insight e rodapés) |
| 05 | média | "de 205 produtos" conta 20 ids órfãos como produtos |
| 06 | baixa | Janela < 7 dias: dia sem ocorrência vira "dia mais fraco" (−100%) |
| 07 | baixa | Texto fixo "4 dos demais dias" e chave React por nome |
| 08 | baixa | Erro de digitação no kpis.md (Ter × Qua) |

---

## QA-03.01 — alta — líder e top 3 de produtos divergem entre documentação e tela
- **Arquivos:** `sections/vendas/kpis.md:19`, `.team/status/vendas.md` (KPI "Top 3 produtos"), `metrics.ts:198-203`
- **Problema:** a tabela `produtos` tem **55 nomes duplicados** com ids, marcas e preços diferentes (ex.: "Fone de Ouvido Esportivo" = 2 ids, 2 marcas, R$ 192,99 e R$ 1.428,99). O kpis.md diz "líder Fone de Ouvido Esportivo R$ 118.263,36 (12,2%), top 3 = 30,6%", que é o resultado agrupando por **nome**. O código agrupa por `id_produto` e a página mostra **"Líder: Camisa Social (Moda), 11,9%"** e **"30,2%"**. O Documentador vai copiar números que não aparecem na tela.
- **Correção sugerida:** manter o agrupamento por id (ids diferentes com marcas e preços diferentes são SKUs diferentes), corrigir o kpis.md e o status (Camisa Social 115.794,92 / 11,9%; top 3 = 30,2%) e, no ranking, mostrar marca ou id quando o nome se repetir (ex.: "Fone de Ouvido Esportivo · MarcaX"), para o leitor não ver dois "Fone…" sem distinção. Avisar T9-docs.
- dono: T2-vendas
- verificado: sim (2026-11-19) — `rotulo` desambigua homônimos ("Nome · Marca", "(id)" se colidir; testado); kpis.md/status corrigidos; página: "Líder: Camisa Social (Moda), 11,9%" e "30,2%".

## QA-03.02 — média — períodos de festas fixos
- **Arquivo:** `sections/vendas/metrics.ts:284-288`; usado em `index.tsx:42,53-54,106,117,193`
- **Problema:** as datas 2025-12-13…2026-01-11 estão no código. Se a carga trouxer outra temporada (ou a janela andar), os três períodos ficam com `dias = 0` e média 0 (teste `it.fails` demonstra). Consequências: `preVsPos = variacao(0, 0) = 0`, título "pré-Natal rodou 0,0%", rodapé com R$ 0,00 e a `ReferenceArea` com x1/x2 fora do domínio.
- **Correção sugerida:** derivar os períodos do ano da janela (`Natal = AAAA-12-25`, `Ano-Novo = (AAAA+1)-01-01`, pré = início da janela → 24/12, pós = 02/01 → fim) e esconder o card/frase quando algum período tiver `dias === 0`.
- dono: T2-vendas
- verificado: sim (2026-11-19) — `periodosFestas()` deriva do ano e recorta à janela (testado com outra temporada, janela sem festas e recorte); `it.fails` virou `it`.

## QA-03.03 — alta — "Sexta é o dia mais fraco" é artefato de feriado
- **Arquivos:** `sections/vendas/index.tsx:51,168,175-178,192-193`; `metrics.ts:254-275`
- **Problema:** cada dia útil tem só **4** ocorrências na janela, e os feriados caem todos na quinta (25/12 e 01/01). As sextas são 19/12 R$ 35.881, **26/12 R$ 25.753**, **02/01 R$ 20.639** e 09/01 R$ 28.427: duas das quatro são o dia seguinte a feriado. Sem elas a sexta fica em ~R$ 32,2 mil, na média diária (R$ 32,4 mil). Do mesmo jeito, a quinta é inflada por 01/01 (R$ 40.317). Com n = 4 e esse viés, a conclusão "Sexta é o dia mais fraco: −14,6%" e a ação "campanha dedicada à sexta-feira" (Insight) não se sustentam. O método (média por ocorrência) está correto; o problema é a interpretação.
- **Correção sugerida:** (a) excluir ou marcar 24–26/12 e 31/12–02/01 no cálculo por dia da semana, ou mostrar as duas versões; (b) exibir `n = ocorrências` no tooltip/rodapé; (c) só gerar a frase "X é o dia mais fraco" quando a diferença for robusta (ex.: o mesmo dia segue mais fraco sem os dias de feriado) e, caso contrário, dizer "sem padrão semanal claro na janela"; (d) retirar a recomendação de campanha por dia da semana enquanto não houver mais semanas de dados.
- dono: T2-vendas
- verificado: sim (2026-11-19) — `diasFestivos` + `receitaPorDiaSemana(excluir)` + `padraoSemanal` (testados); página: "Sem padrão semanal robusto: a sexta-feira fraca era efeito dos feriados"; recomendação de campanha removida.

## QA-03.04 — média — narrativa com conclusões fixas
- **Arquivo:** `sections/vendas/index.tsx:111-112,185-194`
- **Problema:** (a) o rodapé "a oscilação vem do ticket, não do volume" e o Insight "o volume é estável" estão fixos no texto. Hoje são verdadeiros (CV diário da receita 15,1% contra 0,65% do nº de vendas, via SQL), mas não são calculados. (b) "A receita depende de poucos itens… ruptura de estoque em qualquer um deles derruba o mês" também é fixo: com top 3 = 30,2%, perder um item tira ~12%, o que não "derruba o mês". (c) "deve concentrar o investimento de aquisição" no e-commerce é afirmado sem dado de custo de aquisição.
- **Correção sugerida:** calcular o CV de receita e de vendas por dia em `metrics.ts` e ramificar o texto por limiar; trocar "derruba o mês" por "tira até X% da receita" (usando o share do líder); suavizar a recomendação de aquisição ("avaliar priorizar…").
- dono: T2-vendas
- verificado: sim (2026-11-19) — `variabilidadeDiaria` (testada) controla as frases; "derruba o mês" não aparece mais na página; aquisição suavizada.

## QA-03.05 — média — contagem de produtos inclui ids órfãos
- **Arquivo:** `sections/vendas/index.tsx:68,134` (`ranking.length`)
- **Problema:** "3 de 205 produtos": os 205 ids distintos vendidos incluem **20 ids órfãos** (sem cadastro). Produtos cadastrados com venda = 185. Pela DECISOES, órfãos entram na receita, mas não deveriam ser contados como "produtos" do catálogo.
- **Correção sugerida:** `ranking.filter(p => p.categoria !== SEM_CADASTRO).length` no texto, ou "205 SKUs (20 sem cadastro)".
- dono: T2-vendas
- verificado: sim (2026-11-19) — `produtosCadastradosVendidos` (testado); página: "3 maiores de 185 produtos cadastrados".

## QA-03.06 — baixa — dia da semana sem ocorrência
- **Arquivo:** `metrics.ts:265-273`; `index.tsx:51`
- **Problema:** com uma janela < 7 dias, os dias sem ocorrência saem com `receitaMediaDia = 0` e `vsMedia = −1`, e o `reduce` do index os elege como "dia mais fraco: −100,0%" (testado).
- **Correção sugerida:** filtrar `ocorrencias > 0` antes de escolher o mais fraco/forte e no gráfico.
- dono: T2-vendas
- verificado: sim (2026-11-19) — index filtra `ocorrencias > 0`; `padraoSemanal` nunca é robusto com dia sem ocorrência (testado).

## QA-03.07 — baixa — detalhes de implementação
- `index.tsx:171`: "e 4 dos demais dias" está fixo; usar as `ocorrencias` reais.
- `charts/RankingBarChart.tsx:31`: `key={d.nome}` pode duplicar com produtos homônimos (QA-03.01) e gerar aviso de chave React. O eixo Y de categoria com rótulos repetidos também deixa barras indistinguíveis. Usar `id_produto` como chave e rótulo desambiguado.
- `index.tsx:56-57`: `Math.min/max(...vendasDia)` com spread é ok para 30 dias.
- `charts/RankingBarChart.tsx:25`: grid vertical em barras horizontais (mesma observação de QA-02.09: pedir ao líder para registrar a exceção no DESIGN_SYSTEM).
- dono: T2-vendas
- verificado: sim (2026-11-19) — n real por dia no rodapé; `RankingBarChart` com chave/contexto por `id`; grid registrado no DESIGN_SYSTEM.

## QA-03.08 — baixa — kpis.md
- **Arquivo:** `sections/vendas/kpis.md:20`
- **Problema:** "Ter R$ 34.753,61 (+7,3%)". O valor 34.753,61 é de **quarta-feira** (ISO dow 3); terça = R$ 32.032,30.
- **Correção sugerida:** corrigir o rótulo para "Qua".
- dono: T2-vendas
- verificado: sim (2026-11-19) — kpis.md "Qua".
