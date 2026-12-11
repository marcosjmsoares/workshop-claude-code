import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { getBestScores, saveBestScore, getTheme, saveTheme } from '../js/storage.js';

function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
  };
}

const throwingStorage = {
  getItem() {
    throw new Error('bloqueado');
  },
  setItem() {
    throw new Error('bloqueado');
  },
};

beforeEach(() => {
  globalThis.localStorage = fakeStorage();
});

afterEach(() => {
  delete globalThis.localStorage;
});

test('getBestScores sem dados retorna null para todos os níveis', () => {
  assert.deepEqual(getBestScores(), { iniciante: null, intermediario: null, avancado: null });
});

test('getBestScores com JSON corrompido retorna null para todos os níveis', () => {
  globalThis.localStorage = fakeStorage({ 'ccquiz.bestScores': '{não é json' });
  assert.deepEqual(getBestScores(), { iniciante: null, intermediario: null, avancado: null });
});

test('getBestScores ignora valores não inteiros', () => {
  globalThis.localStorage = fakeStorage({
    'ccquiz.bestScores': JSON.stringify({ iniciante: 7, intermediario: '9', avancado: 2.5 }),
  });
  assert.deepEqual(getBestScores(), { iniciante: 7, intermediario: null, avancado: null });
});

test('saveBestScore grava somente quando a pontuação é maior', () => {
  assert.equal(saveBestScore('iniciante', 5), true);
  assert.equal(saveBestScore('iniciante', 5), false);
  assert.equal(saveBestScore('iniciante', 3), false);
  assert.equal(getBestScores().iniciante, 5);
  assert.equal(saveBestScore('iniciante', 8), true);
  assert.equal(getBestScores().iniciante, 8);
});

test('saveBestScore preserva os recordes dos outros níveis', () => {
  saveBestScore('iniciante', 6);
  saveBestScore('avancado', 4);
  assert.deepEqual(getBestScores(), { iniciante: 6, intermediario: null, avancado: 4 });
});

test('storage que lança erro não quebra e não anuncia recorde', () => {
  globalThis.localStorage = throwingStorage;
  assert.deepEqual(getBestScores(), { iniciante: null, intermediario: null, avancado: null });
  assert.equal(saveBestScore('iniciante', 7), false);
  assert.equal(getTheme(), null);
  assert.doesNotThrow(() => saveTheme('dark'));
});

test('sem localStorage, saveBestScore retorna false', () => {
  delete globalThis.localStorage;
  assert.equal(saveBestScore('iniciante', 7), false);
});

test('getTheme aceita só light/dark', () => {
  assert.equal(getTheme(), null);
  saveTheme('dark');
  assert.equal(getTheme(), 'dark');
  globalThis.localStorage = fakeStorage({ 'ccquiz.theme': 'roxo' });
  assert.equal(getTheme(), null);
});
