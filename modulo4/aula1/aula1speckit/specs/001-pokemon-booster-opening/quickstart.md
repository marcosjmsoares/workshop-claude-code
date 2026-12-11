# Quickstart: validação da feature

## Pré-requisitos

- Python 3.11+ com `pip` (script de download e servidor estático local).
- Node.js 20+ (apenas para rodar os testes JS com `node --test` e o Playwright).
- Navegador atual (Chrome, Firefox, Safari ou Edge).

## Setup

```bash
pip install -r scripts/requirements.txt
python scripts/download_assets.py    # gera assets/ (só necessário se ainda não existir)
python -m http.server 8080
# abrir http://localhost:8080/web/
```

## Validações automatizadas

| Comando | O que prova | Esperado |
|---------|-------------|----------|
| `node --test tests/unit` | Regras, storage (storage falso), validação de config/catálogo, ausência de `Math.random` fora da seção RNG | todos passam |
| `node --test tests/stats` | SC-002: 1.000.000 boosters semeados, ±0,1 p.p. por slot, qui-quadrado, ≥1 Rara+ em 100% | todos passam |
| `python -m unittest discover tests/scripts` | Script: `map_type`, `derive_hp`, `slugify`, retries e falhas com HTTP simulado (sem rede) | todos passam |
| `python -m unittest discover tests/assets` | Catálogo gerado: 50 cartas, ids únicos, distribuição 20/14/10/4/2, imagens existem, nomes kebab-case | todos passam |
| `npx playwright test` | Fluxos das 3 histórias + 320/375/768/1280 px sem scroll horizontal | todos passam |

## Roteiro manual (referência: [ui-screens.md](contracts/ui-screens.md))

1. **Primeiro acesso** (storage limpo): saldo 500, 1 booster, sem toast de recompensa.
2. **Abrir booster** (História 1): 5 cartas reveladas; carta 5 é Rara ou superior; **Pular**
   leva ao resumo; recarregar → booster consumido, cartas na coleção.
3. **Comprar** (História 2): comprar 1 → saldo 400, boosters 1; tentar comprar 10 com 400 →
   bloqueado com "faltam 600 moedas".
4. **Recompensa diária**: em DevTools, editar `pkb:save.lastDailyReward` para ontem e
   recarregar → +300 e toast; recarregar de novo → nada.
5. **Coleção** (História 3): filtrar por Rara + Fogo; ordenar por HP; progresso N/50.
6. **Venda**: carta Rara ×3 → vender duplicatas → +60, fica ×1.
7. **Storage bloqueado**: jogo funciona com aviso "progresso pode não ser salvo".
8. **Sem assets**: renomear `assets/data/catalog.json` → tela de erro orientando rodar o script.
9. **Responsividade**: DevTools em 320px → todas as telas sem rolagem horizontal.
