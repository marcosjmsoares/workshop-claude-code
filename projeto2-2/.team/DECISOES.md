# Decisões — Fase 0 e Fase 1 (líder, executivo de negócio: pricing & vendas)

Data: 2026-11-19. Dono deste arquivo: **líder**. Documentador copia/resume em `docs/`.

## Fase 0 — o que foi verificado
- MCP Supabase conectado ao projeto `wcrkunjohyjtuujhgrrg`.
- `.env` com 9 variáveis (URL, chave pública `SUPABASE_KEY`, anon legada, 5 do session pooler). **Sem service role** — bom.
- `.gitignore` ignora `.env`.

| Tabela | Linhas | Período | Observações |
|---|---|---|---|
| clientes | 50 | cadastro 2022-10-02 → 2025-10-17 | 22 estados, 1 país (Brasil) |
| produtos | 215 | criação 2022-02-02 → 2025-12-28 | 11 categorias, 20 marcas |
| vendas | 3.020 | **2025-12-13 → 2026-01-11 (30 dias)** | receita R$ 971.883,10; ecommerce 2.155 / loja física 865; qtd 1..5 (média 1,43) |
| preco_competidores | 728 | **um único snapshot em 2026-01-11** | 4 concorrentes (Amazon, Magalu, Mercado Livre, Shopee), cobre os 215 produtos |

## Problemas de dados conhecidos (todas as seções devem tratar)
1. **Sem coluna de custo** → margem bruta real é impossível. Decisão: **margem proxy** (ver Pricing).
2. **20 vendas (R$ 4.240,01) têm `id_produto` inexistente em `produtos`** (sem FK vendas→produtos). Decisão: **incluir** na receita total; em quebras por categoria/produto aparecem como **"Sem cadastro"**. Nunca descartar silenciosamente.
3. **Uma linha de venda = uma venda.** Não existe id de pedido agrupando itens. "Pedidos" = `count(id_venda)`.
4. `preco_atual` é o preço de tabela **hoje**; `preco_unitario` é o preço praticado na venda. Em 1.159 vendas o praticado ficou abaixo da tabela, 1.705 igual, 136 acima.
5. Timestamps **sem timezone** — agrupar por dia com `iso.slice(0,10)` (`diaKey` em `lib/format.ts`), nunca `new Date()`.
6. Janela de 30 dias com Natal/Ano-Novo dentro: sazonalidade de fim de ano distorce comparações "semana vs semana".

## Segurança / acesso a dados
- Leitura **somente no servidor** (Server Components) via `lib/data.ts` → `lib/supabase.ts`, com a **chave pública** (respeita RLS).
- Nenhuma variável com prefixo `NEXT_PUBLIC_`; nenhum componente client recebe chave.
- RLS está habilitado nas 4 tabelas **sem policies** → a chave pública lê 0 linhas.
  - Migração preparada: `supabase/migrations/20261119000000_dashboard_read_only_policies.sql` (SELECT para anon/authenticated, sem escrita).
  - **Status: aplicação bloqueada pela permissão do ambiente — aguardando aprovação do usuário.** Até lá, o app falha com mensagem explícita. Especialistas validam números via MCP (`execute_sql`, só leitura) e testes com fixtures.
- Escrita no banco: **ninguém escreve**. (Regra do projeto: inserção via session pooler, leitura via MCP.)

## Mapeamento de domínio (quem usa o quê)
| Seção | Dono | Tabelas principais | Pergunta de negócio |
|---|---|---|---|
| Vendas & Receita | Teammate 2 | vendas (+ produtos p/ categoria) | Quanto vendemos, onde, quando e o que puxa a receita? |
| Pricing & Margem | Teammate 3 | produtos, preco_competidores, vendas | Estamos caros ou baratos vs mercado e quanto receita deixamos na mesa com descontos? |
| Clientes & Comportamento | Teammate 4 | clientes, vendas (+ produtos) | Quem compra, quão concentrada é a receita e como os clientes se comportam? |

Fronteiras para não duplicar KPI: **receita total e ticket médio são de Vendas**. Pricing fala de preço/desconto/competitividade; Clientes fala de receita **por cliente**/concentração. Se precisar citar um número de outra seção, recalcule pela mesma fórmula documentada — não invente outra.

## Margem proxy (decisão do líder)
Sem custo, Pricing usa:
- **Captura de preço** = Σ(qtd × preco_unitario) / Σ(qtd × preco_atual) — quanto do preço de tabela realmente é realizado.
- **Desconto concedido (R$)** = Σ qtd × max(0, preco_atual − preco_unitario).
- **Índice de preço vs mercado** = preco_atual / média(preco_concorrente) por produto (1,00 = paridade).
- Opcional: cenário de margem com **premissa explícita** de custo (ex.: custo = 60% do preço de tabela), rotulado como **premissa**, nunca como dado.

## Stack
Next.js 15 (App Router, Server Components) + React 19 + Recharts 3 + Tailwind 4 + supabase-js 2. Testes: Vitest. Node 24.

## Fase 3 — fechamento (líder, 2026-11-19)
- **RLS (T02):** policies de SELECT aplicadas com autorização do usuário. App lê só no servidor com a chave pública.
- **"Desconto" (QA-04.01):** é medido contra o `preco_atual` de HOJE (não existe histórico de tabela). Rotulado como "proxy" na UI.
- **5 vendas com data anterior à criação do produto (QA-04.09):** anomalia de cadastro; mantidas nas métricas, registradas aqui.
- **Nomes de clientes (LGPD):** a UI exibe só pseudônimo ("Cliente xxxxxx · iniciais").
- **Aceitos como dívida técnica (baixa):** QA-01.09 carregar tabelas inteiras (ok p/ ~4 mil linhas; migrar para views/RPCs agregadas se crescer), QA-01.10 FK vendas→produtos (exige limpar 20 órfãos + DDL), QA-01.13 script de carga antigo `load_vendas_competidores.py`.
- **Pendentes de decisão do usuário (segurança):** QA-01.01 trocar a senha do banco e apagar `detalhe projeto.txt`; QA-01.02/.03 endurecer acesso (revogar INSERT/UPDATE/DELETE/TRUNCATE de anon/authenticated; restringir `nome_cliente`/usar views agregadas); QA-01.04 role dedicada para os scripts de carga.
