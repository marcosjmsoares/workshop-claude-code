# Plano — Quiz "Verdadeiro ou Falso: Claude Code"

## Contexto
A pasta `aula1/` contém apenas `prd.md` (especificação), `CLAUDE.md` e `etapas.txt`. O objetivo é implementar o MVP descrito no PRD: app web estático (HTML/CSS/JS ES Modules, sem build nem dependências) para workshops, com 3 níveis, 10 perguntas sorteadas por partida, timer de 20 s, feedback imediato, resultado com revisão, tema claro/escuro e recordes em `localStorage`. O app será criado **na própria pasta `aula1/`** (decisão do usuário), mantendo o `CLAUDE.md` válido.

## Arquivos a criar (em `aula1/`)
```
index.html  css/styles.css  js/{quiz,storage,questions-loader,app}.js
data/questions.json  tests/{quiz,questions}.test.js  package.json  README.md
```

## Etapas (ordem do PRD §9, TDD)

1. **Base** — `package.json` (`"type": "module"`, script `"test": "node --test tests/"`, sem dependências); `README.md` (rodar com `python -m http.server 8000`, `npm test`, como adicionar perguntas e regras do banco).

2. **Lógica pura `js/quiz.js` + `tests/quiz.test.js`** (testes primeiro)
   - `LEVELS`, `QUESTIONS_PER_GAME = 10`, `TIME_PER_QUESTION = 20`.
   - `shuffle` Fisher–Yates sobre cópia, `random` injetável.
   - `pickQuestions(all, level, n, random)` → filtra nível, embaralha, `slice(0, n)` (todas se < n).
   - `createGame` → `{ questions, index: 0, answers: [], finished: false }`.
   - `answerCurrent(game, value)` → se `answers[index]` já existe, retorna `{ game, correct }` sem mudar (idempotente); senão grava `{ id, given: value, correct: value === q.answer }` (`null` = timeout = erro). Retorna `{ game: novoEstado, correct }`.
   - `nextQuestion` → incrementa `index` ou marca `finished` na última.
   - `getScore` (conta `correct`), `getResultMessage(score, total)` com faixas do RF05 (escalonadas por proporção quando total ≠ 10).
   - Testes cobrindo todos os itens de §6.6 (random determinístico via gerador seedado).

3. **Banco `data/questions.json` + `tests/questions.test.js`**
   - 45 perguntas (15 por nível), incluindo as 9 sementes do §5.4; 6–9 `true` por nível; IDs `ini-/int-/ava-NNN`; statements 20–220 caracteres; `reference` https para páginas da doc oficial (`https://docs.anthropic.com/en/docs/claude-code/...`).
   - Antes de escrever, consultar a doc oficial (WebFetch) para verificar os fatos de cada tema (§5.3) e as URLs de referência; nada de números voláteis.
   - Teste lê o JSON com `fs` e reutiliza `validateQuestion` do loader + verifica unicidade, contagem por nível e equilíbrio V/F.

4. **`js/storage.js`** — todas as operações em `try/catch`; `getBestScores()` → `{ iniciante, intermediario, avancado }` com `null` quando ausente; `saveBestScore` grava só se maior e retorna `true` se recorde; `getTheme/saveTheme` com chave `ccquiz.theme`.
   **`js/questions-loader.js`** — `validateQuestion(q)` (pura, retorna array de erros; usada também pelos testes); `loadQuestions(url)` faz `fetch`, valida e lança erro amigável (mensagem sobre `file://` + servidor local) em falha.

5. **`index.html` + `css/styles.css`**
   - 3 `<section>` (início, pergunta, resultado) com `hidden`; área de erro; botão de tema fixo no cabeçalho; `aria-live="polite"` em feedback e anúncio de marcos do timer.
   - Tokens em `:root` + `[data-theme="dark"]`; paleta creme/terracota/grafite; botões V/F ≥ 56 px lado a lado (empilhados < 600 px); enunciado ≥ 20 px no desktop; foco visível; `prefers-reduced-motion`; estado de alerta do timer nos últimos 5 s.
   - Script inline mínimo no `<head>` para aplicar tema antes da pintura (evita flash), seguido de `<script type="module" src="js/app.js">`.

6. **`js/app.js`** (única camada com DOM)
   - Inicializa tema (salvo → `prefers-color-scheme`), carrega perguntas, renderiza cartões de nível com recordes.
   - Partida: `pickQuestions` → `createGame`; timer com `setInterval` de 1 s para o número + barra via CSS `transition`/largura; limpar sempre ao responder/trocar de tela; aviso aria apenas em 10 s e 5 s.
   - Resposta/timeout → `answerCurrent`, desabilita botões, mostra resultado, explicação, link "Saiba mais" (`target="_blank" rel="noopener"`), botão "Próxima"/"Ver resultado" com foco.
   - Teclado: V/F (só enquanto aguardando resposta), Enter (só após feedback).
   - Resultado: acertos, %, mensagem, "Novo recorde!" via `saveBestScore`, lista de revisão; "Jogar novamente" e "Escolher outro nível".
   - Todo conteúdo do JSON via `textContent`/`createElement`.

7. **Atualizar `etapas.txt`** com a etapa 4 (implementação conforme plano).

## Verificação
- `npm test` — todos os testes de `quiz.test.js` e `questions.test.js` passando.
- `python -m http.server 8000` e abrir `http://localhost:8000` (via skill `run`/navegador) para checar os critérios de aceite do §8: 3 níveis com recordes, 10 perguntas do nível, timer e "Tempo esgotado", feedback + link, teclas V/F/Enter, tela de resultado/revisão/recorde, persistência após recarregar, tema claro/escuro, layout em 360 px.
- Abrir `index.html` via `file://` e confirmar a mensagem amigável de erro.
