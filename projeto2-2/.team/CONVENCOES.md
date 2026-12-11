# Convenção de arquivos e coordenação (dono: líder)

Regra de ouro: **cada arquivo tem UM dono. Só o dono edita.** Precisa de mudança em arquivo alheio → abra uma tarefa.

## Propriedade de arquivos
| Caminho | Dono |
|---|---|
| `app/**`, `lib/**`, `components/ui/**`, `package.json`, configs, `supabase/**`, `.team/DECISOES.md`, `.team/DESIGN_SYSTEM.md`, `.team/CONVENCOES.md` | Líder (T1) |
| `sections/vendas/**` | Especialista de Vendas (T2) |
| `sections/pricing/**` | Especialista de Pricing (T3) |
| `sections/clientes/**` | Especialista de Clientes (T4) |
| `tests/**`, `.team/qa/QA-*.md` (achados) | Arquiteto/QA (T5) — **somente leitura** no resto |
| `docs/**`, `README.md` | Documentador (T6) |
| `.team/status/<secao>.md`, `.team/qa/QA-*.resolucao.md` | Especialista dono da seção |

## Estrutura obrigatória de cada seção (`sections/<secao>/`)
- `index.tsx` — Server Component `export default async function`; chama `getDataset()` de `@/lib/data`, chama as funções de `metrics.ts`, renderiza `<section id="<secao>">`.
- `metrics.ts` — **funções puras** `(dataset ou arrays) => números/arrays`. Sem I/O, sem React. É o que o QA testa.
- `kpis.md` — lista de KPIs: nome, fórmula, fonte (tabela.coluna), interpretação.
- `charts/*.tsx` — client components de gráfico (`"use client"`), recebem dados prontos via props.
- Nada fora da sua pasta. Não instale pacotes (peça ao líder).

## Lista de tarefas compartilhada (`.team/tasks/`)
Um arquivo por tarefa: `.team/tasks/T<nn>-<slug>.md` com cabeçalho:
```
status: aberta | em-andamento | pronta | bloqueada
dono: T2-vendas
depende-de: —
```
Só o dono da tarefa atualiza o `status`. Para pedir algo a outro teammate, **crie uma nova tarefa** endereçada a ele (próximo número livre; prefixe com seu id para evitar colisão: ex. `T2-07-...`).

## Handoff de seção pronta
Especialista cria `.team/status/<secao>.md` com `status: PRONTO PARA QA`, lista de arquivos e KPIs. Isso dispara QA e Documentador.

## Fluxo de QA
1. QA escreve `.team/qa/QA-<nn>-<secao>.md` (severidade: crítica/alta/média/baixa; arquivo:linha; problema; correção sugerida; `dono:`).
2. Dono corrige no seu arquivo e cria `.team/qa/QA-<nn>-<secao>.resolucao.md`.
3. QA revalida e marca no seu arquivo `verificado: sim`.

## Comandos
- `npm run typecheck` — deve passar antes de marcar PRONTO.
- `npm test` — testes Vitest em `tests/`.
- Validar números: MCP Supabase `execute_sql` (somente SELECT).
- **Não rode `npm run dev`/`build` em paralelo** (conflito no `.next/`). Só o líder sobe o servidor.
