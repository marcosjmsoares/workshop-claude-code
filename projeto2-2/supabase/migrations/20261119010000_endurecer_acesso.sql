-- Endurecimento de acesso (QA-01.02, QA-01.03, QA-01.04). Autorizado pelo usuário em 2026-11-19.

-- 1) Iniciais calculadas no banco (mesma regra de sections/clientes/metrics.ts > pseudonimo),
--    para que o app não precise ler nome_cliente.
create or replace function public.iniciais_nome(nome text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  with p as (
    select array_agg(x.w order by t.ord) as a
    from unnest(regexp_split_to_array(btrim(coalesce(nome, '')), '\s+')) with ordinality as t(w0, ord)
    cross join lateral (select regexp_replace(t.w0, '[.,;]', '', 'g') as w) as x
    where x.w <> ''
      and lower(x.w) not in ('da', 'de', 'do', 'das', 'dos', 'e', 'sr', 'sra', 'srta', 'dr', 'dra')
  )
  select case
    when a is null then ''
    when cardinality(a) = 1 then upper(left(a[1], 1)) || '.'
    else upper(left(a[1], 1)) || '. ' || upper(left(a[cardinality(a)], 1)) || '.'
  end
  from p
$$;

alter table public.clientes
  add column iniciais text generated always as (public.iniciais_nome(nome_cliente)) stored;

-- 2) anon/authenticated: sem nenhuma escrita (TRUNCATE ignora RLS, por isso o revoke é essencial).
revoke insert, update, delete, truncate, references, trigger
  on public.clientes, public.produtos, public.vendas, public.preco_competidores
  from anon, authenticated;

-- authenticated não é usado pelo dashboard: sem leitura.
revoke select on public.clientes, public.produtos, public.vendas, public.preco_competidores from authenticated;

-- anon: leitura de clientes só nas colunas sem dado pessoal (sem nome_cliente).
revoke select on public.clientes from anon;
grant select (id_cliente, iniciais, estado, pais, data_cadastro) on public.clientes to anon;

-- Policies de leitura passam a valer só para anon.
alter policy "dashboard_leitura_clientes" on public.clientes to anon;
alter policy "dashboard_leitura_produtos" on public.produtos to anon;
alter policy "dashboard_leitura_vendas" on public.vendas to anon;
alter policy "dashboard_leitura_preco_competidores" on public.preco_competidores to anon;

-- 3) Role dedicada para os scripts de carga (sem login: o usuário define a senha e habilita).
--    Habilitar:  alter role carga_dados with login password '<senha forte>';
--    Pooler:     usuário "carga_dados.<project_ref>".
--    Obs.: TRUNCATE ... RESTART IDENTITY exige ser dono da sequence; com esta role,
--    remova "restart identity" do carga_dados.py (os ids de preco_competidores só continuam crescendo).
create role carga_dados nologin;
grant usage on schema public to carga_dados;
grant select, insert, delete, truncate
  on public.clientes, public.produtos, public.vendas, public.preco_competidores
  to carga_dados;

create policy "carga_clientes" on public.clientes for all to carga_dados using (true) with check (true);
create policy "carga_produtos" on public.produtos for all to carga_dados using (true) with check (true);
create policy "carga_vendas" on public.vendas for all to carga_dados using (true) with check (true);
create policy "carga_preco_competidores" on public.preco_competidores for all to carga_dados using (true) with check (true);

-- 4) QA-01.16 (aplicado como migração separada "endurecer_privilegios_padrao"):
alter default privileges for role postgres in schema public
  revoke insert, update, delete, truncate, references, trigger on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke usage, update on sequences from anon, authenticated;
revoke all on sequence public.preco_competidores_id_seq from anon, authenticated;
grant usage on sequence public.preco_competidores_id_seq to carga_dados;
revoke execute on function public.iniciais_nome(text) from public, anon, authenticated;
grant execute on function public.iniciais_nome(text) to carga_dados;
