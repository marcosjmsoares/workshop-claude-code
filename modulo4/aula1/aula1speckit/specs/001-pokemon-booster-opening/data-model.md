# Data Model: Jogo de Abertura de Boosters Pokémon

**Feature**: `001-pokemon-booster-opening` | **Date**: 2026-10-23

Dois grupos de dados: **configuração estática** (somente leitura: catálogo gerado em
`assets/data/catalog.json` pelo script de download; regras do jogo na constante `CONFIG` de
`web/app.js`) e **estado do jogador** (persistido em `localStorage`).

## Configuração estática

### Rarity (enum)

| Id | Nome exibido | Valor de venda (moedas) | Estilo |
|----|--------------|-------------------------|--------|
| `common` | Comum | 5 | borda cinza |
| `uncommon` | Incomum | 10 | borda verde |
| `rare` | Rara | 30 | borda azul + brilho leve |
| `double-secret-art` | Dupla Arte Secreta | 150 | borda dourada + revelação especial |
| `legendary` | Lendária | 500 | arco-íris + revelação exclusiva |

Ordem de raridade (para ordenação): common < uncommon < rare < double-secret-art < legendary.

### ElementType (enum)

`grass`, `fire`, `water`, `lightning`, `psychic`, `fighting`, `darkness`, `metal`, `dragon`,
`colorless` (exibidos como Planta, Fogo, Água, Elétrico, Psíquico, Lutador, Sombrio, Metal,
Dragão, Incolor).

### Card — `assets/data/catalog.json`

| Campo | Tipo | Regras |
|-------|------|--------|
| `id` | string | `NNN` com 3 dígitos; único no catálogo |
| `name` | string | não vazio |
| `rarity` | Rarity | obrigatório |
| `type` | ElementType | obrigatório |
| `hp` | inteiro | > 0, múltiplo de 10 |
| `image` | string | caminho relativo sob `assets/images/cards/`, kebab-case |

Validação do catálogo (na carga): ids únicos; cada raridade sorteável tem ≥ 1 carta;
imagem referenciada existe (verificado em teste). Catálogo ausente (script não executado) →
tela de erro orientando a rodar `python scripts/download_assets.py`.

### GameConfig — constante `CONFIG` em `web/app.js` (dado declarativo, sem lógica)

| Campo | Valor padrão | Regras |
|-------|--------------|--------|
| `boosterSize` | 5 | = número de slots |
| `slots` | ver abaixo | lista ordenada de tabelas de peso |
| `boosterPrice` | 100 | inteiro > 0 |
| `bulkBuyQuantity` | 10 | inteiro > 1 |
| `initialCoins` | 500 | inteiro ≥ 0 |
| `initialBoosters` | 1 | inteiro ≥ 0 |
| `dailyReward` | 300 | inteiro ≥ 0 |
| `sellValues` | ver Rarity | inteiro ≥ 0 por raridade |

Tabelas de slot (pesos em décimos de p.p., soma = 1000):

| Slots | common | uncommon | rare | double-secret-art | legendary |
|-------|--------|----------|------|-------------------|-----------|
| 1–4 | 700 | 300 | 0 | 0 | 0 |
| 5 (destaque) | 0 | 0 | 950 | 45 | 5 |

Validação: pesos inteiros ≥ 0; soma de cada slot = 1000; `slots.length = boosterSize`;
toda raridade com peso > 0 tem cartas no catálogo. Falha → tela de erro (FR-004).

## Estado do jogador — `localStorage["pkb:save"]`

### PlayerState

| Campo | Tipo | Regras |
|-------|------|--------|
| `schemaVersion` | inteiro | atual = 1 |
| `coins` | inteiro | ≥ 0 |
| `boosters` | inteiro | ≥ 0 (boosters fechados no inventário) |
| `collection` | `{ [cardId]: CollectionEntry }` | só contém cartas obtidas |
| `lastDailyReward` | string `YYYY-MM-DD` | data local da última recompensa |
| `stats` | objeto opcional | reservado (tela de estatísticas adiada) |

### CollectionEntry

| Campo | Tipo | Regras |
|-------|------|--------|
| `count` | inteiro | ≥ 1 |
| `firstObtained` | string `YYYY-MM-DD` | definido na primeira obtenção, imutável |

### BoosterResult (transiente, não persistido)

Lista ordenada de 5 `{ slot: 1..5, cardId }`; o slot 5 é a carta de destaque.

## Transições de estado

Todas as operações são funções puras `(state, ...) → { ok, state, error? }`; o estado novo só é
adotado e salvo se `ok`.

| Operação | Pré-condição | Efeito |
|----------|--------------|--------|
| `createInitialState(today)` | sem save válido | coins = 500, boosters = 1, collection = {}, lastDailyReward = today |
| `claimDailyReward(state, today)` | `today > lastDailyReward` | coins += 300; lastDailyReward = today |
| `buyBoosters(state, qty)` | qty ∈ {1, 10}; coins ≥ qty × 100 | coins −= qty × 100; boosters += qty |
| `openBooster(state, rng, today)` | boosters ≥ 1 | boosters −= 1; para cada carta: count += 1 (cria entrada com firstObtained = today); retorna BoosterResult |
| `sellDuplicates(state, cardId)` | count ≥ 2 | coins += (count − 1) × sellValue; count = 1 |
| `sellAllDuplicates(state)` | ≥ 1 carta com count ≥ 2 | aplica `sellDuplicates` a todas |
| `resetProgress(today)` | confirmação na UI | volta a `createInitialState(today)` |

Erros possíveis: `INSUFFICIENT_COINS` (com `missing`), `NO_BOOSTERS`, `NO_DUPLICATES`,
`REWARD_ALREADY_CLAIMED`.

## Carga e migração

1. Ler `pkb:save` (try/catch). Ausente → estado inicial. JSON inválido ou campos fora das
   regras → aviso ao jogador antes de qualquer reset (caso de borda da spec).
2. `schemaVersion < atual` → aplicar migrações em sequência (`migrations[v]`).
3. `schemaVersion > atual` → não sobrescrever; avisar que o save é de versão mais nova.
4. Após carregar, executar `claimDailyReward` se aplicável.
