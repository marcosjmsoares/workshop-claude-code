-- =====================================================================
-- Quiz Verdadeiro ou Falso: Claude Code — REMOVE tudo o que 01_schema.sql cria.
-- ATENÇÃO: apaga perguntas, partidas e respostas. Não tem como desfazer.
-- =====================================================================

drop view if exists public.quiz_question_stats;
drop view if exists public.quiz_leaderboard;
drop function if exists public.submit_quiz_result(text, text, jsonb);
drop table if exists public.quiz_result_answers;
drop table if exists public.quiz_results;
drop table if exists public.quiz_questions;
drop function if exists public.quiz_set_updated_at();
