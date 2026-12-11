-- =====================================================================
-- Quiz Verdadeiro ou Falso: Claude Code — setup completo do Supabase
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run.
-- Junta supabase/01_schema.sql + supabase/02_seed_questions.sql numa transação:
-- se algo falhar, nada é aplicado. Pode ser executado mais de uma vez.
-- =====================================================================

begin;

-- =====================================================================
-- Quiz Verdadeiro ou Falso: Claude Code — esquema do banco (Supabase)
-- Execute no SQL Editor do Supabase. Pode ser executado mais de uma vez.
--
-- Tabelas:
--   quiz_questions       banco de perguntas (espelha data/questions.json)
--   quiz_results         uma linha por partida finalizada (ranking)
--   quiz_result_answers  resposta de cada pergunta de cada partida (estatísticas)
--
-- Segurança: o navegador (chave anon) só LÊ. Partidas são gravadas pela
-- função submit_quiz_result, que recalcula a pontuação no servidor a partir
-- das perguntas — o cliente não consegue enviar um placar inventado.
-- =====================================================================

-- ---------- Perguntas ----------
create table if not exists public.quiz_questions (
  id          text primary key check (id ~ '^(ini|int|ava)-[0-9]{3}$'),
  level       text not null check (level in ('iniciante', 'intermediario', 'avancado')),
  statement   text not null check (char_length(statement) between 20 and 220),
  answer      boolean not null,
  explanation text not null check (char_length(btrim(explanation)) > 0),
  reference   text not null check (reference like 'https://%'),
  topic       text not null check (char_length(btrim(topic)) > 0),
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- Prefixo do id deve corresponder ao nível (mesma regra de tests/questions.test.js).
  constraint quiz_questions_id_prefix check (
    left(id, 4) = case level
      when 'iniciante' then 'ini-'
      when 'intermediario' then 'int-'
      else 'ava-'
    end
  )
);

create index if not exists quiz_questions_level_idx
  on public.quiz_questions (level) where active;

create or replace function public.quiz_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists quiz_questions_updated_at on public.quiz_questions;
create trigger quiz_questions_updated_at
  before update on public.quiz_questions
  for each row execute function public.quiz_set_updated_at();

-- ---------- Partidas ----------
create table if not exists public.quiz_results (
  id          uuid primary key default gen_random_uuid(),
  player_name text not null check (char_length(btrim(player_name)) between 1 and 40),
  level       text not null check (level in ('iniciante', 'intermediario', 'avancado')),
  score       smallint not null check (score >= 0),
  total       smallint not null check (total between 1 and 10),
  created_at  timestamptz not null default now(),
  constraint quiz_results_score_le_total check (score <= total)
);

create index if not exists quiz_results_ranking_idx
  on public.quiz_results (level, score desc, created_at);

-- ---------- Respostas de cada partida ----------
create table if not exists public.quiz_result_answers (
  result_id   uuid not null references public.quiz_results (id) on delete cascade,
  position    smallint not null check (position between 1 and 10),
  question_id text not null references public.quiz_questions (id),
  given       boolean,            -- null = tempo esgotado
  correct     boolean not null,
  primary key (result_id, position),
  unique (result_id, question_id)
);

create index if not exists quiz_result_answers_question_idx
  on public.quiz_result_answers (question_id);

-- ---------- RLS: leitura pública, escrita só pela função ----------
alter table public.quiz_questions      enable row level security;
alter table public.quiz_results        enable row level security;
alter table public.quiz_result_answers enable row level security;

drop policy if exists "Perguntas ativas são públicas" on public.quiz_questions;
create policy "Perguntas ativas são públicas"
  on public.quiz_questions for select
  to anon, authenticated
  using (active);

drop policy if exists "Resultados são públicos" on public.quiz_results;
create policy "Resultados são públicos"
  on public.quiz_results for select
  to anon, authenticated
  using (true);

drop policy if exists "Respostas são públicas" on public.quiz_result_answers;
create policy "Respostas são públicas"
  on public.quiz_result_answers for select
  to anon, authenticated
  using (true);

-- Sem políticas de insert/update/delete: o navegador não grava direto nas tabelas.
revoke insert, update, delete, truncate on
  public.quiz_questions, public.quiz_results, public.quiz_result_answers
  from anon, authenticated;
grant select on
  public.quiz_questions, public.quiz_results, public.quiz_result_answers
  to anon, authenticated;

-- ---------- Gravação de partida ----------
-- p_answers: array na ordem da partida, ex.:
--   [{"question_id": "ini-001", "given": true}, {"question_id": "ini-007", "given": null}]
-- "given": true | false | null (null ou ausente = tempo esgotado, conta como erro).
create or replace function public.submit_quiz_result(
  p_player_name text,
  p_level text,
  p_answers jsonb
)
returns public.quiz_results
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result   public.quiz_results;
  v_total    int;
  v_distinct int;
  v_valid    int;
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'p_answers deve ser um array JSON';
  end if;

  v_total := jsonb_array_length(p_answers);
  if v_total not between 1 and 10 then
    raise exception 'A partida deve ter entre 1 e 10 respostas (recebidas: %)', v_total;
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_answers) a
    where jsonb_typeof(a -> 'given') not in ('boolean', 'null')
  ) then
    raise exception '"given" deve ser true, false ou null';
  end if;

  -- Toda pergunta deve existir, estar ativa, ser do nível e aparecer uma única vez.
  select count(distinct a ->> 'question_id'), count(q.id)
    into v_distinct, v_valid
  from jsonb_array_elements(p_answers) a
  left join public.quiz_questions q
    on q.id = a ->> 'question_id' and q.level = p_level and q.active;

  if v_distinct <> v_total or v_valid <> v_total then
    raise exception 'Perguntas inválidas, inativas, repetidas ou de outro nível';
  end if;

  insert into public.quiz_results (player_name, level, score, total)
  values (btrim(p_player_name), p_level, 0, v_total)
  returning * into v_result;

  -- A correção é feita aqui, comparando com a resposta guardada no banco.
  insert into public.quiz_result_answers (result_id, position, question_id, given, correct)
  select v_result.id,
         e.ord,
         q.id,
         (e.a ->> 'given')::boolean,
         coalesce((e.a ->> 'given')::boolean = q.answer, false)
  from jsonb_array_elements(p_answers) with ordinality as e (a, ord)
  join public.quiz_questions q on q.id = e.a ->> 'question_id';

  update public.quiz_results r
     set score = (select count(*) from public.quiz_result_answers x
                  where x.result_id = r.id and x.correct)
   where r.id = v_result.id
  returning * into v_result;

  return v_result;
end;
$$;

revoke execute on function public.submit_quiz_result(text, text, jsonb) from public;
grant execute on function public.submit_quiz_result(text, text, jsonb) to anon, authenticated;

-- ---------- Views para o ranking e as estatísticas ----------
create or replace view public.quiz_leaderboard
with (security_invoker = true) as
select r.id,
       r.level,
       r.player_name,
       r.score,
       r.total,
       r.created_at,
       rank() over (partition by r.level order by r.score desc, r.created_at) as position
from public.quiz_results r;

create or replace view public.quiz_question_stats
with (security_invoker = true) as
select q.id,
       q.level,
       q.topic,
       q.statement,
       count(a.question_id)                         as times_answered,
       count(a.question_id) filter (where a.correct) as times_correct,
       round(100.0 * count(a.question_id) filter (where a.correct)
             / nullif(count(a.question_id), 0), 1)  as pct_correct
from public.quiz_questions q
left join public.quiz_result_answers a on a.question_id = q.id
group by q.id;

grant select on public.quiz_leaderboard, public.quiz_question_stats to anon, authenticated;

-- =====================================================================
-- Quiz Verdadeiro ou Falso: Claude Code — carga das perguntas
-- Gerado a partir de data/questions.json (45 perguntas).
-- Execute DEPOIS de 01_schema.sql. Pode ser reexecutado: atualiza o que já existe.
-- =====================================================================

insert into public.quiz_questions (id, level, statement, answer, explanation, reference, topic)
values
  ('ini-001', 'iniciante', 'O Claude Code é uma ferramenta de programação agêntica que pode ler arquivos, editar código e executar comandos no seu projeto.', true, 'O Claude Code atua como um agente: entende a base de código, edita arquivos e roda comandos, sempre respeitando as permissões configuradas.', 'https://code.claude.com/docs/en/overview', 'conceitos'),
  ('ini-002', 'iniciante', 'O Claude Code só funciona dentro do VS Code.', false, 'O Claude Code roda no terminal (CLI), no aplicativo desktop, na web (claude.ai/code) e em extensões de IDE como VS Code e JetBrains.', 'https://code.claude.com/docs/en/overview', 'superfícies'),
  ('ini-003', 'iniciante', 'O Claude Code pede permissão antes de ações potencialmente arriscadas, como editar arquivos ou executar comandos, de acordo com o modo de permissão configurado.', true, 'Os modos de permissão definem o que o Claude Code pode fazer sem perguntar. No modo manual, ele pede autorização antes de editar arquivos ou rodar comandos.', 'https://code.claude.com/docs/en/permission-modes', 'segurança'),
  ('ini-004', 'iniciante', 'Para usar o Claude Code é obrigatório publicar o código em um repositório público.', false, 'O Claude Code trabalha sobre o diretório local do projeto. Não é preciso publicar o código em lugar nenhum para usá-lo.', 'https://code.claude.com/docs/en/quickstart', 'privacidade'),
  ('ini-005', 'iniciante', 'É possível usar o Claude Code direto no navegador, em claude.ai/code, sem instalar nada na máquina local.', true, 'A versão web roda no navegador sem configuração local, permitindo iniciar tarefas longas e trabalhar em repositórios que você não tem na máquina.', 'https://code.claude.com/docs/en/claude-code-on-the-web', 'superfícies'),
  ('ini-006', 'iniciante', 'Um chatbot comum e o Claude Code funcionam da mesma forma: ambos apenas respondem com texto, sem agir sobre os arquivos do projeto.', false, 'Diferente de um chat, o Claude Code é um agente: ele lê a base de código, edita arquivos em várias partes do projeto, executa comandos e verifica o resultado.', 'https://code.claude.com/docs/en/overview', 'chat vs agente'),
  ('ini-007', 'iniciante', 'O Claude Code pode ajudar a entender um código legado desconhecido, respondendo perguntas sobre arquitetura, fluxos e onde cada funcionalidade está implementada.', true, 'Explorar uma base de código nova é um dos usos comuns: você pede uma visão geral e depois aprofunda em componentes, modelos de dados e fluxos.', 'https://code.claude.com/docs/en/common-workflows', 'casos de uso'),
  ('ini-008', 'iniciante', 'O Claude Code pode escrever testes para código que ainda não tem cobertura, executá-los e corrigir as falhas encontradas.', true, 'Escrever testes para código não testado, rodá-los e corrigir falhas é um dos exemplos citados na documentação de tarefas que o Claude Code automatiza.', 'https://code.claude.com/docs/en/overview', 'casos de uso'),
  ('ini-009', 'iniciante', 'Como o Claude Code é um agente, a recomendação é integrar as mudanças que ele faz sem que nenhuma pessoa precise revisá-las.', false, 'A documentação recomenda revisar o trabalho gerado, por exemplo um pull request, antes de enviá-lo. O papel humano de revisão continua essencial.', 'https://code.claude.com/docs/en/common-workflows', 'papel humano'),
  ('ini-010', 'iniciante', 'O Claude Code também está disponível em um aplicativo desktop, que permite revisar diffs visualmente e rodar várias sessões lado a lado.', true, 'O app desktop é uma das superfícies do Claude Code e já inclui o produto, sem precisar instalar o CLI separadamente.', 'https://code.claude.com/docs/en/overview', 'superfícies'),
  ('ini-011', 'iniciante', 'O Claude Code só consegue trabalhar em projetos escritos em Python.', false, 'O Claude Code funciona em qualquer diretório e linguagem, inclusive pastas de documentação e anotações em Markdown.', 'https://code.claude.com/docs/en/common-workflows', 'casos de uso'),
  ('ini-012', 'iniciante', 'O Claude Code pode ajudar a criar e atualizar a documentação do código, como comentários explicando funções e exemplos de uso.', true, 'Gerar e revisar documentação, como comentários JSDoc ou docstrings, é um dos fluxos de trabalho comuns descritos na documentação.', 'https://code.claude.com/docs/en/common-workflows', 'casos de uso'),
  ('ini-013', 'iniciante', 'Para o Claude Code entender o projeto, você precisa copiar e colar manualmente cada arquivo na conversa.', false, 'O Claude Code lê a base de código por conta própria, navegando pelos arquivos de que precisa para executar a tarefa.', 'https://code.claude.com/docs/en/overview', 'conceitos'),
  ('ini-014', 'iniciante', 'O usuário não tem como controlar quais ações o Claude Code pode executar sem pedir autorização; isso é decidido apenas pelo modelo.', false, 'O usuário controla isso com modos de permissão e regras de allow, ask e deny, que podem ser compartilhadas com toda a equipe.', 'https://code.claude.com/docs/en/permissions', 'segurança'),
  ('ini-015', 'iniciante', 'O Claude Code pode se conectar a ferramentas externas, como Jira, Slack ou Google Drive, por meio do Model Context Protocol (MCP).', true, 'O MCP é um padrão aberto para conectar ferramentas de IA a fontes de dados externas, permitindo que o Claude Code leia e atue nesses sistemas.', 'https://code.claude.com/docs/en/mcp', 'integrações'),
  ('int-001', 'intermediario', 'O arquivo CLAUDE.md na raiz do projeto é carregado automaticamente como contexto/instruções da sessão.', true, 'O CLAUDE.md é lido no início de toda sessão. Use-o para padrões de código, comandos de build/teste e decisões de arquitetura.', 'https://code.claude.com/docs/en/memory', 'CLAUDE.md'),
  ('int-002', 'intermediario', 'O comando /init gera um arquivo CLAUDE.md inicial documentando o projeto.', true, 'O /init analisa a base de código e cria um CLAUDE.md com comandos de build, instruções de teste e convenções encontradas.', 'https://code.claude.com/docs/en/memory', 'CLAUDE.md'),
  ('int-003', 'intermediario', 'No plan mode, o Claude Code edita arquivos livremente enquanto planeja.', false, 'No plan mode, o Claude Code lê arquivos e propõe um plano, mas não faz edições até você aprovar.', 'https://code.claude.com/docs/en/common-workflows#plan-before-editing', 'modos de permissão'),
  ('int-004', 'intermediario', 'No CLI, pressionar Shift+Tab durante a sessão alterna entre os modos de permissão, como aceitar edições e plan mode.', true, 'Shift+Tab percorre os modos de permissão disponíveis. A barra de status mostra qual modo está ativo.', 'https://code.claude.com/docs/en/permission-modes', 'modos de permissão'),
  ('int-005', 'intermediario', 'O comando /clear apaga os arquivos do projeto que o Claude Code criou durante a sessão.', false, 'O /clear inicia uma nova conversa com o contexto vazio. Ele não mexe nos arquivos do projeto.', 'https://code.claude.com/docs/en/commands', 'comandos'),
  ('int-006', 'intermediario', 'O comando /compact libera espaço no contexto resumindo a conversa até o momento, e aceita instruções sobre o que priorizar no resumo.', true, 'O /compact resume a conversa para liberar contexto sem perder o fio da sessão. Para começar do zero, use /clear.', 'https://code.claude.com/docs/en/commands', 'comandos'),
  ('int-007', 'intermediario', 'Escrever @ seguido de um caminho, como @src/app.js, inclui o conteúdo desse arquivo na conversa.', true, 'A referência com @ adiciona o arquivo ao contexto sem esperar o Claude lê-lo. Em diretórios, @ mostra a listagem de arquivos.', 'https://code.claude.com/docs/en/common-workflows#reference-files-and-directories', 'referência a arquivos'),
  ('int-008', 'intermediario', 'O comando claude --continue inicia uma conversa totalmente nova, sem acesso à sessão anterior.', false, 'O --continue retoma a conversa mais recente no diretório atual, preservando o contexto já construído.', 'https://code.claude.com/docs/en/common-workflows#resume-previous-conversations', 'sessões'),
  ('int-009', 'intermediario', 'O comando claude --resume permite escolher, em uma lista, qual conversa anterior retomar.', true, 'O --resume abre um seletor de sessões. Dentro de uma sessão em andamento, o equivalente é o comando /resume.', 'https://code.claude.com/docs/en/common-workflows#resume-previous-conversations', 'sessões'),
  ('int-010', 'intermediario', 'No modo acceptEdits, o Claude Code executa qualquer comando de shell sem pedir permissão.', false, 'O acceptEdits aprova automaticamente edições de arquivos e comandos comuns de sistema de arquivos (mkdir, mv, cp). Outros comandos de shell ainda pedem autorização.', 'https://code.claude.com/docs/en/permission-modes', 'modos de permissão'),
  ('int-011', 'intermediario', 'Começar a mensagem com ! no prompt executa o texto como comando de shell, e a saída entra na conversa.', true, 'O prefixo ! ativa o modo shell: o comando roda diretamente e a saída fica disponível como contexto para o Claude.', 'https://code.claude.com/docs/en/interactive-mode', 'shell'),
  ('int-012', 'intermediario', 'O Claude Code não consegue criar commits nem pull requests; a integração com git depende de extensões pagas de terceiros.', false, 'O Claude Code trabalha diretamente com git: prepara mudanças, escreve mensagens de commit, cria branches e abre pull requests.', 'https://code.claude.com/docs/en/common-workflows', 'git'),
  ('int-013', 'intermediario', 'O comando /model permite trocar o modelo de IA usado na sessão.', true, 'O /model troca o modelo e o salva como padrão para novas sessões. Sem argumento, ele abre um seletor.', 'https://code.claude.com/docs/en/commands', 'modelos'),
  ('int-014', 'intermediario', 'Um CLAUDE.md não pode importar outros arquivos; todo o conteúdo precisa estar em um único arquivo.', false, 'O CLAUDE.md aceita importações com a sintaxe @caminho/do/arquivo. Os arquivos importados são carregados junto com ele no início da sessão.', 'https://code.claude.com/docs/en/memory#import-additional-files', 'CLAUDE.md'),
  ('int-015', 'intermediario', 'Se já existir um CLAUDE.md, o /init o substitui por completo por um novo arquivo gerado do zero.', false, 'Quando já existe um CLAUDE.md, o /init sugere melhorias em vez de sobrescrever o arquivo.', 'https://code.claude.com/docs/en/memory', 'CLAUDE.md'),
  ('ava-001', 'avancado', 'Hooks são comandos executados pelo próprio harness do Claude Code em eventos do ciclo de vida, e não decisões do modelo.', true, 'Hooks rodam automaticamente quando um evento (como PreToolUse ou PostToolUse) e seu matcher combinam. Não é o modelo que decide se eles rodam.', 'https://code.claude.com/docs/en/hooks', 'hooks'),
  ('ava-002', 'avancado', 'Subagentes compartilham a mesma janela de contexto da conversa principal.', false, 'Cada subagente roda na sua própria janela de contexto, com prompt e ferramentas próprios, e devolve só um resumo para a conversa principal.', 'https://code.claude.com/docs/en/sub-agents', 'subagentes'),
  ('ava-003', 'avancado', 'claude -p "<prompt>" executa o Claude Code em modo não interativo, útil para scripts e CI.', true, 'A flag -p (ou --print) roda o Claude Code sem interação e devolve o resultado na saída padrão, ideal para pipelines e automações.', 'https://code.claude.com/docs/en/headless', 'headless'),
  ('ava-004', 'avancado', 'Um hook PreToolUse pode bloquear uma chamada de ferramenta, por exemplo terminando o script com código de saída 2.', true, 'O código de saída 2 é o sinal de bloqueio: em um PreToolUse, a chamada é impedida e a mensagem do stderr é repassada ao Claude.', 'https://code.claude.com/docs/en/hooks', 'hooks'),
  ('ava-005', 'avancado', 'Servidores MCP com escopo de projeto ficam em ~/.claude.json e não podem ser compartilhados com o time.', false, 'O escopo de projeto grava os servidores em .mcp.json na raiz do projeto, um arquivo feito para ir para o controle de versão e ser compartilhado com o time.', 'https://code.claude.com/docs/en/mcp', 'MCP'),
  ('ava-006', 'avancado', 'Em uma sessão, só as descrições das skills ficam no contexto; o conteúdo completo do SKILL.md é carregado quando a skill é usada.', true, 'As skills usam divulgação progressiva: a descrição indica quando usar a skill, e o corpo e os arquivos de apoio só carregam quando necessário.', 'https://code.claude.com/docs/en/skills', 'skills'),
  ('ava-007', 'avancado', 'Subagentes personalizados só podem ser definidos via código no Agent SDK, nunca por arquivos no projeto.', false, 'Subagentes são arquivos Markdown com frontmatter YAML, salvos em .claude/agents/ (projeto) ou ~/.claude/agents/ (usuário).', 'https://code.claude.com/docs/en/sub-agents', 'subagentes'),
  ('ava-008', 'avancado', 'Em settings.json, se um comando corresponde a uma regra deny e também a uma regra allow, a regra deny prevalece.', true, 'As regras são avaliadas na ordem deny, ask e allow. Uma regra allow não consegue abrir exceção dentro de uma regra deny.', 'https://code.claude.com/docs/en/permissions', 'settings'),
  ('ava-009', 'avancado', 'O arquivo .claude/settings.local.json é feito para ser versionado e compartilhado com toda a equipe.', false, 'O settings.local.json guarda configurações pessoais do projeto e fica fora do git. A configuração compartilhada fica em .claude/settings.json.', 'https://code.claude.com/docs/en/settings', 'settings'),
  ('ava-010', 'avancado', 'Um arquivo .claude/commands/deploy.md e uma skill em .claude/skills/deploy/SKILL.md criam o mesmo comando /deploy.', true, 'Comandos personalizados e skills foram unificados: os dois formatos criam /deploy. As skills acrescentam arquivos de apoio e carregamento automático.', 'https://code.claude.com/docs/en/skills', 'slash commands'),
  ('ava-011', 'avancado', 'Plugins só conseguem adicionar slash commands; eles não podem empacotar subagentes, hooks ou servidores MCP.', false, 'Um plugin é um diretório que pode reunir skills, subagentes, hooks e servidores MCP, instalados e carregados como uma unidade.', 'https://code.claude.com/docs/en/plugins', 'plugins'),
  ('ava-012', 'avancado', 'O Claude Agent SDK permite construir agentes próprios usando as mesmas ferramentas e o mesmo loop de agente que alimentam o Claude Code.', true, 'O Agent SDK expõe as ferramentas, o loop de agente e o gerenciamento de contexto do Claude Code, via CLI ou pacotes Python e TypeScript.', 'https://code.claude.com/docs/en/agent-sdk/overview', 'Agent SDK'),
  ('ava-013', 'avancado', 'O comando claude --worktree <nome> inicia uma sessão isolada em uma git worktree, permitindo trabalhar em paralelo sem que as edições colidam.', true, 'Cada worktree é um checkout separado em sua própria branch, então várias sessões podem editar o mesmo repositório ao mesmo tempo.', 'https://code.claude.com/docs/en/common-workflows#run-parallel-sessions-with-worktrees', 'worktrees'),
  ('ava-014', 'avancado', 'No modo headless, a opção --output-format json devolve apenas texto puro, sem metadados como o ID da sessão.', false, 'Com --output-format json, a saída é um JSON estruturado com o resultado, o ID da sessão e outros metadados, fácil de processar em scripts.', 'https://code.claude.com/docs/en/headless', 'headless'),
  ('ava-015', 'avancado', 'Quando o mesmo servidor MCP está definido em mais de um escopo, o Claude Code mescla os campos de todas as definições.', false, 'Vale a definição de maior precedência (local, depois projeto, depois usuário), inteira. Os campos não são mesclados entre escopos.', 'https://code.claude.com/docs/en/mcp', 'MCP')
on conflict (id) do update set
  level       = excluded.level,
  statement   = excluded.statement,
  answer      = excluded.answer,
  explanation = excluded.explanation,
  reference   = excluded.reference,
  topic       = excluded.topic,
  active      = true;


commit;

-- Conferência: deve retornar 15 perguntas por nível.
select level, count(*) as perguntas, count(*) filter (where answer) as verdadeiras
from public.quiz_questions
group by level
order by level;
