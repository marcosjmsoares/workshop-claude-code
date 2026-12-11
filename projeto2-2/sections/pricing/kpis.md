# KPIs — Pricing & Margem (dono: T3-pricing)

Pergunta de negócio: **estamos caros ou baratos vs mercado e quanto deixamos na mesa com descontos?**
Sem custo no banco → "margem proxy" (ver `.team/DECISOES.md`). Implementação: `sections/pricing/metrics.ts`.

## Regras de base
- **Vendas consideradas:** só vendas cujo `id_produto` existe em `produtos` (precisam de `preco_atual`). As **20 vendas órfãs (R$ 4.240,01)** ficam fora e são citadas na nota da seção. Base: 3.000 vendas, R$ 967.643,09.
- **Mercado:** `preco_competidores` é **um único snapshot (2026-01-11)**; média e mínimo por produto (3–4 concorrentes por produto, 215 produtos cobertos). Proteções em `precosVigentes()`: preço ≤ 0 é ignorado linha a linha (não exclui o produto) e, havendo várias coletas do mesmo (produto, concorrente), vale só a mais recente.
- `preco_atual` = preço de tabela **de hoje**; `preco_unitario` = preço praticado na venda.
- **Paridade:** |índice − 1| ≤ 1e-6. "Abaixo" = mais barato que a média do mercado.
- Fronteira: receita total e ticket médio são da seção Vendas (não exibidos aqui).

## KPIs principais (KpiGrid)
| KPI | Fórmula | Fonte | Interpretação | Valor validado (MCP) |
|---|---|---|---|---|
| Captura de preço | Σ(qtd × preco_unitario) ÷ Σ(qtd × preco_atual) | vendas.quantidade, vendas.preco_unitario, produtos.preco_atual | % do preço de tabela realizado. 100% = sem desconto líquido | **96,6%** (e-commerce 96,9% · loja física 95,8%) |
| Desconto vs tabela atual (proxy, R$) | Σ qtd × max(0, preco_atual − preco_unitario) | idem | **Proxy**: diferença contra a tabela de HOJE (não há histórico de tabela); reajustes posteriores à venda também entram, então não é fato histórico de desconto. Vendas acima da tabela (prêmio R$ 4.645,08) **não** abatem | **R$ 38.619,15**; 54,5% (R$ 21.031,93) em produtos já abaixo do mercado |
| Índice de preço vs mercado | **valor principal:** Σ(receita × preco_atual ÷ média(preco_concorrente)) ÷ Σ receita; contexto: média simples por produto | produtos.preco_atual, preco_competidores.preco_concorrente, vendas | 1,00 = paridade; >1 mais caro | **1,01** ponderado pela receita; média simples 1,07 (1,00 sem os 30 produtos sem venda, entre eles 15 Tênis a 2,00×) |
| % mais caros que o concorrente mais barato | nº produtos com preco_atual > min(preco_concorrente) ÷ nº produtos | idem | Quão frequentemente não somos a opção mais barata | **88,4%** (190/215) |

## KPIs de apoio (gráficos / textos)
| KPI | Fórmula | Interpretação | Valor |
|---|---|---|---|
| Receita exposta | Σ receita de produtos com preco_atual > 1,05 × menor preço de mercado | Receita vulnerável a quem compra pelo menor preço | **R$ 637.694,49 (65,9%)** |
| Desconto por posição × categoria | desconto concedido agrupado por categoria e por posição do produto (abaixo/paridade/acima da média) | Onde o desconto é desnecessário (produto já mais barato) | abaixo R$ 21.031,93 · paridade R$ 237,42 · acima R$ 17.349,80; maior: Áudio R$ 8.438,62 e Moda R$ 8.394,61 |
| Posicionamento por categoria | Σ(receita × índice) ÷ Σ receita por categoria (média simples se a categoria não vendeu) | Divergente: azul = mais barato, vermelho = mais caro | Moda +3,3% … Esporte −0,5%; **Tênis +100% e zero vendas** (fora da escala, em nota) |
| Distribuição do índice | nº de produtos por faixa de índice | Forma do posicionamento | <−5%: 6 · −5 a −2%: 23 · −2 a 0%: 53 · paridade: 6 · 0 a +2%: 63 · +2 a +5%: 36 · +5 a +10%: 13 · >+10%: 15 |
| Comparação por concorrente | % dos produtos comparados com preco_atual > preço daquele concorrente | Cor = `CONCORRENTE_COLOR` | Amazon 52,2% · Magalu 52,7% · Mercado Livre 51,4% · Shopee 53,6% |
| Oportunidades | produtos vendidos com índice < 0,97; ganho = Σ qtd × (média mercado − preco_atual) | Margem a capturar subindo a tabela até a média | 20 produtos, **R$ 1.658,01** (pequeno → a alavanca é o desconto) |
| Produtos muito acima | índice > 1,10 | Erro de cadastro provável | 15 produtos (todos Tênis), índice 2,00, 0 vendas |
| Cenário de margem — **PREMISSA** | custo = 60% × Σ qtd × preco_atual; margem = receita − custo; desconto ÷ (margem + desconto) | Ilustrativo, **não é dado** | custo R$ 600.970,30; margem R$ 366.672,79 (37,9%); desconto consome **9,5%** da margem |

## História da seção
Headline (gerada dos dados): "Contra a tabela de hoje, capturamos 96,6% do preço: as vendas ficaram R$ 38.619,15 abaixo da tabela atual (proxy de desconto), e 54,5% disso em produtos que já custavam menos que a média do mercado."
Narrativa condicional: "perto da paridade" só se |índice ponderado − 1| < 3%; "só R$ X" nas oportunidades só se ganho < 10% do proxy de desconto; "preço dobrado" só se o índice médio dos produtos >1,10 estiver entre 1,9 e 2,1; cada ação só aparece se o seu gatilho ocorrer.
Ação: rever a política de desconto em produtos com índice < 1,00 (confirmando antes com histórico de tabela); revisar cadastro de Tênis (2× o mercado, zero vendas); monitorar o menor preço do mercado (65,9% da receita está >5% acima dele).
