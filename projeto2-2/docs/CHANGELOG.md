# Changelog

## 2026-11-19

### Fase 0 — Verificação
- MCP Supabase conectado ao projeto `wcrkunjohyjtuujhgrrg`; `.env` revisado (sem service role, ignorado pelo git).
- Dados carregados nas 4 tabelas via `carga_dados.py` (session pooler): clientes 50, produtos 215, vendas 3.020, preco_competidores 728.
- Levantados problemas de dados: sem custo, 20 vendas sem produto cadastrado, sem id de pedido, timestamps sem timezone, janela de 30 dias com festas, snapshot único de concorrentes.

### Fase 1 — Fundação (T01, pronta)
- Projeto Next.js 15 + React 19 + Tailwind 4 + Recharts 3 + supabase-js + Vitest criado.
- `lib/supabase.ts` (cliente server-only, paginação), `lib/data.ts` (`getDataset` com `cache()`), `lib/types.ts`, `lib/format.ts`, `lib/design.ts`.
- `components/ui` (SectionHeader, KpiGrid, KpiCard, ChartCard, Insight, Legend, DataTable, ChartTooltip) e tokens light/dark em `app/globals.css`.
- `app/page.tsx` com as 3 seções em `Suspense`, `dynamic = "force-dynamic"`.
- Publicados `.team/DECISOES.md`, `DESIGN_SYSTEM.md`, `CONVENCOES.md` e tarefas T01–T10.
- Decisões: mapeamento de domínio por seção, fronteiras de KPI, margem proxy, tratamento "Sem cadastro".

### Segurança
- Migração `20261119000000_dashboard_read_only_policies.sql` criada (SELECT para anon/authenticated).
- **T02 bloqueada:** aplicação negada pelo controle de permissões; aguardando aprovação do usuário.

### Documentação (T08, pronta)
- Criados `README.md` e `docs/01`–`05` + este changelog. `04-kpis.md` e `05-qa.md` são esqueletos.

### T02 resolvida
- O usuário autorizou, e o líder aplicou a migração de policies de SELECT. A chave pública passou a ler as 4 tabelas.
- Depois disso, o dashboard renderiza com **dados reais** em http://localhost:3000.

### QA-01: auditoria da fundação (T06)
- 15 achados (2 altos, 6 médios, 7 baixos) e harness de testes com 21 testes passando. Detalhes em [05-qa.md](05-qa.md).
- Correções do líder, que aguardam revalidação do QA:
  - **.05** `fetchAll` passou a usar contagem exata, e a paginação não perde mais linhas sem avisar.
  - **.06** `getDataset` agora checa se qualquer uma das 4 tabelas veio vazia.
  - **.07** a leitura usa `unstable_cache` com revalidação de 300 s (antes não havia cache entre requests).
  - **.08** o `.gitignore` foi completado (`.env*` exceto `.env.example`, `detalhe projeto.txt`, `.claude/settings.local.json`, `__pycache__/`, `.venv/`).
  - **.11** foi criado `app/error.tsx` com mensagem amigável.
  - **.12** o sinal de percentuais foi padronizado em `lib/format.ts`.
  - **.14** o comentário de `lib/types.ts` foi corrigido.
- Continuam abertos: .01 (trocar a senha do banco e apagar `detalhe projeto.txt`), .02 (exposição de PII pelas policies),
  .03 (revoke de escrita/TRUNCATE), .04 (role dos scripts de carga), .09, .10, .13 e .15.

### Seções
- **Clientes (T05)** marcada PRONTO PARA QA: 8 KPIs documentados em [04-kpis.md](04-kpis.md).
- **Vendas (T03)** marcada PRONTO PARA QA: 12 KPIs documentados em [04-kpis.md](04-kpis.md).
- **Pricing (T04)** marcada PRONTO PARA QA: 4 KPIs principais, 7 de apoio e o cenário de margem com premissa
  de custo de 60%, documentados em [04-kpis.md](04-kpis.md).
- **T3-01:** `fmtDec2` (número com 2 casas, usado no índice de preço) foi adicionado a `lib/format.ts` a pedido do Pricing.

### QA das seções (T07) e correções
- **QA-02 (Clientes, 9 achados):** nomes de clientes trocados por pseudônimos (LGPD); narrativa por limiares;
  manchete com a condição certa; dias de calendário; `canalPorCliente` removida.
- **QA-03 (Vendas, 8 achados):** os números de produto foram corrigidos (**líder Camisa Social 11,9%, top 3 = 30,2%**, 185 produtos
  cadastrados; antes os docs agrupavam por nome). Sem os dias de festas, **não há padrão semanal robusto**, e a recomendação
  de campanha às sextas foi removida. Os períodos de festas agora vêm do ano dos dados.
- **QA-04 (Pricing, 9 achados):** o KPI virou "Desconto vs tabela atual (proxy)"; o índice principal agora é o **ponderado 1,01**;
  o histograma ficou legível em 360px; `fmtDec2` entrou no lugar do formatador local; preços ≤ 0 e coletas múltiplas foram tratados.
- Revalidação do QA em andamento. Testes a ajustar: `tests/clientes.test.ts` (T4-01) e `tests/pricing.test.ts` (04.06). (concluído no fechamento, abaixo)
- Docs: `04-kpis.md` foi reescrito com os números corrigidos, e `05-qa.md` traz os achados e as resoluções. **T2-01 fechada.**

### DESIGN_SYSTEM (T4-02)
- O grid acompanha o eixo de valor: é vertical em barras horizontais.
- A altura de barras horizontais ranqueadas segue `max(CHART_HEIGHT, n×22+40)`.

### Fase 3: integração (`app/page.tsx`)
- Cabeçalho com o período dos dados, navegação fixa com âncoras para as 3 seções e rodapé com notas de dados.
- `revalidate = 300` s no lugar de `force-dynamic`.

### Fechamento
- **Revalidação do QA:** QA-02 9/9, QA-03 8/8 e QA-04 8/8 verificados (QA-04.09 é informativo). Do QA-01, 8 itens
  foram verificados (.05, .06, .07, .08, .11, .12, .14 e .15). `npm run typecheck` OK; `npm test` com **5 arquivos e 113 testes passando**.
- **T10 pronta:** dashboard integrado e **conferido no Chrome em desktop**.
- Decisões da Fase 3 copiadas para [02-fase1-decisoes.md](02-fase1-decisoes.md#fase-3--fechamento):
  - dívida técnica aceita: QA-01.09, .10 e .13;
  - segurança pendente de decisão do usuário: QA-01.01 a .04.
- **T09 pronta.** Docs finais: placar de QA em `05-qa.md`, e status e pendências no README.

### Build de produção e verificação em 360px
- `npm run build` passa. O build revelou um bug, que foi corrigido: `export const revalidate` em `app/page.tsx` precisa ser
  um **literal** (`300`), não uma constante importada.
- Novo script `prebuild`, que apaga `.next` antes do build. Motivo: com Node 24, o cache do webpack falhava com
  "WasmHash … reading 'length'" ao reaproveitar `.next/cache`.
- Segurança: confirmado que nenhum valor de chave ou senha do `.env` aparece em `.next/static`.
- **360px verificado no navegador** (iframe de 360px no Chrome): sem rolagem horizontal e sem elementos transbordando. Correções:
  - `min-w-0` em `ChartCard`/`KpiCard` (o overflow vinha dos itens do grid);
  - valor do KPI em `text-xl` no celular;
  - nav sem barra de rolagem visível;
  - rótulos do `MixCanalChart` (Clientes) girados.
- O histograma de Pricing (QA-04.02) também foi confirmado no navegador.
- Produção: `npm run build && npm start` (porta 3000).

### Endurecimento de segurança do banco
O usuário autorizou e o líder aplicou duas migrações: `supabase/migrations/20261119010000_endurecer_acesso.sql` e
"endurecer_privilegios_padrao", que está na seção 4 do mesmo arquivo.

O que mudou:
- **Escrita e leitura:** `anon` e `authenticated` ficaram sem nenhuma escrita nem TRUNCATE. `authenticated` também perdeu a leitura, e as policies agora valem só para `anon`.
- **Clientes:** nova coluna gerada `iniciais` (função `public.iniciais_nome`). `anon` lê só `id_cliente`, `iniciais`, `estado`, `pais` e `data_cadastro`.
  **`nome_cliente` ficou bloqueado** (REST devolve 401).
- **Privilégios padrão:** tabelas e sequences futuras não dão escrita a `anon`/`authenticated`. A sequence e a função não ficam expostas.
- **Carga de dados:** nova role `carga_dados` (NOLOGIN) com select/insert/delete/truncate e policies próprias. `carga_dados.py` perdeu o `restart identity`.
- **App:** `lib/types` e `lib/data` leem `iniciais`. O pseudônimo de Clientes recebe as iniciais prontas, e a chave de cache passou a `dataset-v2`.

Verificações:
- QA-01.02 e .03 verificados, e QA-01.16 resolvido.
- Advisor de segurança sem alertas.
- typecheck OK, 113 testes passando e build OK.
- A página não contém nenhum dos 50 nomes, nem partes de nome.

### Pendências
- **QA-01.01 (usuário):** trocar a senha do banco e apagar `detalhe projeto.txt`.
- **QA-01.04 (usuário), para concluir:**
  1. rodar `alter role carga_dados with login password '<senha>'` no SQL Editor;
  2. executar os scripts com o usuário `carga_dados.<project_ref>` e essa senha, num `.env` de carga separado.
- Dívida técnica aceita: QA-01.09, .10 e .13.
