-- Policies de LEITURA (SELECT) para o dashboard. Nenhuma policy de escrita.
-- RLS ja esta habilitado nas 4 tabelas, mas sem policies => a chave publica le 0 linhas.
create policy "dashboard_leitura_clientes" on public.clientes for select to anon, authenticated using (true);
create policy "dashboard_leitura_produtos" on public.produtos for select to anon, authenticated using (true);
create policy "dashboard_leitura_vendas" on public.vendas for select to anon, authenticated using (true);
create policy "dashboard_leitura_preco_competidores" on public.preco_competidores for select to anon, authenticated using (true);
