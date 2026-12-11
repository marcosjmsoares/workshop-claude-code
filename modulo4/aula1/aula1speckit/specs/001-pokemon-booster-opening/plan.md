# Implementation Plan: Jogo de Abertura de Boosters Pokémon

**Branch**: `001-pokemon-booster-opening` | **Date**: 2026-10-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-pokemon-booster-opening/spec.md`

## Summary

Jogo web single-player de abrir boosters de cartas Pokémon: cada booster tem 4 cartas de slot
(Comum 70% / Incomum 30%) e 1 carta de destaque (Rara 95% / Dupla Arte Secreta 4,5% /
Lendária 0,5%), loja com moedas fictícias, recompensa diária, venda de duplicatas e coleção com
filtros por raridade e tipo. A aplicação é estática (HTML/CSS/JS vanilla em `web/`), com todo o
estado em `localStorage`. Os assets (catálogo de 50 cartas + imagens) são gerados uma única vez
por um script Python 3.11 + `requests` que consulta a PokéAPI e grava em `assets/`; em runtime o
jogo nunca acessa a rede. Detalhes em [research.md](research.md).

## Technical Context

**Language/Version**: JavaScript ES2022 (ES modules) no navegador; Python 3.11 para o script de
download de assets.

**Primary Dependencies**: nenhuma em runtime (HTML/CSS/JS vanilla, sem framework, sem bundler);
`requests` (fixado em `scripts/requirements.txt`) apenas no script de download.

**Storage**: `localStorage` como única persistência (chave `pkb:save`, documento JSON versionado).

**Testing**: `node --test` (domínio JS + teste estatístico de 1M boosters); `python -m unittest`
(script e assets gerados, HTTP simulado); Playwright (fluxos e responsividade).

**Target Platform**: versões atuais de Chrome, Firefox, Safari e Edge; servido como arquivos
estáticos (`python -m http.server` em desenvolvimento).

**Project Type**: aplicação web estática (single-page, client-side only) + script utilitário de
build de assets.

**Performance Goals**: resposta da revelação < 1 s percebido (SC-006); animações a 60 fps;
geração de booster < 1 ms.

**Constraints**: sem backend e sem chamadas de rede em runtime; funciona offline após carregar;
320 px a desktop sem rolagem horizontal; alvos ≥ 44×44 px; save < 10 KB.

**Scale/Scope**: 1 jogador por navegador; catálogo de 50 cartas; 5 telas (Início, Abertura,
Loja, Coleção, Configurações) + diálogo de carta ampliada.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio | Verificação | Status |
|-----------|-------------|--------|
| I. Front-end Puro | Toda a lógica roda em `web/app.js`; sem servidor/API própria; servido como estático. O script Python é ferramenta de desenvolvimento offline (gera arquivos), não roda em runtime. Sem CDNs. | ✅ |
| II. Persistência Local | `localStorage` único; acesso isolado na seção Storage de `app.js`; chave `pkb:save` com `schemaVersion` e migrações; leituras com try/catch e fallback. | ✅ |
| III. Distribuição Testável | RNG injetável (`Rng`), mulberry32 semeado em testes, `crypto.getRandomValues` em produção; pesos como dados validados (soma = 1000); teste estatístico 1M boosters; teste proíbe `Math.random()` fora da seção RNG. | ✅ |
| IV. Responsividade | CSS mobile-first, Grid/Flex, `clamp()`; Playwright em 320/375/768/1280 px; alvos ≥ 44 px; teclado e toque. | ✅ |
| V. Assets em Disco | `assets/images/cards/`, `assets/images/ui/`, `assets/data/`; nomes kebab-case; caminhos relativos `../assets/...`; assets gerados são commitados; sem hotlink. | ✅ |
| Restrições Técnicas | HTML/CSS/JS no navegador; sem coleta de dados externa. | ✅ |

**Observação**: a constituição pede "separação em módulo" para storage e RNG; o usuário fixou um
único `web/app.js`. O isolamento é feito por **seções delimitadas e exportações** dentro do
arquivo, e as regras de revisão (sem `Math.random`/`localStorage` fora da seção) são verificadas
por teste automatizado. Não há violação a justificar.

**Re-check pós-design (Phase 1)**: data-model, contratos e quickstart mantêm todos os gates. ✅

## Project Structure

### Documentation (this feature)

```text
specs/001-pokemon-booster-opening/
├── plan.md              # Este arquivo
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── domain-api.md    # API de app.js + CLI do script Python
│   └── ui-screens.md    # Telas, interações, avisos, breakpoints
└── tasks.md             # Phase 2 (/speckit-tasks — não criado aqui)
```

### Source Code (repository root)

```text
scripts/
├── download_assets.py   # Python 3.11 + requests: PokéAPI → assets/
└── requirements.txt     # requests (versão fixa)

assets/                  # GERADA pelo script (commitada)
├── data/
│   └── catalog.json     # 50 cartas: id, name, rarity, type, hp, image
└── images/
    ├── cards/           # NNN-nome.png (arte oficial)
    └── ui/
        └── card-back.svg

web/
├── index.html           # shell da SPA, abas e diálogos
├── styles.css           # mobile-first, estilos por raridade, animações
└── app.js               # ES module: Config, RNG, Sorteio, Regras, Storage, UI

tests/
├── unit/                # node --test: regras, storage falso, validação, Math.random proibido
├── stats/               # node --test: 1M boosters semeados (SC-002)
├── scripts/             # unittest: funções do script com HTTP simulado
├── assets/              # unittest: integridade de catalog.json e imagens
└── e2e/                 # Playwright: histórias 1–3 e breakpoints
```

**Structure Decision**: estrutura definida pelo usuário — `scripts/` (gerador Python),
`assets/` (saída gerada) e `web/` com exatamente três arquivos. `web/app.js` concentra o código
em seções com funções puras exportadas (contrato em
[contracts/domain-api.md](contracts/domain-api.md)); `tests/` fica fora do artefato publicado.
Deploy = publicar `web/` + `assets/`.

## Complexity Tracking

Nenhuma violação da constituição a justificar.
