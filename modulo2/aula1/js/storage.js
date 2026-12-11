// Wrapper seguro do localStorage: se indisponível, o app segue sem persistência.
import { LEVELS } from './quiz.js';

const BEST_SCORES_KEY = 'ccquiz.bestScores';
const THEME_KEY = 'ccquiz.theme';

function read(key) {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Retorna true se conseguiu gravar. */
function write(key, value) {
  try {
    if (!globalThis.localStorage) return false;
    globalThis.localStorage.setItem(key, value);
    return true;
  } catch {
    // Sem persistência (modo privado, armazenamento bloqueado etc.).
    return false;
  }
}

/** Retorna `{ iniciante, intermediario, avancado }` com número ou null. */
export function getBestScores() {
  let saved = {};
  try {
    saved = JSON.parse(read(BEST_SCORES_KEY)) ?? {};
  } catch {
    saved = {};
  }
  return Object.fromEntries(
    LEVELS.map((level) => [level, Number.isInteger(saved[level]) ? saved[level] : null]),
  );
}

/** Salva somente se for maior que o recorde atual; retorna true se o recorde foi gravado. */
export function saveBestScore(level, score) {
  const scores = getBestScores();
  const current = scores[level];
  if (current !== null && score <= current) return false;
  return write(BEST_SCORES_KEY, JSON.stringify({ ...scores, [level]: score }));
}

export function getTheme() {
  const theme = read(THEME_KEY);
  return theme === 'light' || theme === 'dark' ? theme : null;
}

export function saveTheme(theme) {
  write(THEME_KEY, theme);
}
