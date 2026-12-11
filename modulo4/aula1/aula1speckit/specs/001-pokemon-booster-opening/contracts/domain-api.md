# Contrato: API de domínio (`web/app.js`)

`web/app.js` é um único ES module dividido em seções. As funções abaixo são **exportadas**,
puras (sem DOM nem storage, exceto a seção Storage) e testáveis em Node com `node --test`.
O bootstrap da UI só executa quando `typeof document !== 'undefined'`.
Tipos conforme [data-model.md](../data-model.md).

## Seção Config

```js
export const CONFIG   // GameConfig: slots, preços, recompensas, valores de venda
export const RARITIES // ordem e rótulos das raridades
export const TYPES    // 10 tipos elementais e rótulos
```

## Seção RNG (única fonte de aleatoriedade)

```js
/** @typedef {() => number} Rng  // retorna valor em [0, 1) */
export function createSeededRng(seed: number): Rng   // mulberry32
export function createCryptoRng(): Rng               // produção; crypto.getRandomValues
```

Regra: nenhuma outra seção chama `Math.random()` (verificado por teste que lê o arquivo).

## Seção Sorteio

```js
export function validateWeights(table): { ok, error? }      // inteiros ≥ 0, soma = 1000
export function pickWeighted(table, rng): Rarity
export function pickUniform(items, rng): T
export function validateConfig(config, catalog): { ok, errors: string[] }
export function generateBooster(config, catalog, rng): BoosterResult
```

Garantias testadas: 5 cartas; slots 1–4 ∈ {common, uncommon}; slot 5 ∈ {rare,
double-secret-art, legendary}; determinístico para a mesma semente.

## Seção Regras do jogo

```js
export function createInitialState(config, today): PlayerState
export function claimDailyReward(state, config, today): Result
export function buyBoosters(state, config, qty /* 1 | 10 */): Result
export function openBooster(state, config, catalog, rng, today): Result & { booster? }
export function sellDuplicates(state, config, catalog, cardId): Result & { earned? }
export function previewSellAll(state, config, catalog): { earned, includesSpecial }
export function sellAllDuplicates(state, config, catalog): Result & { earned? }
export function collectionProgress(state, catalog, filter?): { owned, total, byRarity }
export function localDateString(date: Date): string   // 'YYYY-MM-DD' local

/** Result = { ok: true, state } | { ok: false, state, error: ErrorCode, missing? } */
```

Regra: nenhuma função muta o `state` recebido.

## Seção Storage (único ponto de acesso ao `localStorage`)

```js
export function loadState(storage = globalThis.localStorage):
  { status: 'ok' | 'empty' | 'corrupt' | 'newer' | 'unavailable', state? }
export function saveState(state, storage = globalThis.localStorage): { ok }
export function clearState(storage = globalThis.localStorage): void
```

Chave `pkb:save`. Nunca lança exceção. Testes injetam um storage falso em memória.

## Script `scripts/download_assets.py` (Python 3.11 + requests)

```text
pip install -r scripts/requirements.txt      # requests==2.32.3
python scripts/download_assets.py [--force] [--out assets]
  → assets/data/catalog.json
  → assets/images/cards/NNN-nome.png  (50 arquivos)
  → assets/images/ui/card-back.svg
```

- Fonte: PokéAPI (`/api/v2/pokemon/{id}`) para nome, tipo e HP base; arte oficial em
  `sprites.other["official-artwork"].front_default`.
- Idempotente: pula imagens já existentes (exceto com `--force`); `catalog.json` é sempre
  reescrito de forma atômica (arquivo temporário + `os.replace`).
- Saída: código 0 se os 50 itens existem ao final; código 1 e lista de falhas no stderr caso
  contrário. Nunca grava um `catalog.json` parcial.
- Funções puras exportáveis para teste: `map_type(api_types) -> str`,
  `derive_hp(base_hp) -> int`, `slugify(name) -> str`, `build_card(entry, api_json) -> dict`.
