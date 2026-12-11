# Dashboard E-commerce

Dashboard executivo de uma operação de e-commerce + loja física, com três seções:
**Vendas & Receita**, **Pricing & Margem** e **Clientes & Comportamento**. Os dados vêm de
4 tabelas no Supabase (Postgres) e são lidos **somente no servidor**.

Projeto construído por uma equipe de 6 agentes (líder, 3 especialistas de seção, QA e documentador).
Coordenação em [`.team/`](.team/); documentação em [`docs/`](docs/).

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | Next.js 15 (App Router, Server Components) |
| UI | React 19 + Tailwind CSS 4 |
| Gráficos | Recharts 3 (client components que recebem dados já agregados) |
| Dados | Supabase (Postgres) via `@supabase/supabase-js` 2, com a chave pública (respeita RLS) |
| Testes | Vitest 3 (`tests/**/*.test.ts`) |
| Runtime | Node 24 |
| Carga de dados | Python 3 + `psycopg` + `python-dotenv` (scripts na raiz) |

## Estrutura de pastas

```
.
├── app/                     # Next.js App Router (layout, página única, globals.css com tokens)
├── components/ui/           # Componentes compartilhados: SectionHeader, KpiGrid, KpiCard, ChartCard, Insight, Legend, DataTable, ChartTooltip
├── lib/
│   ├── supabase.ts          # Cliente Supabase server-only + fetchAll paginado
│   ├── data.ts              # getDataset(): lê as 4 tabelas uma vez por request (React cache)
│   ├── types.ts             # Tipos das 4 tabelas
│   ├── format.ts            # Formatadores pt-BR (fmtBRL, fmtPct, diaKey...)
│   └── design.ts            # Tokens de gráfico (SERIES, CANAL_COLOR, AXIS, GRID...)
├── sections/
│   ├── vendas/              # Seção Vendas & Receita   (index.tsx, metrics.ts, kpis.md, charts/)
│   ├── pricing/             # Seção Pricing & Margem   (idem)
│   └── clientes/            # Seção Clientes           (idem)
├── tests/                   # Testes Vitest das funções puras de metrics.ts
├── supabase/migrations/     # Migração de policies de leitura (RLS)
├── data/                    # CSVs de origem (clientes, produtos, vendas, preco_competidores)
├── carga_dados.py           # Recarga completa das 4 tabelas a partir de data/
├── docs/                    # Documentação do projeto
└── .team/                   # Decisões, design system, convenções, tarefas, QA, status
```

## Setup

### 1. Pré-requisitos
- Node 24 e npm.
- Python 3 (apenas para a carga de dados) com `pip install psycopg[binary] python-dotenv`.

### 2. Dependências
```bash
npm install
```

### 3. Variáveis de ambiente
O projeto usa o arquivo **`.env` já existente na raiz** (ignorado pelo git). Não há prefixo
`NEXT_PUBLIC_`: nenhuma variável chega ao navegador.

| Variável | Uso |
|---|---|
| `SUPABASE_URL` | URL do projeto — lida pelo app, só no servidor (`lib/supabase.ts`) |
| `SUPABASE_KEY` | Chave **pública** (respeita RLS) — lida pelo app, só no servidor |
| `SUPABASE_PROJECT_REF` | Referência do projeto (informativa) |
| `SUPABASE_ANON_KEY` | Chave anon legada (formato JWT) — não usada pelo app |
| `SUPABASE_DB_HOST`, `SUPABASE_DB_PORT`, `SUPABASE_DB_NAME`, `SUPABASE_DB_USER`, `SUPABASE_PASSWORD` | Conexão Postgres via session pooler — usadas **só** pelos scripts Python de carga |

Nunca há service role no projeto. Não comite o `.env` nem copie valores para a documentação.

### 4. Carga de dados (opcional — o banco já está carregado)
```bash
python carga_dados.py
```
Atenção: o script **apaga (TRUNCATE) as 4 tabelas** e recarrega tudo a partir de `data/*.csv`,
numa única transação (se falhar, nada é apagado). Ele não usa mais `restart identity`. Regra do projeto: escrita via session pooler;
leitura/inspeção via MCP Supabase.

Recomendado: rodar a carga com a role dedicada **`carga_dados`** (privilégios mínimos), e não com `postgres`.
Ela já existe no banco, mas está sem login. Para habilitá-la (pendência QA-01.04):
1. No SQL Editor: `alter role carga_dados with login password '<senha>'`. Escolha uma senha nova e nunca a registre em arquivo versionado.
2. Use o usuário `carga_dados.<project_ref>` e essa senha num `.env` de carga separado (`.env*` já está no `.gitignore`).

### 5. Policies de leitura (RLS)
**Já aplicadas no projeto em 2026-11-19 (T02).** Este passo só é necessário num banco novo. Sem policies,
RLS faz a chave pública ler 0 linhas, e o app mostra um erro explícito. A migração é:

```
supabase/migrations/20261119000000_dashboard_read_only_policies.sql
```
(pelo SQL Editor do Supabase, `supabase db push` ou MCP `apply_migration`). Depois dela, aplique o endurecimento:

```
supabase/migrations/20261119010000_endurecer_acesso.sql
```
Resultado final:
- leitura só para `anon`, sem escrita nem TRUNCATE para `anon`/`authenticated`;
- `nome_cliente` bloqueado: o app lê a coluna gerada `iniciais`;
- privilégios padrão endurecidos para tabelas futuras;
- role `carga_dados` para a carga de dados.

Ambas já estão aplicadas neste projeto.

### 6. Rodar
```bash
npm run dev        # desenvolvimento: http://localhost:3000
npm test           # testes Vitest
npm run typecheck  # checagem de tipos
```

### 7. Produção
```bash
npm run build && npm start   # http://localhost:3000
```
O script `prebuild` apaga `.next` antes de cada build. Ele existe porque, com Node 24, o cache do webpack
falhava ("WasmHash … reading 'length'") ao reaproveitar `.next/cache`.

## Status atual (2026-11-19)

| Etapa | Status |
|---|---|
| Fase 0 — verificação do banco e do ambiente | concluída |
| Fase 1 — fundação (lib, design system, componentes, convenções) — T01 | pronta |
| Policies RLS de leitura — T02 | aplicada em 2026-11-19 e endurecida no mesmo dia (só `anon` lê; `nome_cliente` bloqueado; sem escrita) |
| Seção Vendas — T03 | pronta; QA-03 8/8 verificado |
| Seção Pricing — T04 | pronta; QA-04 8/8 verificado (+1 informativo) |
| Seção Clientes — T05 | pronta; QA-02 9/9 verificado |
| QA da fundação — T06 | pronta; 10 verificados (inclui .02 e .03), 3 dívida técnica aceita, .01 e .04 pendentes com o usuário; .16 resolvido |
| Segurança do banco | advisor de segurança sem alertas; página sem nenhum nome de cliente |
| QA das seções — T07 | pronta; typecheck OK; `npm test` 5 arquivos, 113 testes passando |
| Documentação Fase 0/1 — T08 | pronta |
| Documentação das seções — T09 | pronta |
| Dashboard local | renderizando com dados reais em http://localhost:3000 |
| Integração final — T10 | **pronta**: dashboard integrado e conferido no Chrome em desktop e em 360px |
| Build de produção | `npm run build` passa; nenhum valor de chave ou senha do `.env` aparece em `.next/static` |

### Pendências
- **Segurança, aguardando o usuário** (detalhes em [docs/02](docs/02-fase1-decisoes.md#riscos-ainda-em-aberto-aguardando-o-usuário)):
  - **QA-01.01:** o arquivo local `detalhe projeto.txt` continha a senha do banco em texto puro. Ele já está no `.gitignore`,
    mas recomenda-se **trocar a senha do banco** no painel do Supabase, atualizar o `.env` e apagar o arquivo.
  - **QA-01.04:** habilitar o login da role `carga_dados` e usá-la nos scripts de carga (passos na seção 4 do setup).
- **Dívida técnica aceita:** leitura integral das tabelas, FK vendas→produtos e o script de carga antigo.

## Documentação

- [docs/01-fase0-verificacao.md](docs/01-fase0-verificacao.md) — esquema das tabelas, volumes, períodos e problemas de dados
- [docs/02-fase1-decisoes.md](docs/02-fase1-decisoes.md) — decisões de negócio, domínio, margem proxy, segurança/RLS
- [docs/03-arquitetura.md](docs/03-arquitetura.md) — fluxo de dados, cache, convenções e design system
- [docs/04-kpis.md](docs/04-kpis.md) — KPIs por seção (em construção)
- [docs/05-qa.md](docs/05-qa.md) — achados de QA e status
- [docs/CHANGELOG.md](docs/CHANGELOG.md) — histórico
