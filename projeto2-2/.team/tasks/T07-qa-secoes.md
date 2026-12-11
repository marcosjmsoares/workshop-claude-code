status: pronta
dono: T5-qa
depende-de: T03,T04,T05

# Testes + auditoria por seção

Para cada .team/status/<secao>.md PRONTO: testes de metrics.ts + auditoria; achados em .team/qa/.

## Resultado (2026-11-19) — 1ª rodada
| Seção | Testes | Achados |
|---|---|---|
| Clientes | tests/clientes.test.ts (35) | .team/qa/QA-02-clientes.md — 3 médias, 6 baixas |
| Vendas | tests/vendas.test.ts (23) | .team/qa/QA-03-vendas.md — 2 altas, 3 médias, 3 baixas |
| Pricing | tests/pricing.test.ts (22) | .team/qa/QA-04-pricing.md — 3 médias, 6 baixas |

`npm test`: 5 arquivos, 104 testes passando (2 `it.fails` documentam QA-02.05 e QA-03.02; quando corrigidos, trocar por `it`).
## Revalidação (2026-11-19)
- QA-02: 9/9 verificados · QA-03: 8/8 · QA-04: 8/8 (QA-04.09 = informativo para o líder, n/a).
- Testes atualizados (canalPorCliente removido; `it.fails` → `it`; diasJanela 30; preço 0 ignorado por linha) e ampliados (pseudonimo, nivelConcentracao, periodosFestas, diasFestivos, padraoSemanal, variabilidadeDiaria, rotulo de homônimos, precosVigentes).
- `npm run typecheck`: 0 erros · `npm test`: 5 arquivos, 113 testes.
- Página real (GET): 0 nomes completos de clientes; nenhum hex/rgb/hsl em `sections/`.
