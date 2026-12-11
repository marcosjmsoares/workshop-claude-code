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
