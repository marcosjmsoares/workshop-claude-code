# Arquitetura

## Fluxo de dados (server-only)

```
Supabase (Postgres, RLS)
   │  chave pública SUPABASE_KEY — só no servidor
   ▼
lib/supabase.ts   getSupabase() + fetchAll(tabela, colunas, ordem)   [import "server-only"]
   │  pagina de 1000 em 1000 (limite do PostgREST), ordenação estável
   ▼
lib/data.ts       getDataset() = React cache(unstable_cache(loadDataset, 300 s)) → { clientes, produtos, vendas, precoCompetidores }
   │  normaliza numeric → number; erro explícito se QUALQUER tabela vier vazia (RLS/policy ausente)
   ▼
sections/<secao>/index.tsx   Server Component async
   │  chama funções puras de metrics.ts
   ▼
sections/<secao>/charts/*.tsx   client components ("use client") — recebem arrays pequenos já agregados
```

- **Nada é buscado no navegador.** O browser recebe HTML + props serializadas dos gráficos.
- **Permissões no banco** (desde o endurecimento de 2026-11-19):
  - a chave pública (`anon`) só pode fazer SELECT, e `authenticated` não lê nem escreve;
  - em `clientes`, `anon` não acessa `nome_cliente` e lê a coluna gerada `iniciais` (`public.iniciais_nome`). O app
    (`lib/types`, `lib/data`) lê `iniciais`, e o pseudônimo da seção Clientes é montado a partir delas, então nenhum nome chega ao servidor web;
  - a carga de dados tem uma role própria, `carga_dados`.
- `lib/supabase.ts` e `lib/data.ts` importam `server-only`: importá-los num client component quebra o build.
- As colunas lidas são explícitas (sem `select *`).

## Cache e renderização
- **Entre requests:** a leitura é envolvida por `unstable_cache` (chave `dataset-v2`, `REVALIDATE_SECONDS = 300`). A chave mudou de `v1` para `v2` quando o formato do dataset trocou o nome do cliente por `iniciais`.
  O snapshot é reaproveitado por 5 minutos (correção de QA-01.07).
- **Dentro do request:** `cache()` do React. As três seções renderizam em paralelo, mas `getDataset` roda uma vez só.
- `app/page.tsx` usa `export const revalidate = 300` no lugar de `force-dynamic`: página e dados são regenerados no máximo a cada 5 minutos.
  O valor precisa ser um **literal**: o Next analisa esse export de forma estática, e uma constante importada
  (`REVALIDATE_SECONDS`) quebrou o `npm run build`. Se o tempo mudar, os dois lugares precisam ser alterados juntos.

## Build e produção
- `npm run build && npm start` (porta 3000).
- `prebuild` apaga `.next` antes do build, para contornar uma falha do cache do webpack com Node 24 ("WasmHash … reading 'length'").
- Nenhuma variável `NEXT_PUBLIC_`. Foi confirmado que nenhum valor de chave ou senha do `.env` aparece em `.next/static`.

## Responsividade
- Verificado em 360px no navegador: sem rolagem horizontal.
- Os itens de grid (`ChartCard`, `KpiCard`) usam `min-w-0`, porque sem isso o conteúdo dos gráficos estoura a coluna.
- No celular, o valor do KPI usa `text-xl`, a nav rola sem barra visível e rótulos longos de eixo são girados.
- `app/error.tsx` mostra uma mensagem amigável quando a leitura falha (correção de QA-01.11).
- Cada seção fica num `<Suspense>` com esqueleto "Carregando…", então uma seção lenta não bloqueia as outras.

## Página integrada (Fase 3, `app/page.tsx`)
1. **Cabeçalho:** mostra "Visão executiva · Pricing & Vendas", o título e o **período dos dados**. O período é calculado
   (primeira e última `data_venda`, mais a data da coleta de preços de concorrentes) e fica num `Suspense` próprio.
2. **Navegação fixa** (`sticky`) com âncoras numeradas para `#vendas`, `#pricing` e `#clientes`. Rola na horizontal no celular.
3. **Seções** em ordem, cada uma no seu `<Suspense>`.
4. **Rodapé com notas de dados:**
   - fonte e leitura só no servidor, atualizada a cada 5 minutos;
   - a margem é proxy, e o cenário de margem usa uma premissa explícita;
   - as 20 vendas sem cadastro (R$ 4.240,01) estão incluídas e aparecem como "Sem cadastro".

## Convenção de arquivos e donos
Regra de ouro: **cada arquivo tem um dono; só o dono edita.** Pedidos a outro dono viram tarefa em `.team/tasks/`.

| Caminho | Dono |
|---|---|
| `app/**`, `lib/**`, `components/ui/**`, `package.json`, configs, `supabase/**`, `.team/DECISOES.md`, `DESIGN_SYSTEM.md`, `CONVENCOES.md` | Líder (T1) |
| `sections/vendas/**` | Vendas (T2) |
| `sections/pricing/**` | Pricing (T3) |
| `sections/clientes/**` | Clientes (T4) |
| `tests/**`, `.team/qa/QA-*.md` | QA (T5) |
| `docs/**`, `README.md` | Documentador (T6) |
| `.team/status/<secao>.md`, `.team/qa/QA-*.resolucao.md` | Especialista dono da seção |

Cada seção tem: `index.tsx` (Server Component), `metrics.ts` (funções puras, alvo dos testes),
`kpis.md` (nome, fórmula, fonte, interpretação) e `charts/*.tsx` (client components).

**Fluxo:** especialista cria `.team/status/<secao>.md` com `PRONTO PARA QA` → QA registra achados em
`.team/qa/QA-<nn>-<secao>.md` → dono corrige e escreve `.resolucao.md` → QA marca `verificado: sim`.
Antes de marcar pronto: `npm run typecheck` e `npm test`. Só o líder sobe `npm run dev`/`build`.

## Sistema de design (resumo)
Fonte completa: `.team/DESIGN_SYSTEM.md`, tokens em `app/globals.css`, constantes em `lib/design.ts`.

- **Tipografia:** só sans do sistema; título de seção `text-2xl`, título de gráfico `text-base`, números `.tabular`.
- **Layout da seção:** `SectionHeader` → `KpiGrid` (4 KPIs) → gráficos em grade de 2 colunas → `Insight`. Funciona em 360px.
- **Cores:** apenas tokens (light/dark automáticos). Nunca hex solto nas seções.
  - Cor segue a entidade: `CANAL_COLOR` (e-commerce/loja física), `CONCORRENTE_COLOR` (4 concorrentes), `ACCENT` para série única, `MUTED_MARK` para contexto.
  - Categóricas em ordem fixa `SERIES[0..4]`; mais de 5 → "Outros" ou cor única.
  - `DIVERGING` para acima/abaixo de referência (azul = mais barato, vermelho = mais caro); `STATUS` só para estado, com ícone + texto.
- **Gráficos (Recharts 3):**
  - `ResponsiveContainer` com `CHART_HEIGHT`, `AXIS`/`GRID` padrão e um eixo Y só (nunca dual-axis).
  - `ChartTooltip` em todo gráfico e `Legend` quando há 2 ou mais séries.
  - **Grid no eixo de valor** (mudança de 2026-11-19, T4-02): horizontal em barras verticais e linhas; **vertical** em barras
    horizontais (`{...GRID, vertical: true, horizontal: false}`).
  - **Altura variável** em barras horizontais ranqueadas com muitas categorias: `Math.max(CHART_HEIGHT, n * 22 + 40)`,
    para os rótulos continuarem legíveis (ex.: os 22 estados). Os demais gráficos usam `CHART_HEIGHT` fixo.
- **Formatos:** sempre `lib/format.ts` (`fmtBRL`, `fmtBRLCompact`, `fmtPct`, `fmtDeltaPct`, `fmtInt`, `fmtDiaMes`).
- **Storytelling:** manchete da seção = conclusão com número; título do gráfico = o achado; todo `KpiCard` tem `formula`; `Insight` com 2-4 frases e ação recomendada; textos gerados a partir dos dados.

## Componentes compartilhados (`components/ui`)
`SectionHeader`, `KpiGrid`, `KpiCard`, `ChartCard`, `Insight`, `Legend`, `DataTable` (server-safe) e
`ChartTooltip` (client).
