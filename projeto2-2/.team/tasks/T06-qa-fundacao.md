status: pronta
dono: T5-qa
depende-de: T01

# Auditoria da fundação + harness de testes

Auditar .env/.gitignore, lib/supabase.ts, lib/data.ts, advisors Supabase, migração RLS. Preparar tests/ e fixtures.

## Resultado (2026-11-19)
- Achados: `.team/qa/QA-01-fundacao.md` — 2 altas, 6 médias, 7 baixas (nenhuma crítica).
- Testes: `tests/fixtures.ts`, `tests/fixtures.test.ts`, `tests/format.test.ts` — `npm test` 21/21 passando.
- Seções devem testar `metrics.ts` com `makeDataset()`/`ESPERADO` de `tests/fixtures.ts` (ver QA-01.15).
