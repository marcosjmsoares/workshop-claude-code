# KPIs por seção

> Atualizado em 2026-11-19, depois das correções de QA-02 (Clientes), QA-03 (Vendas) e QA-04 (Pricing).
> Fontes da verdade: `sections/<secao>/kpis.md` e `.team/status/<secao>.md`. Os valores foram conferidos
> via MCP `execute_sql` (só SELECT) e na página renderizada (localhost:3000). O QA revalidou todos os achados (`verificado: sim`).

Convenções gerais: receita = Σ(quantidade × preco_unitario); pedidos = `count(id_venda)`;
vendas sem produto cadastrado entram no total e aparecem como "Sem cadastro" nas quebras.
Os textos da narrativa são **gerados a partir dos dados** e mudam conforme limiares documentados em cada seção.

## Vendas & Receita (T2)
Funções puras em `sections/vendas/metrics.ts`.

**Manchete (como aparece na página):** "Vendemos R$ 971.883,10 em 30 dias (R$ 32,4 mil/dia). O e-commerce trouxe
72,6% da receita e os 3 maiores de 185 produtos cadastrados respondem por 30,2% dela."

Vendas é **dona oficial** de receita total e ticket médio. As outras seções que citarem esses números usam as fórmulas 1 e 3.

| # | KPI | Fórmula | Fonte | Valor validado | Interpretação |
|---|---|---|---|---|---|
| 1 | **Receita total** | Σ qtd × preco_unitario (inclui as 20 vendas sem cadastro) | vendas.quantidade, preco_unitario | R$ 971.883,10 | Faturamento bruto. Sem custo, não é margem. |
| 2 | **Nº de vendas** | count(id_venda) | vendas.id_venda | 3.020 | Volume de transações (linhas). |
| 3 | **Ticket médio** | receita total ÷ nº de vendas | vendas | R$ 321,82 | Valor médio por venda. |
| 4 | Unidades | Σ quantidade | vendas.quantidade | 4.322 (1,43 un./venda) | Volume físico. |
| 5 | Receita média por dia | receita ÷ dias de calendário da janela | vendas.data_venda (`diaKey`) | R$ 32.396,10 | Ritmo diário. |
| 6 | **Participação do e-commerce** | receita ecommerce ÷ receita total | vendas.canal_venda | 72,6% da receita (71,4% das vendas) | Peso do canal digital. |
| 7 | Mix por canal | receita, vendas e ticket por canal_venda | vendas.canal_venda | E-com R$ 705.486,21 / 2.155 / R$ 327,37 · Loja R$ 266.396,89 / 865 / R$ 307,97 (ticket e-com +6,3%) | O e-commerce é o motor e tem ticket maior. |
| 8 | Receita diária + MM7 | Σ receita por `diaKey`; média móvel de 7 dias (dia sem venda = 0) | vendas.data_venda | 30 pontos; MM7 final R$ 32.362,77; 100–102 vendas/dia | Volume quase constante. |
| 9 | Receita por categoria | Σ receita por produtos.categoria; produto órfão → "Sem cadastro" | vendas ⟕ produtos | Moda R$ 248.124,15 · Áudio R$ 134.867,29 · Acessórios R$ 120.909,94 → top 3 = 51,8%; Sem cadastro R$ 4.240,01 | Onde está a receita por linha de produto. |
| 10 | Top produtos / concentração | ranking por receita agrupado por **id_produto** (SKU); homônimos exibidos como "Nome · Marca" | vendas ⟕ produtos.nome_produto, marca | **Líder: Camisa Social, R$ 115.794,92 (11,9%).** Top 3 = **30,2%** (Camisa Social 11,9% · Fone de Ouvido Esportivo · Consul 11,8% · Necessaire 6,6%). 205 ids vendidos = **185 produtos cadastrados** + 20 órfãos | Uma ruptura só no líder tiraria até 11,9% do faturamento. |
| 11 | Padrão por dia da semana | receita do dia ÷ nº de ocorrências, **sem os dias de festas** (24, 25, 26/12, 31/12, 01/01, 02/01), vs. média dos demais dias | vendas.data_venda | Janela inteira: Sex −14,6%. Sem festas: Sex −1,8%, Qui −6,6%, Qua +14,3% → **sem padrão semanal robusto** | A "sexta fraca" vinha dos dias seguintes aos feriados (26/12 e 02/01). Não há recomendação por dia da semana. |
| 12 | Efeito Natal/Ano-Novo | receita média/dia por período **derivado do ano dos dados**: Pré-Natal → 24/12, Natal→Ano-Novo 25/12–01/01, Pós-festas 02/01 → fim | vendas.data_venda | R$ 33.859,16 · R$ 31.827,82 · R$ 31.095,06 → pré-Natal +8,9% vs. pós (ticket R$ 336,35 → R$ 308,18) | A sazonalidade distorce comparações semana a semana. |
| 13 | Variabilidade diária | CV (desvio-padrão ÷ média) da receita e do nº de vendas por dia | vendas | receita 15,1%, nº de vendas 0,6% | Volume estável: a oscilação vem do ticket. |

**Correções de QA-03 refletidas acima**
- *Atenção:* a tabela `produtos` tem 55 nomes repetidos com ids, marcas e preços diferentes, que são SKUs distintos.
  Agrupar por nome dava "Fone de Ouvido Esportivo 12,2%" e top 3 = 30,6%. **Esses números não são os da tela e não devem ser usados.**
- A regra "dia mais fraco" (`padraoSemanal()`) só é afirmada se o mesmo dia for o mais fraco com e sem as festas,
  ficar ≤ −5% e os 7 dias tiverem ocorrência. Quando a condição não vale, o título diz "Sem padrão semanal robusto"
  e o rodapé mostra o n de cada dia. A recomendação de campanha às sextas foi removida.
- Limiares da narrativa: a frase "a oscilação vem do ticket" exige CV de vendas < 5% e CV de receita ≥ 2× o CV de vendas;
  a ação sobre SKUs críticos exige top 3 ≥ 25%; ticket entre canais e pré × pós usam o limiar de 3% para "próximos/parecido".
  A recomendação de aquisição foi suavizada ("vale avaliar", sem dado de custo de aquisição).

**Gráficos:** receita diária com MM7 e faixa de festas; receita por canal com tabela; barras ranqueadas de
categorias e produtos ("Sem cadastro" em cinza, rótulo único por SKU); receita média por dia da semana sem festas.

## Pricing & Margem (T3)
Funções puras em `sections/pricing/metrics.ts` (`computePricing` agrega tudo).

**Manchete (gerada dos dados):** "Contra a tabela de hoje, capturamos 96,6% do preço: as vendas ficaram
R$ 38.619,15 abaixo da tabela atual (proxy de desconto), e 54,5% disso em produtos que já custavam menos que a média do mercado."

### Margem proxy: por que e como
O banco **não tem custo**, então a margem bruta real não pode ser calculada. A seção mede o que é observável
(ver [02-fase1-decisoes.md](02-fase1-decisoes.md#margem-proxy)):
- **Captura de preço:** quanto do preço de tabela realmente vira receita.
- **Desconto vs. tabela atual (proxy):** quanto as vendas ficaram abaixo da tabela **de hoje**.
- **Índice vs. mercado:** se estamos caros ou baratos em relação aos concorrentes.

> **Limite importante:** não existe histórico do preço de tabela. `preco_atual` é a tabela de hoje e as vendas
> são de dez/jan. Se a tabela subiu depois da venda, a diferença também entra no "desconto". Por isso o KPI se
> chama "Desconto vs tabela atual (proxy)" e não deve ser lido como desconto histórico concedido.

### Regras de base
- Entram só as vendas cujo produto existe em `produtos`, porque é preciso `preco_atual`. Base: 3.000 vendas, R$ 967.643,09.
  As 20 vendas órfãs (R$ 4.240,01) ficam fora e são citadas na nota da seção. Por isso a base difere da receita total de Vendas.
- O mercado é **um único snapshot (2026-01-11)**. `precosVigentes()` ignora preço de concorrente ≤ 0 linha a linha
  e, se houver mais de uma coleta por (produto, concorrente), usa só a mais recente.
- Um produto sem preço de concorrente fica fora dos índices. Seu desconto entra no total, mas não na divisão por posição.
- Paridade: |índice − 1| ≤ 1e-6. "Abaixo" significa mais barato que a média do mercado.

### KPIs principais (cards)
| KPI | Fórmula | Fonte | Valor validado | Interpretação |
|---|---|---|---|---|
| **Captura de preço** | Σ(qtd × preco_unitario) ÷ Σ(qtd × preco_atual) | vendas.quantidade, preco_unitario, produtos.preco_atual | **96,6%** (e-com 96,9% · loja 95,8%) | % do preço de tabela realizado; 100% = sem desconto líquido. |
| **Desconto vs tabela atual (proxy, R$)** | Σ qtd × max(0, preco_atual − preco_unitario) | idem | **R$ 38.619,15**; 54,5% (R$ 21.031,93) em produtos já abaixo do mercado | Proxy, medido contra a tabela de hoje. Vendas acima da tabela (prêmio de R$ 4.645,08) **não** abatem o valor. |
| **Índice de preço vs. mercado** | **valor principal:** Σ(receita × preco_atual ÷ média(preco_concorrente)) ÷ Σ receita | produtos.preco_atual, preco_competidores, vendas | **1,01 ponderado pela receita**. Contexto: média simples 1,07, ou 1,00 sem os 30 produtos sem venda (entre eles 15 Tênis a 2,00×) | 1,00 = paridade; acima de 1 = mais caro. O ponderado reflete onde a receita está. |
| **% mais caros que o menor preço** | nº de produtos com preco_atual > min(preco_concorrente) ÷ nº de produtos | idem | **88,4%** (190/215) | Com que frequência não somos a opção mais barata. |

### KPIs de apoio
| KPI | Fórmula | Valor | Interpretação |
|---|---|---|---|
| Receita exposta | Σ receita de produtos com preco_atual > 1,05 × menor preço do mercado | R$ 637.694,49 (65,9%) | Receita vulnerável a quem compra pelo menor preço. |
| Desconto (proxy) por posição × categoria | desconto agrupado por categoria e por posição (abaixo / paridade / acima) | abaixo R$ 21.031,93 · paridade R$ 237,42 · acima R$ 17.349,80; maiores: Áudio R$ 8.438,62 e Moda R$ 8.394,61 | Mostra onde o desconto parece desnecessário. |
| Posicionamento por categoria | Σ(receita × índice) ÷ Σ receita por categoria | de Moda +3,3% a Esporte −0,5%; Tênis +100% com zero vendas (fora da escala, em nota) | Divergente: azul = mais barato, vermelho = mais caro. |
| Distribuição do índice | nº de produtos por faixa | <−5%: 6 · −5 a −2%: 23 · −2 a 0%: 53 · paridade: 6 · 0 a +2%: 63 · +2 a +5%: 36 · +5 a +10%: 13 · >+10%: 15 | Forma do posicionamento. |
| Comparação por concorrente | % de produtos com preco_atual > preço daquele concorrente | Amazon 52,2% · Magalu 52,7% · Mercado Livre 51,4% · Shopee 53,6% | Equilíbrio entre os concorrentes. |
| Oportunidades | produtos vendidos com índice < 0,97; ganho = Σ qtd × (média do mercado − preco_atual) | 20 produtos, R$ 1.658,01 | Ganho pequeno: a alavanca real é o desconto. |
| Produtos muito acima | índice > 1,10 | 15 produtos (todos Tênis), índice 2,00, zero vendas | Provável erro de cadastro. |

### Cenário de margem com premissa de custo de 60%
> **Isto é uma PREMISSA, não um dado.** O banco não tem custo. O cenário supõe custo = 60% do preço de tabela
> e aparece rotulado como premissa no dashboard. Nenhum KPI, manchete ou Insight cita margem.

| Item | Fórmula | Valor ilustrativo |
|---|---|---|
| Custo suposto | 60% × Σ qtd × preco_atual | R$ 600.970,30 |
| Margem suposta | receita (base Pricing) − custo suposto | R$ 366.672,79 (37,9%) |
| Peso do desconto na margem | desconto proxy ÷ (margem + desconto proxy) | **9,5%** |

Leitura: se a premissa valesse, o desconto (proxy) teria consumido cerca de um décimo da margem possível.

**Narrativa condicional (QA-04.03):**
- "Perto da paridade" só aparece se |índice ponderado − 1| < 3%.
- "Só R$ X" nas oportunidades só aparece se o ganho for < 10% do desconto proxy.
- "Preço praticamente dobrado" só aparece se o índice médio dos produtos > 1,10 estiver entre 1,9 e 2,1.
- Cada ação tem gatilho próprio.

**Ações recomendadas pela seção:**
- Rever a política de desconto em produtos com índice < 1,00, confirmando antes com o histórico de tabela.
- Revisar o cadastro de Tênis (2× o mercado, zero vendas).
- Monitorar o menor preço do mercado, já que 65,9% da receita está mais de 5% acima dele.

**Gráficos:**
- Desconto (proxy) por categoria, empilhado por posição (DIVERGING).
- Posicionamento por categoria (divergente).
- Histograma do índice, com rótulos curtos e inclinados para caber em 360px.
- % mais caro por concorrente (`CONCORRENTE_COLOR`; "M. Livre" no eixo).

O índice é formatado com `fmtDec2`.

## Clientes & Comportamento (T4)
Funções puras em `sections/clientes/metrics.ts`.

**Manchete (gerada dos dados):** "Todos os 50 clientes cadastrados compraram na janela, todos nos dois canais, e a
receita é pulverizada: os 10 maiores somam só 26,8% da receita (uma divisão igual daria 20,0%) e são precisos
37 clientes para chegar a 80%. O limite está no tamanho da base, não em dependência de poucos nomes."

Fronteira: receita total e ticket médio global são de Vendas; aqui só receita **por cliente** e concentração.

| # | KPI | Fórmula | Fonte | Valor validado | Interpretação |
|---|---|---|---|---|---|
| 1 | Clientes ativos *(card)* | `count(distinct vendas.id_cliente)` ÷ `count(clientes)`; ativos 7d = última compra < 7 dias do fim da janela | clientes, vendas.id_cliente, vendas.data_venda | 50 de 50 (100%); 50 nos últimos 7 dias | Base inteira ativa e recente. A janela de 30 dias não permite medir churn. |
| 2 | Receita por cliente *(card)* | Σ receita ÷ clientes ativos | vendas.quantidade, preco_unitario, id_cliente | R$ 19.437,66; mediana R$ 19.104,78 (a página mostra ,77 por arredondamento de float); maior/menor 3,2× | Média ≈ mediana: gasto homogêneo, sem "baleias". |
| 3 | Compras por cliente *(card)* | `count(id_venda)` ÷ clientes ativos; dias com compra = dias distintos (`diaKey`) | vendas.id_venda, data_venda | 60,4 compras (36–81); compra em 25,7 de 30 dias de calendário | Frequência quase diária, atípica para B2C. A natureza da base precisa ser validada. |
| 4 | Participação dos top 10 *(card)* | Σ receita dos 10 maiores ÷ Σ receita | vendas | 26,8% (R$ 260.612,04); maior cliente 3,2%; 37 de 50 clientes fazem 80% | Concentração baixa: sem risco de dependência. |
| 5 | Comportamento omnicanal | "ambos" = receita > 0 em ecommerce e loja_fisica; % online = receita ecommerce ÷ receita do cliente | vendas.canal_venda | 50 ambos / 0 só e-commerce / 0 só loja; 46 clientes entre 60–90% online; 72,6% online global | Todos usam os dois canais; o e-commerce é o principal. |
| 6 | Distribuição geográfica | receita e nº de clientes por `clientes.estado` | clientes.estado + vendas | 22 estados; maior: AM, R$ 79.474,67 (8,2%), 4 clientes | Base pulverizada, sem praça dominante. |
| 7 | Safra de cadastro × gasto | receita média por cliente por ano de `data_cadastro` | clientes.data_cadastro + vendas | 2022: R$ 18.134 (3) · 2023: R$ 19.367 (21) · 2024: R$ 20.562 (11) · 2025: R$ 18.973 (15); amplitude 13,4% | Antiguidade não muda o gasto. |
| 8 | Categoria preferida | categoria de maior receita por cliente; "Sem cadastro" se o produto não existe | vendas + produtos.categoria | Moda 30 · Acessórios 9 · Áudio 6 · Cozinha 2 · Casa 2 · Beleza 1; 9,9 categorias por cliente em média | Moda é a âncora de 60% da base. |

### Limiares da narrativa (QA-02.02)
| Texto | Regra | Hoje |
|---|---|---|
| "pulverizada" / "moderada" / "concentrada" | razão participação top 10 ÷ divisão igual: < 1,5 · de 1,5 a 2,0 · ≥ 2,0 (`nivelConcentracao`) | 26,8% ÷ 20% = 1,34, portanto pulverizada |
| "Todos os N clientes cadastrados compraram" | vale se ativos = cadastrados; caso contrário, "N de M (x%)" | 50 = 50 |
| "todos nos dois canais" | vale se clientes "ambos" = ativos; caso contrário, "x% nos dois canais" | 50 = 50 |
| "gastam parecido" (safra) | amplitude entre safras < 20% | 13,4% |
| "base espalhada" (estado) | maior estado < 15% da receita | 8,2% |
| alerta de frequência atípica | compras por cliente ÷ dias da janela > 0,5 | 60,4 ÷ 30 = 2,0 |

### Privacidade (LGPD, QA-02.01)
- **Nenhum nome completo de cliente é exibido nem enviado ao navegador.**
- O top 10 aparece por **pseudônimo**: "Cliente " + 6 caracteres do id (sem o prefixo) + iniciais, por exemplo "Cliente 2b1b3e · A. P.".
  Partículas (da, de, dos…) e pronomes de tratamento (Sr., Sra., Dr.…) não viram inicial. A coluna se chama "Cliente (pseudônimo)".
- Os demais clientes aparecem só pela posição no ranking. A função que exporia o nome de todos os clientes (`canalPorCliente`) foi removida.

**Gráficos:** ranking de receita por cliente (top 10 em destaque, por pseudônimo), histograma de % online por cliente,
receita média por safra, barras horizontais por estado e por categoria preferida.
