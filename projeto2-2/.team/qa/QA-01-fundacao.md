# QA-01 — Auditoria da fundação (T06)

Auditor: T5-qa · Data: 2026-11-19 · Escopo: `.env`/`.gitignore`, arquivos soltos da raiz, `lib/`, `components/ui/`, `app/`, configs, `supabase/migrations/`, scripts Python, banco (advisors + catálogo, **somente leitura**).
Fora do escopo nesta rodada: `sections/**`.

Nenhum valor de segredo é reproduzido neste arquivo.

## Resumo

> Revalidação 2026-11-19 (2): .02, .03, .15 verificados; .04 parcial (role criada, scripts ainda como postgres); .16 novo (privilégios padrão). .01 segue com o usuário.
> Revalidação 2026-11-19: .05, .06, .07, .08, .11, .12, .14 corrigidos e verificados. .01, .02, .03, .04 pendentes com o usuário (senha, DDL de grants/policies, role de carga). .09, .10, .13, .15 em aberto.

| # | Sev. | Tema | Dono |
|---|---|---|---|
| 01 | alta | Senha do banco em texto puro em `detalhe projeto.txt` | T1-lider |
| 02 | alta | Migração RLS expõe PII (nome de cliente) e vendas a qualquer portador da chave pública | T1-lider |
| 03 | média | `anon`/`authenticated` têm INSERT/UPDATE/DELETE/TRUNCATE nas 4 tabelas | T1-lider |
| 04 | média | Scripts Python conectam como `postgres` (dono, ignora RLS) | T1-lider |
| 05 | média | `fetchAll` trunca silenciosamente se `max-rows` do PostgREST < 1000 | T1-lider |
| 06 | média | `getDataset` só valida `vendas`; outras tabelas vazias passam em silêncio | T1-lider |
| 07 | média | Sem cache entre requests (`force-dynamic`) — dataset estático relido a cada acesso | T1-lider |
| 08 | média | `.gitignore` incompleto | T1-lider |
| 09 | baixa | Carregamento integral das tabelas não escala | T1-lider |
| 10 | baixa | Sem FK vendas→produtos | T1-lider |
| 11 | baixa | Sem `error.tsx` / error boundary por seção | T1-lider |
| 12 | baixa | `fmtPct`/`fmtDeltaPct`: sinal inconsistente e "−0,0%" | T1-lider |
| 13 | baixa | `load_vendas_competidores.py` não é idempotente (obsoleto) | T1-lider |
| 14 | baixa | Comentário de `lib/types.ts` contradiz `lib/data.ts` | T1-lider |
| 15 | baixa | Aviso às seções: `metrics.ts` não pode importar `lib/data` | T2, T3, T4 |

Pontos verificados **OK**: `server-only` em `lib/supabase.ts:1` e `lib/data.ts:1`; nenhuma variável `NEXT_PUBLIC_` (`.env` e código); `.env` sem service role; chave lida só no servidor (`lib/supabase.ts:12-13`); `persistSession: false`; `components/ui` sem acesso a dados; `next.config.ts` não expõe env; RLS habilitado nas 4 tabelas; **todas as FKs/colunas de junção têm índice** (`vendas_id_cliente_idx`, `vendas_id_produto_idx`, `preco_competidores_id_produto_idx`, além de `vendas_data_venda_idx`). O advisor de performance só aponta `vendas_id_cliente_idx` como "não usado" (INFO) — esperado, pois ninguém consulta ainda; **manter**.

Advisor de segurança: apenas `rls_enabled_no_policy` (INFO) nas 4 tabelas — consistente com a T02 bloqueada.

---

## QA-01.01 — alta — senha do banco em arquivo não ignorado
- **Arquivo:** `detalhe projeto.txt:1`
- **Problema:** o arquivo contém a senha do Postgres (session pooler, role `postgres`) em texto puro. Não está no `.gitignore` (só `.env` está). O projeto ainda não é repositório git, mas um `git init && git add .` versionaria a senha. Além disso, o arquivo já foi lido por agentes, então o valor circulou em contexto de LLM.
- **Correção sugerida:** apagar o arquivo (a senha já está no `.env`); **rotacionar a senha do banco** no painel Supabase e atualizar o `.env`; adicionar `*.txt` sensíveis / o arquivo ao `.gitignore` se precisar existir.
- dono: T1-lider
- verificado: não

## QA-01.02 — alta — policies `using (true)` para `anon` expõem PII e dados de vendas
- **Arquivo:** `supabase/migrations/20261119000000_dashboard_read_only_policies.sql:3-6`
- **Problema:** a chave pública (publishable/anon) é, por desenho, não-secreta. Com essas policies, **qualquer pessoa** com a URL do projeto + chave pública lê via REST `clientes.nome_cliente` (dado pessoal — LGPD), todas as vendas linha a linha (com cliente, preço praticado) e a tabela de preços. O dashboard **não precisa** disso: toda leitura é server-side (`lib/data.ts`), então não há motivo para abrir a role `anon`. Note também que a policy cobre `authenticated` — qualquer usuário que se cadastre no Auth do projeto (signup costuma estar aberto por padrão) também lê tudo.
- **Correção sugerida (em ordem de preferência):**
  1. **Não usar `anon` no servidor.** Ler com credencial exclusiva do servidor: a *secret key* (novo formato `sb_secret_…`) só em `lib/supabase.ts` (já protegido por `server-only`), mantendo RLS sem policy para `anon` (= fechado ao público). Risco: a secret ignora RLS — mitigar mantendo-a fora de qualquer `NEXT_PUBLIC_` e o código só com `select`.
  2. **Role dedicada somente-leitura** (`create role dashboard_reader nologin; grant usage on schema public; grant select on as 4 tabelas`), policies `to dashboard_reader`, e o servidor conectando via Postgres direto (pooler) com um usuário que herda essa role — sem passar pelo PostgREST público.
  3. **Expor só agregados:** views (`security_invoker = true`) ou funções RPC com as agregações necessárias num schema não exposto/ou com grant restrito, sem `nome_cliente` e sem linhas individuais. Também reduz tráfego (ver QA-01.09).
  4. Mínimo aceitável se a opção atual for mantida para o workshop: restringir a `to anon` só o necessário, e **grant por coluna** em `clientes` sem `nome_cliente` (`revoke select on public.clientes from anon; grant select (id_cliente, estado, pais, data_cadastro) on public.clientes to anon;`), remover `authenticated` das policies, e documentar o risco em `DECISOES.md`.
- dono: T1-lider
- verificado: sim (2026-11-19, catálogo + advisors) — migração `20261119010000_endurecer_acesso.sql`: `authenticated` sem SELECT; policies só `to anon`; `anon` em `clientes` só tem grant de coluna (id_cliente, iniciais, estado, pais, data_cadastro), **sem nome_cliente**; `iniciais` é coluna gerada; advisor de segurança sem lints. **Risco residual aceito pelo usuário:** quem tiver a chave pública ainda lê as vendas linha a linha (com id_cliente, iniciais e estado), produtos e preços. A evolução (só agregados/RPC ou chave secreta no servidor) continua em QA-01.09.

## QA-01.03 — média — privilégios de escrita/TRUNCATE para `anon` e `authenticated`
- **Fonte:** catálogo (`has_table_privilege`) — `anon` e `authenticated` têm SELECT, INSERT, UPDATE, DELETE e **TRUNCATE** em `clientes`, `produtos`, `vendas`, `preco_competidores` (grants padrão do Supabase).
- **Problema:** hoje INSERT/UPDATE/DELETE são barrados pelo RLS (sem policy), mas a defesa é uma camada só: uma policy `for all` criada por engano abriria escrita. **TRUNCATE não é sujeito a RLS** (não é exposto pelo PostgREST, mas fica disponível para qualquer caminho SQL que use essas roles).
- **Correção sugerida:** na mesma migração das policies: `revoke insert, update, delete, truncate, references, trigger on public.clientes, public.produtos, public.vendas, public.preco_competidores from anon, authenticated;` (e, se adotar QA-01.02 opção 1/2, revogar também `select` de `anon`).
- dono: T1-lider
- verificado: sim (2026-11-19) — `role_table_grants`: anon só SELECT em produtos/vendas/preco_competidores (e grant de coluna em clientes); authenticated sem nenhum privilégio; sem INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER. Pontas residuais em QA-01.16.

## QA-01.04 — média — scripts de carga usam a role `postgres`
- **Arquivos:** `carga_dados.py:48-55,58-60`, `load_vendas_competidores.py:40-47`
- **Problema:** `SUPABASE_DB_USER` é `postgres.<ref>` — dono do schema, ignora RLS, pode fazer DDL. A credencial mais poderosa do projeto fica no mesmo `.env` lido pelo Next.js (não vaza para o browser, mas está no `process.env` do servidor web sem necessidade). `carga_dados.py` faz `TRUNCATE` das 4 tabelas sem confirmação. Pontos positivos: `sslmode=require`, transação única (rollback se falhar), senha lida do ambiente.
- **Correção sugerida:** criar role `carga_dados` com apenas `truncate, insert, select` nas 4 tabelas e usá-la nos scripts; separar as credenciais do banco num `.env.carga` (ignorado) que o Next não carrega; adicionar confirmação/flag `--sim` antes do TRUNCATE.
- dono: T1-lider
- verificado: não (2026-11-19) — **parcial.** A role `carga_dados` existe (NOLOGIN, sem superuser/bypassrls, com select/insert/delete/truncate e policies próprias), mas os scripts ainda conectam como `postgres`: falta o usuário habilitar o login com senha, criar o `.env` de carga com o usuário `carga_dados.<ref>` e tirar `restart identity` de `carga_dados.py:60` (exige ser dono da sequence). O `.env` da raiz continua com a credencial `postgres`. Dono: usuário + T1-lider.

## QA-01.05 — média — paginação pode truncar dados silenciosamente
- **Arquivo:** `lib/supabase.ts:21,35`
- **Problema:** o laço para quando `data.length < PAGE`. Se o `max-rows` da API do projeto for configurado abaixo de 1000 (ex.: 500), a 1ª página volta com 500 linhas e o laço encerra achando que acabou → dashboard mostra ~1/6 da receita **sem erro**. Ordenação por PK (estável) e tratamento de erro estão corretos.
- **Correção sugerida:** pedir `select(columns, { count: "exact" })` na 1ª página e iterar até `rows.length >= count` (ou até receber página vazia), e lançar erro se `rows.length !== count` ao final.
- dono: T1-lider
- verificado: sim (2026-11-19) — `count: "exact"`, avanço por linhas recebidas e erro se `rows.length !== total`. Obs. menor: o count é pedido em toda página (custo extra pequeno; bastaria na 1ª).

## QA-01.06 — média — validação de dataset vazio só cobre `vendas`
- **Arquivo:** `lib/data.ts:19-24`
- **Problema:** se a policy for aplicada só em `vendas` (ou falhar em `produtos`), `produtos` volta vazio e **toda** a receita cai em "Sem cadastro"; `precoCompetidores` vazio zera Pricing — sem erro.
- **Correção sugerida:** validar as 4 tabelas (`clientes`, `produtos`, `vendas`, `precoCompetidores` > 0) com mensagem indicando qual veio vazia.
- dono: T1-lider
- verificado: sim (2026-11-19) — `lib/data.ts` lança erro listando as tabelas vazias.

## QA-01.07 — média — nenhum cache entre requests
- **Arquivos:** `app/page.tsx:7` (`force-dynamic`), `lib/data.ts:11` (`react.cache` = só por request)
- **Problema:** os dados são um snapshot estático (vendas até 2026-01-11, 1 coleta de concorrentes), mas cada acesso refaz ~7 requests REST (vendas = 4 páginas) e ~4 mil linhas. Desperdício e latência.
- **Correção sugerida:** envolver a leitura com `unstable_cache(…, ["dataset"], { revalidate: 3600 })` (ou `export const revalidate = 3600` na página no lugar de `force-dynamic`), mantendo `react.cache` para deduplicar no request.
- dono: T1-lider
- verificado: sim (2026-11-19) — `unstable_cache(loadDataset, ["dataset-v1"], { revalidate: 300 })` + `react.cache`. Funciona mesmo com `force-dynamic` em `app/page.tsx:7` (data cache). Lembrete: ao mudar o formato do Dataset, trocar a chave `dataset-v1`.

## QA-01.08 — média — `.gitignore` incompleto
- **Arquivo:** `.gitignore:1-5`
- **Problema:** ignora só `.env` exato. Não cobre `.env.local`, `.env.*`, `.claude/settings.local.json`, `__pycache__/`, `.venv/`, nem `detalhe projeto.txt` (QA-01.01).
- **Correção sugerida:** adicionar `.env*` + `!.env.example`, `.claude/settings.local.json`, `__pycache__/`, `.venv/`, `*.pyc`; e criar `.env.example` só com os **nomes** das variáveis.
- dono: T1-lider
- verificado: sim (2026-11-19) — `.env*`, `!.env.example`, `detalhe projeto.txt`, `.claude/settings.local.json`, `__pycache__/`, `.venv/`. Falta `*.pyc` (opcional, coberto por `__pycache__/`) e o `.env.example`.

## QA-01.09 — baixa — carregamento integral das tabelas
- **Arquivo:** `lib/data.ts:12-17`
- **Problema:** com 3.020 vendas é ok (~4 mil linhas, centenas de KB). Escala linearmente: com 1M de vendas seriam 1.000 requests sequenciais e centenas de MB em memória por render.
- **Correção sugerida:** aceitável para o escopo atual (documentar o limite). Caminho de evolução: agregações em SQL (views/RPC por dia×canal, por produto, por cliente) e o servidor buscar só os agregados — combina com QA-01.02 opção 3.
- dono: T1-lider
- verificado: não

## QA-01.10 — baixa — ausência de FK vendas→produtos
- **Fonte:** catálogo — só existe `vendas_id_cliente_fkey` e `preco_competidores_id_produto_fkey`.
- **Problema:** permitiu os 20 órfãos (R$ 4.240,01). Decisão de negócio já cobre o tratamento ("Sem cadastro"), mas novos órfãos continuarão entrando sem aviso.
- **Correção sugerida:** após saneamento (cadastrar os produtos faltantes como "Sem cadastro" ou corrigir os ids), criar `foreign key (id_produto) references produtos … not valid` — protege linhas novas sem validar as antigas. O índice `vendas_id_produto_idx` já existe.
- dono: T1-lider
- verificado: não

## QA-01.11 — baixa — sem error boundary
- **Arquivo:** `app/page.tsx:18-20` (não há `app/error.tsx`)
- **Problema:** com RLS fechado, `getDataset` lança e as 3 seções caem na página de erro genérica do Next, sem a mensagem explicativa (em produção a mensagem é mascarada).
- **Correção sugerida:** `app/error.tsx` (client) com texto amigável "Dados indisponíveis — verifique permissões de leitura" e/ou boundary por seção para uma seção falhar sem derrubar as outras.
- dono: T1-lider
- verificado: sim (2026-11-19) — `app/error.tsx` com botão de nova tentativa. Em produção o Next mascara `error.message` (mostra texto genérico + digest), o que é desejável.

## QA-01.12 — baixa — formatação de sinal em percentuais
- **Arquivo:** `lib/format.ts:7,14,16`
- **Problema:** (a) `fmtPct(-0.04)` = `"-4,0%"` (hífen ASCII) e `fmtDeltaPct(-0.04)` = `"−4,0%"` (U+2212) — dois sinais de menos diferentes no mesmo dashboard. (b) valores que arredondam para zero ganham sinal: `fmtDeltaPct(-0.00001)` = `"−0,0%"`, `fmtPct(-0.00001)` = `"-0,0%"`. Comportamento documentado em `tests/format.test.ts`.
- **Correção sugerida:** em `fmtDeltaPct`, decidir o sinal após arredondar (`Math.round(v*1000)===0 → "0,0%"`); usar `signDisplay: "exceptZero"` do Intl, ou padronizar o menos tipográfico também em `fmtPct`.
- dono: T1-lider
- verificado: sim (2026-11-19) — `fmtPct` usa "−" e ambos removem o sinal de valores que arredondam para zero; `tests/format.test.ts` atualizado.

## QA-01.13 — baixa — script de carga parcial não idempotente
- **Arquivo:** `load_vendas_competidores.py:50-58`
- **Problema:** não faz TRUNCATE; rodar de novo falha na PK de `vendas` (rollback, ok) — mas se `vendas` estiver vazio e `preco_competidores` não, duplica as 728 linhas de concorrentes (id é identity). Está superado por `carga_dados.py`.
- **Correção sugerida:** remover o script ou marcá-lo como obsoleto.
- dono: T1-lider
- verificado: não

## QA-01.14 — baixa — documentação de tipos
- **Arquivo:** `lib/types.ts:2`
- **Problema:** diz "Colunas numeric chegam do PostgREST como number", mas `lib/data.ts:26-31` normaliza justamente porque podem chegar como string. Além disso `Number(null)` vira `0` e `Number("x")` vira `NaN` sem aviso.
- **Correção sugerida:** ajustar o comentário ("normalizadas para number em lib/data.ts") e, opcionalmente, validar `Number.isFinite` na normalização.
- dono: T1-lider
- verificado: sim (2026-11-19) — comentário de `lib/types.ts:2` corrigido.

## QA-01.15 — baixa — aviso às seções (harness de testes)
- **Problema:** `lib/data.ts` e `lib/supabase.ts` importam `server-only`, que **lança erro** fora do ambiente RSC — Vitest não consegue importá-los. Se `sections/<secao>/metrics.ts` importar `@/lib/data` (mesmo só para tipos sem `import type`), o teste quebra.
- **Correção sugerida:** `metrics.ts` deve importar apenas `import type { … } from "@/lib/types"` e `@/lib/format`. Usar `tests/fixtures.ts` (`makeDataset()`, `ESPERADO`) nos testes. Também: não enviar `nome_cliente` para client components além do estritamente necessário (PII no payload RSC) — será checado na auditoria das seções.
- dono: T2-vendas, T3-pricing, T4-clientes
- verificado: sim (2026-11-19) — os três `metrics.ts` importam só tipos/format; teste automático em cada `tests/<secao>.test.ts`. Nomes de clientes pseudonimizados (QA-02.01).

---

## Harness de testes entregue
- `tests/fixtures.ts` — `makeDataset()` (cópia profunda) + `dataset` + `ESPERADO` (valores calculados à mão). Bordas: venda órfã `P999`, cliente `C1` nos dois canais, cliente `C3` sem compras, produto `P3` sem concorrente, `P4` sem vendas, praticado abaixo (V1)/igual (V2, V4)/acima (V3) da tabela, virada de meia-noite (V2/V3), véspera de Natal, último dia da janela.
- `tests/fixtures.test.ts` — garante a coerência fixture ↔ `ESPERADO` (6 testes).
- `tests/format.test.ts` — `lib/format.ts` completo (15 testes; normaliza NBSP do Intl).
- `npm test`: **2 arquivos, 21 testes, todos passando** (Vitest 3.2.4, Node 24.11).

## QA-01.16 — média — privilégios padrão e sequence ainda abertos para anon/authenticated
- **Fonte:** `pg_default_acl` e `has_sequence_privilege` (só SELECT), 2026-11-19.
- **Problema:** (a) os privilégios padrão do schema `public` (donos `postgres` e `supabase_admin`) continuam concedendo `arwdDxtm` em tabelas, `rwU` em sequences e `X` em funções para `anon` e `authenticated`. **Toda tabela nova** criada em `public` nasce com escrita e TRUNCATE liberados para a chave pública, e o RLS vem desligado por padrão em tabela nova. O endurecimento da migração vale só para as 4 tabelas atuais. (b) `anon` mantém USAGE/UPDATE em `preco_competidores_id_seq` (não é exposto pelo PostgREST, mas sobrou da concessão padrão). (c) `anon` pode executar `public.iniciais_nome` via `/rest/v1/rpc` (função pura e inofensiva; registro para ficar completo).
- **Correção sugerida (DDL, precisa da aprovação do usuário):**
  `alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;`
  `alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;`
  `alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;`
  `revoke all on sequence public.preco_competidores_id_seq from anon, authenticated;`
  `revoke execute on function public.iniciais_nome(text) from public, anon, authenticated;`
  e incluir no checklist: toda tabela nova deve ter `enable row level security`.
- dono: T1-lider
- verificado: não
