import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS,
  QUESTIONS_PER_GAME,
  TIME_PER_QUESTION,
  shuffle,
  pickQuestions,
  createGame,
  answerCurrent,
  nextQuestion,
  getScore,
  getResultMessage,
} from '../js/quiz.js';

// Gerador pseudoaleatório determinístico (mulberry32) para testes reprodutíveis.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeQuestions(level, count, prefix) {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-${String(i + 1).padStart(3, '0')}`,
    level,
    statement: `Afirmação ${i + 1}`,
    answer: i % 2 === 0,
    explanation: 'Explicação.',
    reference: 'https://docs.anthropic.com/en/docs/claude-code/overview',
    topic: 'teste',
  }));
}

const BANK = [
  ...makeQuestions('iniciante', 15, 'ini'),
  ...makeQuestions('intermediario', 15, 'int'),
  ...makeQuestions('avancado', 4, 'ava'),
];

test('constantes seguem o PRD', () => {
  assert.deepEqual(LEVELS, ['iniciante', 'intermediario', 'avancado']);
  assert.equal(QUESTIONS_PER_GAME, 10);
  assert.equal(TIME_PER_QUESTION, 20);
});

test('shuffle mantém os mesmos elementos e não muta a entrada', () => {
  const input = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const copy = [...input];
  const out = shuffle(input, seeded(42));
  assert.deepEqual(input, copy);
  assert.notEqual(out, input);
  assert.deepEqual([...out].sort((a, b) => a - b), copy);
});

test('shuffle com o mesmo random é determinístico', () => {
  const input = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual(shuffle(input, seeded(7)), shuffle(input, seeded(7)));
});

test('pickQuestions retorna 10 perguntas distintas do nível pedido', () => {
  const picked = pickQuestions(BANK, 'iniciante', QUESTIONS_PER_GAME, seeded(1));
  assert.equal(picked.length, 10);
  assert.ok(picked.every((q) => q.level === 'iniciante'));
  assert.equal(new Set(picked.map((q) => q.id)).size, 10);
});

test('pickQuestions retorna todas se o nível tiver menos de 10', () => {
  const picked = pickQuestions(BANK, 'avancado', QUESTIONS_PER_GAME, seeded(1));
  assert.equal(picked.length, 4);
  assert.ok(picked.every((q) => q.level === 'avancado'));
});

test('pickQuestions usa n padrão de 10', () => {
  assert.equal(pickQuestions(BANK, 'intermediario').length, 10);
});

test('createGame cria estado inicial', () => {
  const qs = BANK.slice(0, 3);
  const game = createGame(qs);
  assert.deepEqual(game, { questions: qs, index: 0, answers: [], finished: false });
});

test('answerCurrent marca acerto e erro', () => {
  const qs = makeQuestions('iniciante', 2, 'ini'); // answers: true, false
  const g0 = createGame(qs);

  const r1 = answerCurrent(g0, true);
  assert.equal(r1.correct, true);
  assert.equal(r1.game.answers[0].correct, true);
  assert.equal(r1.game.answers[0].given, true);
  assert.deepEqual(g0.answers, [], 'estado original não deve mudar');

  const g1 = nextQuestion(r1.game);
  const r2 = answerCurrent(g1, true);
  assert.equal(r2.correct, false);
});

test('answerCurrent com null (tempo esgotado) conta como erro', () => {
  const game = createGame(makeQuestions('iniciante', 1, 'ini'));
  const { game: g, correct } = answerCurrent(game, null);
  assert.equal(correct, false);
  assert.equal(g.answers[0].given, null);
  assert.equal(getScore(g), 0);
});

test('answerCurrent ignora segunda resposta na mesma pergunta', () => {
  const game = createGame(makeQuestions('iniciante', 1, 'ini')); // answer true
  const first = answerCurrent(game, false);
  const second = answerCurrent(first.game, true);
  assert.equal(second.game, first.game);
  assert.equal(second.correct, false);
  assert.equal(second.game.answers.length, 1);
});

test('nextQuestion avança e marca finished após a última', () => {
  let game = createGame(makeQuestions('iniciante', 2, 'ini'));
  game = answerCurrent(game, true).game;
  game = nextQuestion(game);
  assert.equal(game.index, 1);
  assert.equal(game.finished, false);
  game = answerCurrent(game, true).game;
  game = nextQuestion(game);
  assert.equal(game.finished, true);
  assert.equal(game.index, 1);
});

test('getScore conta acertos', () => {
  let game = createGame(makeQuestions('iniciante', 3, 'ini')); // true, false, true
  game = nextQuestion(answerCurrent(game, true).game);
  game = nextQuestion(answerCurrent(game, false).game);
  game = nextQuestion(answerCurrent(game, false).game);
  assert.equal(getScore(game), 2);
});

test('getResultMessage cobre todas as faixas', () => {
  const low = 'Continue estudando — revise a documentação!';
  const mid = 'Bom trabalho — você está no caminho!';
  const high = 'Excelente domínio do Claude Code!';
  const perfect = 'Perfeito! Você é um expert em Claude Code!';
  assert.equal(getResultMessage(0, 10), low);
  assert.equal(getResultMessage(4, 10), low);
  assert.equal(getResultMessage(5, 10), mid);
  assert.equal(getResultMessage(7, 10), mid);
  assert.equal(getResultMessage(8, 10), high);
  assert.equal(getResultMessage(9, 10), high);
  assert.equal(getResultMessage(10, 10), perfect);
});

test('getResultMessage escala quando o total é diferente de 10', () => {
  assert.equal(getResultMessage(4, 4), 'Perfeito! Você é um expert em Claude Code!');
  assert.equal(getResultMessage(2, 4), 'Bom trabalho — você está no caminho!');
});
