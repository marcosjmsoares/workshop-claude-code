# PRD — Quiz Web "Verdadeiro ou Falso: Claude Code"

> Documento de requisitos para ser consumido pelo Claude Code na construção do projeto.
> Versão 1.0 — 2026-10-15 — Autor: Marcos (com apoio do Claude Code)

---

## 1. Visão geral

Aplicação web estática de quiz **Verdadeiro ou Falso** sobre o **Claude Code**, usada em **treinamentos e workshops** para fixar conceitos e medir o aprendizado dos participantes. As perguntas cobrem desde o nível **iniciante (visão de negócio)** até o **avançado (recursos técnicos e de automação)**.

### 1.1 Problema
Em workshops, é difícil verificar rapidamente se os participantes absorveram os conceitos de Claude Code. Falta uma ferramenta leve, sem instalação, que funcione em qualquer navegador e dê feedback educativo na hora.

### 1.2 Objetivos de negócio
| # | Objetivo | Métrica de sucesso |
|---|----------|--------------------|
| O1 | Reforçar o aprendizado durante o workshop | Participante vê explicação + link da documentação após cada resposta |
| O2 | Permitir que cada pessoa se autoavalie no seu nível | 3 níveis selecionáveis; resultado final com % de acertos |
| O3 | Zero atrito de uso | Abre no navegador sem login, sem build, sem backend |
| O4 | Fácil manutenção do conteúdo | Instrutor adiciona/edita perguntas apenas editando um JSON |

### 1.3 Público-alvo / Personas
- **Participante iniciante (negócio)**: gestor, PO, analista. Quer entender *o que* é o Claude Code e *para que* serve.
- **Participante intermediário**: desenvolvedor que já usou o Claude Code no dia a dia (comandos, CLAUDE.md, modos de permissão).
- **Participante avançado**: desenvolvedor/tech lead que automatiza fluxos (hooks, MCP, subagentes, skills, modo headless, settings).
- **Instrutor**: projeta o quiz no telão ou compartilha o link; mantém o banco de perguntas.

### 1.4 Fora de escopo (MVP)
- Login, contas de usuário ou backend.
- Ranking/placar multijogador ou compartilhamento em redes sociais.
- Bônus de pontuação por tempo.
- Internacionalização (somente PT-BR).
- Painel administrativo para CRUD de perguntas.

---

## 2. Decisões do brainstorm (resumo)

| Tema | Decisão |
|------|---------|
| Objetivo | Treinamento / workshop |
| Níveis | Usuário escolhe: **Iniciante**, **Intermediário**, **Avançado** |
| Feedback | **Imediato** após cada resposta (certo/errado + explicação + link da doc) |
| Engajamento | **Timer de 20 s** por pergunta (igual para todos os níveis) |
| Pontuação | **Somente acertos** (1 ponto por acerto). Tempo esgotado = erro |
| Stack | **HTML + CSS + JavaScript puro** (ES Modules), sem build e sem dependências de runtime |
| Conteúdo | Arquivo **`data/questions.json`** |
| Volume | **15 perguntas por nível** (45 no total); **10 sorteadas por partida** |
| Visual | **PT-BR**, tema **claro/escuro**, paleta inspirada na Anthropic (terracota/creme), responsivo |
| Persistência | **localStorage**: melhor pontuação por nível + tema escolhido |
| Qualidade | Testes unitários com **`node:test`** (sem dependências) para a lógica e validação do JSON |

---

## 3. Requisitos funcionais

### RF01 — Tela inicial
- Exibe título do quiz, breve descrição e as regras (10 perguntas, 20 s cada, V ou F).
- Mostra 3 cartões de nível (Iniciante, Intermediário, Avançado) com descrição curta e o **recorde** salvo de cada nível (ex.: "Recorde: 8/10" ou "Sem recorde").
- Botão de alternância de tema (claro/escuro) visível em todas as telas.

### RF02 — Início da partida
- Ao escolher um nível, o sistema sorteia **10 perguntas distintas** daquele nível (embaralhamento Fisher–Yates).
- Se o nível tiver menos de 10 perguntas, usa todas as disponíveis.

### RF03 — Tela de pergunta
- Exibe: indicador de progresso ("Pergunta 3 de 10"), barra de progresso, nível atual, pontuação atual, o enunciado (afirmação) e dois botões grandes: **Verdadeiro** e **Falso**.
- Timer regressivo de **20 s** visível (número + barra que diminui). Nos últimos 5 s o timer muda para cor de alerta.
- Atalhos de teclado: **V** = Verdadeiro, **F** = Falso, **Enter** = próxima pergunta (após o feedback).

### RF04 — Resposta e feedback imediato
- Ao responder, o timer para, os botões são desabilitados e é exibido:
  - Resultado: ✅ "Correto!" ou ❌ "Incorreto" (indicando a resposta certa).
  - **Explicação** curta (1–3 frases).
  - **Link "Saiba mais"** para a documentação oficial (abre em nova aba).
  - Botão **"Próxima"** (ou "Ver resultado" na última pergunta).
- Se o timer chegar a 0: conta como **erro**, com mensagem "⏰ Tempo esgotado!" e o mesmo feedback.
- O avanço para a próxima pergunta é **manual** (o participante precisa ter tempo de ler a explicação).

### RF05 — Tela de resultado
- Exibe: acertos (ex.: 7/10), percentual, mensagem de desempenho por faixa:
  - 0–4: "Continue estudando — revise a documentação!"
  - 5–7: "Bom trabalho — você está no caminho!"
  - 8–9: "Excelente domínio do Claude Code!"
  - 10: "Perfeito! Você é um expert em Claude Code!"
- Indica se foi **novo recorde** do nível.
- Lista de **revisão**: cada pergunta com a resposta dada, a correta e a explicação.
- Botões: **"Jogar novamente"** (mesmo nível, novo sorteio) e **"Escolher outro nível"**.

### RF06 — Persistência local
- `localStorage` guarda:
  - `ccquiz.bestScores` → `{ "iniciante": 8, "intermediario": 6, "avancado": 0 }`
  - `ccquiz.theme` → `"light"` | `"dark"`
- Todo acesso ao `localStorage` deve estar em `try/catch`; se indisponível, o app funciona normalmente sem persistência.
- Tema inicial: valor salvo; senão, `prefers-color-scheme` do sistema.

### RF07 — Tratamento de erros
- Se `questions.json` não carregar (ex.: aberto via `file://`), exibir mensagem amigável explicando como rodar com servidor local (ver §6.4).

---

## 4. Requisitos não funcionais

| Código | Requisito |
|--------|-----------|
| RNF01 | Sem dependências de runtime e sem etapa de build. Apenas arquivos estáticos. |
| RNF02 | Funciona nas últimas versões de Chrome, Edge, Firefox e Safari. |
| RNF03 | Responsivo: usável de 360 px (celular) até telas de projetor (1920 px). Fonte do enunciado ≥ 20 px no desktop para leitura em telão. |
| RNF04 | Acessibilidade: botões com foco visível, navegação por teclado, `aria-live="polite"` no feedback e no timer (anunciar apenas marcos, não cada segundo), contraste mínimo WCAG AA nos dois temas. |
| RNF05 | Carregamento inicial < 1 s em rede local (página total < 200 KB). |
| RNF06 | Código separado em lógica pura (testável, sem DOM) e camada de UI. |
| RNF07 | Todo texto de interface em português do Brasil. |

---

## 5. Conteúdo — banco de perguntas

### 5.1 Esquema do `data/questions.json`

```json
{
  "version": 1,
  "questions": [
    {
      "id": "ini-001",
      "level": "iniciante",
      "statement": "O Claude Code é uma ferramenta de programação agêntica que pode ler arquivos, editar código e executar comandos no seu projeto.",
      "answer": true,
      "explanation": "O Claude Code atua como um agente: entende a base de código, edita arquivos e roda comandos, sempre respeitando as permissões configuradas.",
      "reference": "https://docs.anthropic.com/en/docs/claude-code/overview",
      "topic": "conceitos"
    }
  ]
}
```

| Campo | Tipo | Regras |
|-------|------|--------|
| `id` | string | Único. Prefixo `ini-`, `int-`, `ava-` + 3 dígitos |
| `level` | string | `"iniciante"` \| `"intermediario"` \| `"avancado"` |
| `statement` | string | Afirmação em PT-BR, 20–220 caracteres, sem ambiguidade |
| `answer` | boolean | `true` = Verdadeiro, `false` = Falso |
| `explanation` | string | 1–3 frases, explica *por que* (especialmente nas falsas, dizer o correto) |
| `reference` | string | URL `https://` da documentação oficial do Claude Code |
| `topic` | string | Tema (ver 5.2) |

### 5.2 Regras de autoria
- **15 perguntas por nível** (45 no total).
- Equilíbrio de respostas: entre **6 e 9 verdadeiras** por nível (evitar viés).
- Evitar pegadinhas de palavra única ("sempre", "nunca") como único fator de falsidade.
- Todo fato deve ser verificado na documentação oficial do Claude Code (`https://docs.anthropic.com/en/docs/claude-code/`) antes de entrar no banco. Não usar números voláteis (preços, limites, versões).

### 5.3 Temas por nível

**Iniciante (visão de negócio)** — o que é, para quem, onde roda, benefícios, segurança e privacidade em alto nível, diferença entre chat e agente, superfícies disponíveis (terminal/CLI, app desktop, web, extensões de IDE como VS Code e JetBrains), papel humano na revisão, casos de uso (entender código legado, corrigir bugs, escrever testes, documentação).

**Intermediário (uso diário)** — `CLAUDE.md` e memória do projeto, `/init`, `/clear`, `/compact`, `/help`, modos de permissão (padrão, aceitar edições, **plan mode**), alternância de modos com Shift+Tab, referenciar arquivos com `@`, executar comandos de shell, retomar conversas (`--continue`/`--resume`), integração com git (commits, PRs), escolha de modelo.

**Avançado (automação e extensão)** — hooks (eventos como `PreToolUse`/`PostToolUse`, executados pelo harness e não pelo modelo), servidores **MCP** (e `.mcp.json`), **subagentes** (contexto próprio e isolado), **skills** (`SKILL.md`, carregadas sob demanda), slash commands personalizados, **plugins**, `settings.json` (escopos usuário/projeto/local, regras `allow`/`deny`), modo **headless** (`claude -p`) e uso em CI, Claude Agent SDK, worktrees para trabalho paralelo.

### 5.4 Exemplos de perguntas (sementes)

| Nível | Afirmação | Resposta |
|-------|-----------|----------|
| Iniciante | O Claude Code só funciona dentro do VS Code. | **F** — roda no terminal, no app desktop, na web e em extensões de IDE. |
| Iniciante | O Claude Code pede permissão antes de ações potencialmente arriscadas, como editar arquivos ou executar comandos, de acordo com o modo de permissão configurado. | **V** |
| Iniciante | Para usar o Claude Code é obrigatório publicar o código em um repositório público. | **F** — ele trabalha sobre o diretório local do projeto. |
| Intermediário | O arquivo `CLAUDE.md` na raiz do projeto é carregado automaticamente como contexto/instruções da sessão. | **V** |
| Intermediário | O comando `/init` gera um arquivo `CLAUDE.md` inicial documentando o projeto. | **V** |
| Intermediário | No *plan mode*, o Claude Code edita arquivos livremente enquanto planeja. | **F** — no plan mode ele analisa e propõe um plano sem alterar arquivos. |
| Avançado | Hooks são comandos executados pelo próprio harness do Claude Code em eventos do ciclo de vida, e não decisões do modelo. | **V** |
| Avançado | Subagentes compartilham a mesma janela de contexto da conversa principal. | **F** — cada subagente tem seu próprio contexto e devolve um resultado. |
| Avançado | `claude -p "<prompt>"` executa o Claude Code em modo não interativo, útil para scripts e CI. | **V** |

> O Claude Code deve **gerar as 45 perguntas** seguindo o esquema, as regras de autoria e os temas acima, usando as sementes como parte do banco.

---

## 6. Especificação técnica

### 6.1 Stack
- **HTML5**, **CSS3** (custom properties para temas), **JavaScript ES2020+** com **ES Modules** nativos.
- Nenhuma biblioteca externa em runtime. Fonte: system font stack (sem Google Fonts, para funcionar offline).
- Testes: **Node.js ≥ 18** com o runner nativo `node:test` + `node:assert` (sem `npm install`).

### 6.2 Estrutura de diretórios

```
quiz-claude-code/
├── index.html              # Estrutura das telas (início, pergunta, resultado)
├── css/
│   └── styles.css          # Tokens de tema, layout responsivo, componentes
├── js/
│   ├── app.js              # Camada de UI: DOM, eventos, timer visual, teclado
│   ├── quiz.js             # Lógica pura (sem DOM): sorteio, estado, pontuação
│   ├── storage.js          # Wrapper seguro do localStorage (try/catch)
│   └── questions-loader.js # fetch + validação do questions.json
├── data/
│   └── questions.json      # Banco de perguntas (45)
├── tests/
│   ├── quiz.test.js        # Testes da lógica do quiz
│   └── questions.test.js   # Validação do banco de perguntas
├── package.json            # Apenas scripts: "test": "node --test tests/"
└── README.md               # Como rodar, testar e adicionar perguntas
```

### 6.3 Módulos e contratos

**`js/quiz.js`** (puro, sem acesso a DOM/`window`; recebe `random` injetável para testes):
```js
export const LEVELS = ['iniciante', 'intermediario', 'avancado'];
export const QUESTIONS_PER_GAME = 10;
export const TIME_PER_QUESTION = 20; // segundos

export function shuffle(array, random = Math.random) {}          // Fisher–Yates, não muta a entrada
export function pickQuestions(all, level, n = QUESTIONS_PER_GAME, random) {}
export function createGame(questions) {}                         // { questions, index: 0, answers: [], finished: false }
export function answerCurrent(game, value /* true|false|null (timeout) */) {} // retorna novo estado + { correct }
export function nextQuestion(game) {}                            // avança ou marca finished
export function getScore(game) {}                                // nº de acertos
export function getResultMessage(score, total) {}                // mensagem por faixa (RF05)
```
- Estado **imutável** (funções retornam novo objeto) para facilitar testes.
- `answerCurrent` com `null` representa tempo esgotado e conta como erro.
- Responder duas vezes a mesma pergunta deve ser ignorado (idempotente).

**`js/storage.js`**:
```js
export function getBestScores() {}               // { iniciante: n|null, ... }
export function saveBestScore(level, score) {}   // salva só se maior; retorna true se for recorde
export function getTheme() {}
export function saveTheme(theme) {}
```

**`js/questions-loader.js`**:
```js
export async function loadQuestions(url = 'data/questions.json') {} // lança erro amigável se falhar
export function validateQuestion(q) {}                                // retorna lista de erros
```

**`js/app.js`**: controla as 3 telas (seções do `index.html` com `hidden`), o timer (`setInterval` de 1 s ou `requestAnimationFrame` para a barra; sempre limpar ao responder/trocar de tela), atalhos de teclado e renderização do feedback/revisão. Usar `textContent` (nunca `innerHTML` com conteúdo do JSON).

### 6.4 Execução
`fetch` de JSON não funciona via `file://`. Rodar com servidor estático local:
```bash
python -m http.server 8000
```
e abrir `http://localhost:8000`. Deve funcionar sem alterações em qualquer hosting estático (GitHub Pages, Netlify, Vercel).

### 6.5 Tema e design
- Tokens em `:root` (ex.: `--bg`, `--surface`, `--text`, `--muted`, `--primary`, `--success`, `--danger`, `--warning`).
- Paleta clara: fundo creme (`#F5F1E8` aprox.), primária terracota (`#CC785C` aprox.), texto quase preto.
- Paleta escura: fundo grafite (`#1F1E1C` aprox.), mesma primária ajustada para contraste.
- Tema aplicado via `data-theme="light|dark"` no `<html>`; padrão segue `prefers-color-scheme`.
- Botões V/F grandes (altura ≥ 56 px), lado a lado no desktop e empilhados no mobile.
- Transições suaves (≤ 200 ms); respeitar `prefers-reduced-motion`.

### 6.6 Testes (mínimo obrigatório)
`tests/quiz.test.js`:
- `shuffle` mantém os mesmos elementos e não muta o array original.
- `pickQuestions` retorna 10 perguntas, todas do nível pedido, sem repetição; retorna todas se houver menos de 10.
- `answerCurrent` marca correto/incorreto; `null` conta como erro; segunda resposta é ignorada.
- `nextQuestion` marca `finished` após a última.
- `getScore` e `getResultMessage` cobrem todas as faixas (0, 4, 5, 7, 8, 9, 10).

`tests/questions.test.js`:
- JSON válido; todos os campos obrigatórios com tipos corretos.
- IDs únicos e prefixo coerente com o nível.
- Exatamente 15 perguntas por nível.
- Entre 6 e 9 respostas `true` por nível.
- `reference` começa com `https://`.

Comando: `npm test` (ou `node --test tests/`).

---

## 7. Fluxo do usuário

```
[Início] --escolhe nível--> [Pergunta n/10 + timer 20s]
                                 |  responde V/F ou tempo esgota
                                 v
                           [Feedback + explicação + link]
                                 |  "Próxima"
                    n < 10 <-----+-----> n = 10
                  (volta à pergunta)      v
                                     [Resultado + revisão]
                                     |-- Jogar novamente --> [Pergunta 1/10] (mesmo nível)
                                     '-- Outro nível ------> [Início]
```

---

## 8. Critérios de aceite

- [ ] Abrir `http://localhost:8000` mostra a tela inicial com 3 níveis e recordes.
- [ ] Escolher um nível inicia partida com 10 perguntas sorteadas apenas daquele nível.
- [ ] Timer de 20 s funciona; ao zerar, conta erro e mostra "Tempo esgotado".
- [ ] Após responder: feedback correto/incorreto, explicação e link abrindo em nova aba.
- [ ] Teclas V, F e Enter funcionam.
- [ ] Tela de resultado mostra acertos, %, mensagem por faixa, revisão completa e indicação de novo recorde.
- [ ] Recorde e tema persistem após recarregar a página.
- [ ] Tema claro/escuro alterna corretamente e respeita a preferência do sistema na primeira visita.
- [ ] Layout utilizável em 360 px e legível em projetor.
- [ ] `npm test` passa com todos os testes.
- [ ] `questions.json` contém 45 perguntas válidas, 15 por nível.

---

## 9. Plano de implementação sugerido (para o Claude Code)

1. Criar estrutura de diretórios, `package.json` e `README.md`.
2. Implementar `js/quiz.js` + `tests/quiz.test.js` (TDD).
3. Escrever `data/questions.json` (45 perguntas) + `tests/questions.test.js`.
4. Implementar `js/storage.js` e `js/questions-loader.js`.
5. Montar `index.html` e `css/styles.css` (temas, responsividade).
6. Implementar `js/app.js` (telas, timer, teclado, feedback, resultado).
7. Rodar `npm test` e validar manualmente os critérios de aceite no navegador.

## 10. Evoluções futuras (pós-MVP)
- Ranking/placar para a turma do workshop.
- Compartilhar resultado (copiar texto/imagem).
- Bônus de pontuação por tempo de resposta.
- Modo "instrutor" para projeção sincronizada com a turma.
- Versão bilíngue PT/EN.
- Novos formatos de pergunta (múltipla escolha).
