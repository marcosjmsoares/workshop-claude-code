# KPIs — Vendas & Receita (dono: T2-vendas)

Pergunta de negócio: **quanto vendemos, onde, quando e o que puxa a receita?**
Fonte: `vendas` (+ `produtos` para categoria/nome). Janela: 2025-12-13 → 2026-01-11 (30 dias).
Receita de uma linha = `vendas.quantidade × vendas.preco_unitario` (preço praticado). 1 linha = 1 venda (sem id de pedido).
Funções em `sections/vendas/metrics.ts`. Valores validados via MCP `execute_sql` (somente SELECT) e conferidos na página renderizada (GET localhost:3000) em 2026-11-19, após QA-03.

| # | KPI | Fórmula | Fonte | Função | Valor validado | Interpretação |
|---|---|---|---|---|---|---|
| 1 | **Receita total** | Σ qtd × preco_unitario (inclui 20 vendas sem cadastro) | vendas.quantidade, vendas.preco_unitario | `resumoVendas().receita` | **R$ 971.883,10** | Faturamento bruto do período (sem custo → não é margem). |
| 2 | **Nº de vendas** | count(id_venda) | vendas.id_venda | `resumoVendas().vendas` | **3.020** | Volume de transações (linhas). |
| 3 | **Ticket médio** | receita total ÷ nº de vendas | vendas | `resumoVendas().ticketMedio` | **R$ 321,82** | Valor médio por venda. Dono oficial deste KPI = Vendas. |
| 4 | Unidades | Σ quantidade (e unidades/venda) | vendas.quantidade | `resumoVendas().unidades` | **4.322** (1,43 un./venda) | Volume físico. |
| 5 | Receita média por dia | receita ÷ dias de calendário da janela | vendas.data_venda (`diaKey`) | `resumoVendas().receitaMediaDia` | **R$ 32.396,10** | Ritmo diário; base de comparação para dia da semana. |
| 6 | **Participação do e-commerce** | receita ecommerce ÷ receita total | vendas.canal_venda | `mixPorCanal()` | **72,6%** da receita (71,4% das vendas) | Peso do canal digital. |
| 7 | Mix por canal (receita, vendas, ticket) | agrupado por canal_venda | vendas.canal_venda | `mixPorCanal()` | E-com R$ 705.486,21 / 2.155 / R$ 327,37 · Loja R$ 266.396,89 / 865 / R$ 307,97 (ticket e-com +6,3%) | E-commerce é o motor e tem ticket maior. |
| 8 | Receita diária + MM7 | Σ receita por `diaKey(data_venda)`; média móvel 7 dias (dias sem venda = 0) | vendas.data_venda | `receitaDiaria()` | 30 pontos; MM7 do último dia R$ 32.362,77; 100–102 vendas/dia | Volume é quase constante: oscilação vem do ticket. |
| 9 | Receita por categoria | Σ receita por produtos.categoria; id órfão → "Sem cadastro" | vendas ⟕ produtos.categoria | `receitaPorCategoria()` | Moda R$ 248.124,15 · Áudio R$ 134.867,29 · Acessórios R$ 120.909,94 → top 3 = **51,8%**; Sem cadastro R$ 4.240,01 (20 vendas) | Onde está a receita por linha de produto. |
| 10 | Top produtos / concentração | ranking por receita agrupado por **id_produto** (SKU); share top N; homônimos exibidos como "Nome · Marca" | vendas ⟕ produtos.nome_produto, produtos.marca | `rankingProdutos()`, `concentracaoTopN()`, `produtosCadastradosVendidos()` | 205 ids vendidos = **185 produtos cadastrados** + 20 órfãos. Top 3: Camisa Social R$ 115.794,92 (11,9%), Fone de Ouvido Esportivo · Consul R$ 114.268,47 (11,8%), Necessaire R$ 63.668,43 (6,6%) = **30,2%**; líder = **Camisa Social, 11,9%** | Risco de concentração/ruptura. Atenção: `produtos` tem 55 nomes repetidos com ids, marcas e preços diferentes, que são SKUs distintos. Agrupar por nome daria outros números (ex.: "Fone…" 12,2%), que **não** são os da tela. |
| 11 | Padrão por dia da semana | receita do dia da semana ÷ nº de ocorrências na janela, **sem os dias de festas** (véspera, feriado e dia seguinte: 24, 25, 26/12, 31/12, 01/01, 02/01); vs média dos dias restantes. "Dia mais fraco" só é afirmado se for o mesmo com e sem festas, ficar ≤ −5% e os 7 dias tiverem ocorrência | vendas.data_venda (Date.UTC sobre as partes da string) | `diasFestivos()`, `receitaPorDiaSemana(vendas, excluir)`, `padraoSemanal()` | Janela inteira: Sex R$ 27.674,94 (−14,6%), Qua R$ 34.753,61 (+7,3%). Sem festas (n: Seg 4, Ter 4, Qua 2, Qui 2, Sex 2, Sáb 5, Dom 5): Sex R$ 32.153,84 (−1,8%), Qui −6,6%, Qua +14,3% → **sem padrão robusto** | A "sexta fraca" vinha de 26/12 e 02/01 (dias seguintes aos feriados). Excluir só 24, 25, 31/12 e 01/01 deixa a sexta em −13,5%, porque o efeito está no dia seguinte; por isso o dia seguinte também é excluído. |
| 12 | Efeito Natal/Ano-Novo | receita média/dia por período **derivado do ano dos dados**: Pré-Natal início→24/12, Natal→Ano-Novo 25/12–01/01, Pós-festas 02/01→fim (recortados à janela) | vendas.data_venda | `periodosFestas()`, `efeitoFestas()` | R$ 33.859,16 · R$ 31.827,82 · R$ 31.095,06 → pré-Natal **+8,9%** vs pós (ticket 336,35 → 308,18) | Sazonalidade distorce comparações semana a semana. |
| 13 | Variabilidade diária | CV (desvio-padrão populacional ÷ média) da receita e do nº de vendas por dia | vendas | `variabilidadeDiaria()` | receita **15,1%**, nº de vendas **0,6%** (100–102/dia) | Volume estável (CV < 5% e receita ≥ 2× mais variável) → a oscilação vem do ticket. A frase só aparece se a condição for verdadeira. |

## Fronteiras
- Não analisa preço vs concorrência nem desconto (→ Pricing) nem receita por cliente/concentração de clientes (→ Clientes).
- Outras seções que citarem receita total/ticket médio devem usar as fórmulas 1 e 3 acima.
