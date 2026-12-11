# Fase 1 — Decisões

Data: 2026-11-19. Fonte canônica: `.team/DECISOES.md` (dono: líder). Este documento resume.

## Perspectiva
O dashboard é desenhado para um **executivo de negócio focado em pricing e vendas**: cada seção
conta uma história com número na manchete, e todo KPI mostra sua fórmula e tabela de origem.

## Mapeamento de domínio

| Seção | Dono | Tabelas principais | Pergunta de negócio |
|---|---|---|---|
| Vendas & Receita | Teammate 2 | vendas (+ produtos p/ categoria) | Quanto vendemos, onde, quando e o que puxa a receita? |
| Pricing & Margem | Teammate 3 | produtos, preco_competidores, vendas | Estamos caros ou baratos vs. mercado e quanta receita deixamos na mesa com descontos? |
| Clientes & Comportamento | Teammate 4 | clientes, vendas (+ produtos) | Quem compra, quão concentrada é a receita e como os clientes se comportam? |

**Fronteiras (sem KPI duplicado):** receita total e ticket médio pertencem a **Vendas**. Pricing trata de
preço/desconto/competitividade; Clientes trata de receita **por cliente** e concentração. Se uma seção
citar número de outra, recalcula pela mesma fórmula documentada.

## Regras de tratamento de dados
- **Vendas sem produto cadastrado** (20 vendas, R$ 4.240,01): incluídas na receita total; aparecem como
  "Sem cadastro" em quebras por categoria/produto. Nunca descartadas silenciosamente.
- **Pedidos** = `count(id_venda)` (não existe agrupamento por pedido).
- **Agrupamento por dia** via `diaKey` (string), sem conversão de timezone.
- **Sazonalidade** de fim de ano deve ser mencionada ao comparar períodos.

## Margem proxy
Não há custo nos dados, então não se calcula margem bruta real. Pricing usa:

| Métrica | Fórmula |
|---|---|
| Captura de preço | Σ(qtd × preco_unitario) / Σ(qtd × preco_atual) |
| Desconto concedido (R$) | Σ qtd × max(0, preco_atual − preco_unitario) |
| Índice de preço vs. mercado | preco_atual / média(preco_concorrente), por produto (1,00 = paridade) |
| Cenário de margem (opcional) | com **premissa explícita** de custo (ex.: 60% do preço de tabela), sempre rotulado como premissa |

## Segurança e RLS
- Leitura **somente no servidor** (Server Components) via `lib/data.ts` → `lib/supabase.ts`,
  usando a **chave pública** (`SUPABASE_KEY`), que respeita RLS. Nunca service role.
- Nenhuma variável `NEXT_PUBLIC_`; nenhum client component recebe chave ou consulta o banco.
- **Ninguém escreve no banco pelo app.** Escrita só pelos scripts de carga (session pooler); leitura
  investigativa via MCP (`execute_sql`, apenas SELECT).
- RLS está habilitado nas 4 tabelas. Inicialmente não havia policies, e a chave pública lia 0 linhas.
  - Migração `supabase/migrations/20261119000000_dashboard_read_only_policies.sql`: uma policy
    `for select to anon, authenticated using (true)` por tabela; nenhuma de escrita.
  - Essas policies foram depois restringidas a `anon`, e `nome_cliente` foi bloqueado (ver "Endurecimento de acesso" abaixo).

### T02: policies aplicadas (2026-11-19)
A primeira tentativa de aplicar a migração foi negada pelo controle de permissões do ambiente.
O usuário autorizou, e o líder aplicou a migração em **2026-11-19**. Com isso a chave pública passa a ler as 4 tabelas.
Se alguma tabela vier vazia, `lib/data.ts` falha com mensagem explícita.

### Endurecimento de acesso (2026-11-19)
Com autorização do usuário, o líder aplicou duas migrações:
- `supabase/migrations/20261119010000_endurecer_acesso.sql`
- "endurecer_privilegios_padrao", cujo conteúdo está na seção 4 do mesmo arquivo

O que mudou:

| Tema | Estado atual |
|---|---|
| Escrita | `anon` e `authenticated` **não têm nenhuma escrita nem TRUNCATE** nas 4 tabelas. |
| Leitura | As policies de SELECT valem **só para `anon`**. `authenticated` não lê nada. |
| Dado pessoal (LGPD) | `clientes` ganhou a coluna gerada `iniciais` (função `public.iniciais_nome`). `anon` lê só `id_cliente`, `iniciais`, `estado`, `pais` e `data_cadastro`. **`nome_cliente` fica bloqueado** (testado via REST: 401). |
| Privilégios padrão | Tabelas e sequences criadas no futuro não dão escrita a `anon`/`authenticated`. A sequence e a função não ficam expostas. |
| Carga de dados | Nova role `carga_dados` (NOLOGIN) com select/insert/delete/truncate e policies próprias. `carga_dados.py` deixou de usar `restart identity`. |
| App | `lib/types` e `lib/data` leem `iniciais` em vez do nome. O pseudônimo de Clientes recebe as iniciais prontas, e a chave de cache passou para `dataset-v2`. |

Verificações: QA-01.02 e .03 verificados; advisor de segurança sem alertas; typecheck OK, 113 testes passando e build OK;
a página não contém nenhum dos 50 nomes, nem partes de nome. QA-01.16 resolvido.

### Riscos ainda em aberto (aguardando o usuário)
- **QA-01.01 (alta):** o arquivo de anotações `detalhe projeto.txt` contém a senha do banco em texto puro.
  Ele já está no `.gitignore`. **Recomendação ao usuário: trocar a senha do banco no painel do Supabase,
  atualizar o `.env` e apagar o arquivo.** A senha também já circulou no contexto dos agentes.
- **QA-01.04 (média), parcialmente feito:** a role `carga_dados` já existe, mas está sem login. Para concluir, o usuário deve:
  1. rodar no SQL Editor `alter role carga_dados with login password '<senha>'`, escolhendo uma senha nova que não vai para nenhum arquivo versionado;
  2. rodar os scripts de carga com o usuário `carga_dados.<project_ref>` e essa senha, guardados num `.env` de carga separado
     (o `.env*` já está no `.gitignore`), e não com a role `postgres`.

## Fase 3 — fechamento
Copiado de `.team/DECISOES.md` (líder, 2026-11-19).

- **RLS (T02):** policies de SELECT aplicadas com autorização do usuário. O app lê só no servidor, com a chave pública.
- **"Desconto" (QA-04.01):** é medido contra o `preco_atual` de **hoje**, porque não existe histórico de tabela. Na UI aparece como "proxy".
- **5 vendas com data anterior à criação do produto (QA-04.09):** anomalia de cadastro. Elas continuam nas métricas e ficam registradas aqui.
- **Nomes de clientes (LGPD):** a UI exibe só o pseudônimo ("Cliente xxxxxx · iniciais").

### Dívida técnica aceita (baixa)
| Item | Decisão |
|---|---|
| QA-01.09: carregar as tabelas inteiras | Funciona para ~4 mil linhas. Se o volume crescer, migrar para views/RPCs agregadas. |
| QA-01.10: FK vendas→produtos | Exige limpar os 20 órfãos e aplicar DDL. |
| QA-01.13: script de carga antigo `load_vendas_competidores.py` | Mantido; o script atual é `carga_dados.py`. |

### Segurança: situação
| Item | Situação |
|---|---|
| QA-01.01 | **Pendente com o usuário:** trocar a senha do banco no painel do Supabase, atualizar o `.env` e apagar `detalhe projeto.txt` (já está no `.gitignore`). |
| QA-01.02 / .03 | **Resolvidos e verificados** com as migrações de endurecimento (ver [acima](#endurecimento-de-acesso-2026-11-19)). |
| QA-01.04 | **Parcial:** a role `carga_dados` foi criada (NOLOGIN). Falta o usuário habilitar o login com uma senha e usar essa role num `.env` de carga separado. |

## Stack escolhida
Next.js 15 (App Router) + React 19 + Recharts 3 + Tailwind 4 + supabase-js 2; Vitest; Node 24.
