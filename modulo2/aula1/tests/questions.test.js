import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS } from '../js/quiz.js';
import { validateQuestion } from '../js/questions-loader.js';

const raw = readFileSync(new URL('../data/questions.json', import.meta.url), 'utf8');

test('questions.json é um JSON válido com lista de perguntas', () => {
  const data = JSON.parse(raw);
  assert.equal(data.version, 1);
  assert.ok(Array.isArray(data.questions));
});

const { questions } = JSON.parse(raw);

test('todas as perguntas têm campos obrigatórios com tipos corretos', () => {
  const errors = questions.flatMap(validateQuestion);
  assert.deepEqual(errors, []);
});

test('IDs são únicos', () => {
  const ids = questions.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('prefixo do ID é coerente com o nível', () => {
  const prefix = { iniciante: 'ini-', intermediario: 'int-', avancado: 'ava-' };
  for (const q of questions) {
    assert.ok(q.id.startsWith(prefix[q.level]), `${q.id} não combina com ${q.level}`);
  }
});

for (const level of LEVELS) {
  const ofLevel = questions.filter((q) => q.level === level);

  test(`${level}: exatamente 15 perguntas`, () => {
    assert.equal(ofLevel.length, 15);
  });

  test(`${level}: entre 6 e 9 respostas verdadeiras`, () => {
    const trues = ofLevel.filter((q) => q.answer === true).length;
    assert.ok(trues >= 6 && trues <= 9, `${trues} verdadeiras`);
  });
}

test('reference começa com https://', () => {
  for (const q of questions) {
    assert.ok(q.reference.startsWith('https://'), q.id);
  }
});

test('validateQuestion aponta erros em pergunta inválida', () => {
  const errors = validateQuestion({
    id: 'ava-001',
    level: 'iniciante',
    statement: 'curta',
    answer: 'sim',
    explanation: '',
    reference: 'http://exemplo.com',
    topic: 'x',
  });
  assert.equal(errors.length, 5);
});
