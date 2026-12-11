# KPIs — Clientes & Comportamento (dono: T4-clientes)

Janela: 2025-12-13 → 2026-01-11 (30 dias). Receita de uma venda = `vendas.quantidade × vendas.preco_unitario`.
Fronteira: receita total e ticket médio global são da seção **Vendas**; aqui só receita **por cliente** e concentração.
Funções em `sections/clientes/metrics.ts`. Valores validados via MCP `execute_sql` (somente SELECT) em 2026-11-19.

| # | KPI | Fórmula | Fonte | Valor validado | Interpretação |
|---|---|---|---|---|---|
| 1 | Clientes ativos | `count(distinct vendas.id_cliente)` ÷ `count(clientes)`; ativos 7d = última compra < 7 dias do fim da janela | clientes.id_cliente, vendas.id_cliente, vendas.data_venda | **50 de 50** (100%); 50 compraram nos últimos 7 dias; recência média 0,16 dia (máx. 2) | Base inteira ativa e recente — não há churn a combater na janela. |
| 2 | Receita por cliente | Σ receita ÷ clientes ativos | vendas.quantidade, preco_unitario, id_cliente | **R$ 19.437,66**; mediana R$ 19.104,78; máx R$ 30.716,63; mín R$ 9.665,29 (3,2×) | Média ≈ mediana: gasto homogêneo, sem "baleias". |
| 3 | Compras por cliente (frequência) | `count(id_venda)` ÷ clientes ativos; dias com compra = dias distintos (`diaKey`) | vendas.id_venda, data_venda | **60,4** compras (36–81); compra em **25,7 de 30** dias | Frequência quase diária — atípica para B2C; validar natureza da base. |
| 4 | Participação dos top 10 | Σ receita dos 10 maiores ÷ Σ receita | vendas | **26,8%** (R$ 260.612,04) vs 20% de divisão igual; maior cliente 3,2%; **37 de 50** clientes para 80% da receita | Concentração muito baixa (Pareto achatado): sem risco de dependência. |
| 5 | Comportamento omnicanal | Cliente "ambos" se tem receita > 0 em ecommerce e loja_fisica; % online = receita ecommerce ÷ receita do cliente | vendas.canal_venda | **50 ambos / 0 só e-commerce / 0 só loja**; 46 clientes entre 60–90% online; % online global 72,6% | Todos usam os dois canais; e-commerce é o canal principal de cada cliente. |
| 6 | Distribuição geográfica | receita e nº de clientes por clientes.estado | clientes.estado + vendas | **22 estados**; maior AM: R$ 79.474,67 (8,2%), 4 clientes; máx. 4 clientes/estado | Base pulverizada, sem praça dominante. |
| 7 | Safra de cadastro × gasto | receita média por cliente por `year(clientes.data_cadastro)` | clientes.data_cadastro + vendas | 2022: R$ 18.134 (3) · 2023: R$ 19.367 (21) · 2024: R$ 20.562 (11) · 2025: R$ 18.973 (15); amplitude 13,4% | Antiguidade não muda o gasto. |
| 8 | Categoria preferida | categoria com maior receita por cliente; contagem de clientes por categoria nº 1 ("Sem cadastro" quando id_produto não existe) | vendas + produtos.categoria | **Moda: 30** · Acessórios 9 · Áudio 6 · Cozinha 2 · Casa 2 · Beleza 1; amplitude média 9,9 categorias/cliente | Moda é a âncora de 60% da base. |

## Limiares da narrativa (QA-02.02): os textos mudam conforme estes valores
| Texto | Regra | Hoje |
|---|---|---|
| "pulverizada" / "moderada" / "concentrada" | razão shareTop ÷ shareIgual: < 1,5 · de 1,5 a 2,0 · ≥ 2,0 (`nivelConcentracao` em `metrics.ts`) | 26,8% ÷ 20% = 1,34, portanto pulverizada |
| "Todos os N clientes cadastrados compraram" | vale quando ativos = cadastrados; caso contrário, "N de M (x%)" | 50 = 50 |
| "todos nos dois canais" | vale quando clientes "ambos" = ativos; caso contrário, "x% nos dois canais" | 50 = 50 |
| "gastam parecido" (safra) | amplitude entre safras < 20% | 13,4% |
| "base espalhada" (estado) | maior estado < 15% da receita | 8,2% |
| alerta de frequência atípica | compras por cliente ÷ dias da janela > 0,5 | 60,4 ÷ 30 = 2,0 |

Observações
- **LGPD** (QA-02.01, decisão do líder): nenhum nome completo é exibido nem enviado ao browser.
  - Os top 10 aparecem como pseudônimo: "Cliente " + id_cliente sem o prefixo (6 caracteres) + iniciais. Exemplo: "Cliente 2b1b3e · A. P.".
  - As iniciais vêm prontas do banco (coluna gerada `clientes.iniciais`); a chave pública não lê `nome_cliente`. A regra (sem partículas nem pronomes de tratamento) é aplicada no banco.
  - Os demais clientes aparecem só pela posição no ranking.
- "Dias da janela" são dias de calendário, da 1ª à última venda, inclusive (30).
- A mediana do KPI 2 aparece como R$ 19.104,77 na página: o valor exato é 19.104,775, e o arredondamento em float dá ,77.
- Clientes sem venda apareceriam com receita 0 e seriam excluídos das médias; vendas de `id_cliente` fora do cadastro entram como "Sem cadastro" (hoje: nenhuma).
