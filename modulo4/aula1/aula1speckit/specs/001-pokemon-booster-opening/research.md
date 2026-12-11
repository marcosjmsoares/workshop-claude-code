# Research: Jogo de Abertura de Boosters Pokémon

**Feature**: `001-pokemon-booster-opening` | **Date**: 2026-10-23

Nenhum `NEEDS CLARIFICATION` restou na spec. As decisões abaixo cobrem as escolhas técnicas
necessárias para cumprir a constituição (front-end puro, persistência local, RNG testável,
responsividade, assets em disco).

## 1. Linguagem e stack de UI

- **Decision** (definida pelo usuário): HTML + CSS + JavaScript vanilla (ES2022), **sem
  framework e sem bundler**. A aplicação é exatamente `web/index.html`, `web/styles.css` e
  `web/app.js`. `app.js` é um ES module organizado em seções (config, RNG, domínio, storage,
  UI); as funções puras são `export`adas para teste e o bootstrap da UI só roda quando há
  `document`. Tipagem leve via JSDoc.
- **Rationale**: o jogo tem poucas telas; zero dependências de runtime e zero etapa de build.
- **Alternatives considered**: React/Vue (rejeitado pelo usuário); dividir `app.js` em vários
  módulos (melhor isolamento, mas contraria a estrutura pedida; seções bem delimitadas bastam).

## 2. Servir localmente (sem build)

- **Decision**: servir a raiz do repositório com `python -m http.server` (já disponível, pois
  Python 3.11 é pré-requisito do script) e abrir `/web/`. `web/` referencia os assets
  por caminho relativo `../assets/...`. Deploy = publicar `web/` + `assets/` como estão.
- **Rationale**: Princípio I (só arquivos estáticos); `fetch` do catálogo JSON e ES modules não
  funcionam via `file://`, por isso um servidor estático simples é necessário.
- **Alternatives considered**: Vite (rejeitado: o usuário pediu vanilla sem ferramentas de build).

## 3. Testes

- **Decision**: test runner nativo do Node (`node --test`, sem dependências) importando
  `web/app.js` para testes unitários e estatísticos em `tests/`. Playwright (dependência só de
  desenvolvimento) para smoke tests de UI e responsividade em 320/375/768/1280 px. O script
  Python e os assets gerados são testados com `unittest` da stdlib (`python -m unittest`),
  mantendo o lado Python sem dependências além de `requests` (respostas HTTP simuladas com
  `unittest.mock`, sem rede).
- **Rationale**: domínio testável sem instalar nada; Playwright valida o Princípio IV de forma
  reprodutível.
- **Alternatives considered**: Vitest/Jest (dependências desnecessárias para módulos puros);
  verificação de responsividade só manual (não reprodutível).

## 4. Gerador de números aleatórios (Princípio III)

- **Decision**: interface `Rng = () => number` em `[0, 1)`. Produção usa
  `crypto.getRandomValues` (`createCryptoRng`); testes usam **mulberry32** com semente
  (`createSeededRng(seed)`). Nenhum outro módulo chama `Math.random()`.
- **Rationale**: mulberry32 é minúsculo, rápido e tem qualidade estatística suficiente para
  1M+ amostras; injeção do RNG torna o gerador de boosters determinístico em teste (FR-005).
- **Alternatives considered**: `Math.random()` direto (não semeável); seedrandom (dependência
  extra desnecessária).

## 5. Algoritmo de sorteio por pesos

- **Decision**: amostragem por distribuição acumulada: percorre a tabela `[{raridade, peso}]`
  somando pesos até ultrapassar `rng() * total`. Pesos são inteiros em **décimos de ponto
  percentual** (ex.: 0,5% → 5, 95% → 950; total = 1000) para evitar erro de ponto flutuante.
- **Rationale**: O(n) com n ≤ 5 raridades; inteiros tornam a validação "soma = 100%" exata
  (FR-004).
- **Alternatives considered**: método alias de Walker (O(1), complexidade desnecessária).

## 6. Teste estatístico (SC-002)

- **Decision**: com RNG semeado, gerar 1.000.000 boosters e verificar, por slot, que cada
  raridade fica a ±0,1 p.p. da probabilidade configurada; adicionalmente teste qui-quadrado
  (α = 0,001) por slot. Também verifica: 100% dos boosters têm ≥1 Rara+, nenhum DAS/Lendária
  fora do slot 5, seleção uniforme dentro da raridade (qui-quadrado).
- **Rationale**: ±0,1 p.p. é ~14 desvios-padrão para p = 0,5% com n = 1M — sem falsos
  negativos; a semente fixa garante resultado estável em CI.
- **Alternatives considered**: apenas tolerância fixa (não detecta viés sutil entre raridades
  frequentes); amostras menores (tolerância insuficiente para 0,5%).

## 7. Persistência (Princípio II)

- **Decision** (confirmada pelo usuário: `localStorage` é a **única** persistência; IndexedDB
  não será usado): `localStorage`, chave única `pkb:save`, documento JSON com
  `schemaVersion`. Toda mutação gera um novo estado imutável e grava o documento inteiro de uma
  vez (`setItem` único = atomicidade, FR-012). Falha de gravação mantém o estado em memória e
  mostra aviso "progresso pode não ser salvo".
- **Rationale**: volume pequeno (< 10 KB); um único `setItem` é atômico no navegador.
- **Alternatives considered**: IndexedDB (assíncrono e mais complexo, sem necessidade de volume);
  várias chaves (perde atomicidade entre saldo e coleção).

## 8. Datas da recompensa diária

- **Decision**: data local no formato `YYYY-MM-DD` gerada a partir de um `Clock` injetável
  (`() => Date`). Recompensa concedida somente se `hoje > ultimaRecompensa` (comparação de
  strings ISO). Avaliada ao iniciar o jogo e no evento `visibilitychange`.
- **Rationale**: atende FR-011 e os casos de borda de relógio atrasado e virada de meia-noite;
  clock injetável torna os testes determinísticos.
- **Alternatives considered**: timestamps em ms com janela de 24h (contradiz "dia de
  calendário").

## 9. Catálogo e imagens (Princípio V)

- **Decision** (definida pelo usuário): a pasta `assets/` é **gerada** por um script de download,
  `scripts/download_assets.py` (**Python 3.11 puro + `requests`**, única dependência, fixada em
  `scripts/requirements.txt`). Usa uma `requests.Session` com `timeout`, até 3 tentativas com
  backoff para falhas de rede/5xx e `User-Agent` identificando o projeto. O script contém
  a lista curada de **50 Pokémon da 1ª geração com a raridade de cada um** (20 Comum, 14
  Incomum, 10 Rara, 4 Dupla Arte Secreta, 2 Lendária) e, para cada um, consulta a PokéAPI e:
  - baixa a arte oficial para `assets/images/cards/NNN-nome.png`;
  - obtém nome, tipo primário (mapeado para os 10 tipos da spec) e HP derivado do status base
    (`max(30, round(hpBase × 1,5 / 10) × 10)`, garantindo múltiplo de 10);
  - grava `assets/data/catalog.json`.
  O script também gera `assets/images/ui/card-back.svg` (verso e fallback). É idempotente
  (pula arquivos existentes; `--force` rebaixa). Em runtime o jogo **nunca** acessa host externo.
- **Versionamento**: `assets/` gerado é commitado (Princípio V: assets vivem no repositório e o
  jogo funciona offline sem rodar o script). Rodar o script só é necessário para regenerar.
- **Rationale**: assets locais e previsíveis; uso educacional/não comercial (Premissas da spec).
- **Alternatives considered**: hotlink para PokéAPI (viola Princípio V); `assets/` no
  `.gitignore` (exigiria rede para jogar após clonar); arte própria (fora do escopo da aula);
  script em Node (rejeitado pelo usuário em favor de Python); `urllib` da stdlib (funciona, mas
  `requests` foi a escolha do usuário e simplifica retries/sessão); `aiohttp`/downloads
  concorrentes (50 itens sequenciais levam poucos segundos; concorrência é complexidade extra).
- **Nota sobre o Princípio I**: o script Python é ferramenta de *desenvolvimento* executada
  offline do jogo; não é servidor nem roda em runtime, portanto não viola o "front-end puro".

## 10. Responsividade e acessibilidade

- **Decision**: CSS mobile-first com Grid para a coleção (`repeat(auto-fill, minmax(96px, 1fr))`),
  `clamp()` para tipografia, alvos ≥ 44px, foco visível, navegação por teclado
  (Enter/Espaço avança revelação, Esc pula) e `prefers-reduced-motion` desativando animações
  especiais (mantendo o destaque por cor/borda).
- **Rationale**: cumpre Princípio IV e FR-019.

## 11. Escopo adiado

- **Tela de estatísticas do jogador** (pergunta 4 do `/speckit-clarify`, não respondida): fora
  do escopo desta versão. O modelo de dados reserva um bloco `stats` opcional para permitir
  adicioná-la sem migração destrutiva.
