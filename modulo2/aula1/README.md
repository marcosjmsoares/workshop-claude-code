# Verdadeiro ou Falso: Claude Code

Quiz web estático para treinamentos e workshops sobre o **Claude Code**. São três níveis (Iniciante, Intermediário e Avançado), com 10 perguntas sorteadas por partida e 20 segundos por pergunta. Cada resposta recebe feedback imediato, com explicação e link para a documentação oficial.

Não precisa de login, backend, build nem dependências: são só HTML, CSS e JavaScript (ES Modules).

## Como rodar

O navegador bloqueia ES Modules e `fetch` quando o arquivo é aberto direto do disco (`file://`). Por isso, sirva a pasta com um servidor estático:

```bash
python -m http.server 8000
```

Depois, abra http://localhost:8000. O mesmo conteúdo funciona sem alterações em GitHub Pages, Netlify ou Vercel.

## Como testar

Requer Node.js 18 ou mais recente. Não é preciso rodar `npm install`.

```bash
npm test                                   # todos os testes (node --test)
node --test tests/quiz.test.js             # um arquivo
node --test --test-name-pattern="shuffle"  # testes pelo nome
```

## Como usar

- Escolha um nível na tela inicial. O recorde de cada nível aparece no cartão.
- Responda com os botões ou com as teclas **V** (Verdadeiro) e **F** (Falso). Avance com **Enter** ou com o botão **Próxima**.
- Se o tempo acabar, a pergunta conta como erro.
- O recorde de cada nível e o tema (claro/escuro) ficam salvos no navegador (`localStorage`).

## Como adicionar ou editar perguntas

As perguntas ficam em `data/questions.json`:

```json
{
  "id": "ini-016",
  "level": "iniciante",
  "statement": "Afirmação em PT-BR, entre 20 e 220 caracteres.",
  "answer": true,
  "explanation": "De 1 a 3 frases explicando o porquê (nas falsas, diga o que é correto).",
  "reference": "https://code.claude.com/docs/en/overview",
  "topic": "conceitos"
}
```

Regras verificadas por `tests/questions.test.js` (rode `npm test` depois de editar):

- `level`: `iniciante`, `intermediario` ou `avancado` (sem acento).
- `id`: único, com prefixo do nível (`ini-`, `int-`, `ava-`) seguido de 3 dígitos.
- **Exatamente 15 perguntas por nível**, com **6 a 9 verdadeiras** em cada um.
- `reference`: URL `https://` da documentação oficial do Claude Code.
- Verifique cada fato na documentação. Evite números voláteis (preços, limites, versões) e pegadinhas que dependam de uma única palavra.

## Estrutura

```
index.html               telas (início, pergunta, resultado, erro)
css/styles.css           tokens de tema claro/escuro e layout responsivo
js/quiz.js               lógica pura do jogo (sem DOM), coberta por testes
js/storage.js            acesso seguro ao localStorage
js/questions-loader.js   fetch e validação do banco de perguntas
js/app.js                camada de UI: telas, timer, teclado, feedback
data/questions.json      banco com 45 perguntas
tests/                   testes com node:test
```
