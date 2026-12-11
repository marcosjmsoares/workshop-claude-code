// Lógica pura do quiz: sem DOM/window. Todas as funções retornam novos objetos.

export const LEVELS = ['iniciante', 'intermediario', 'avancado'];
export const QUESTIONS_PER_GAME = 10;
export const TIME_PER_QUESTION = 20; // segundos

/** Fisher–Yates sobre uma cópia; não muta a entrada. */
export function shuffle(array, random = Math.random) {
  const out = [...array];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Sorteia até `n` perguntas distintas do nível; usa todas se houver menos. */
export function pickQuestions(all, level, n = QUESTIONS_PER_GAME, random = Math.random) {
  const ofLevel = all.filter((q) => q.level === level);
  return shuffle(ofLevel, random).slice(0, n);
}

export function createGame(questions) {
  return { questions, index: 0, answers: [], finished: false };
}

/**
 * Registra a resposta da pergunta atual.
 * `value`: true | false | null (tempo esgotado = erro).
 * Responder novamente a mesma pergunta é ignorado.
 */
export function answerCurrent(game, value) {
  const existing = game.answers[game.index];
  if (existing || game.finished) {
    return { game, correct: existing ? existing.correct : false };
  }
  const question = game.questions[game.index];
  const correct = value !== null && value === question.answer;
  const answers = [...game.answers];
  answers[game.index] = { id: question.id, given: value, correct };
  return { game: { ...game, answers }, correct };
}

/** Avança para a próxima pergunta ou marca a partida como finalizada. */
export function nextQuestion(game) {
  if (game.finished) return game;
  if (game.index >= game.questions.length - 1) {
    return { ...game, finished: true };
  }
  return { ...game, index: game.index + 1 };
}

export function getScore(game) {
  return game.answers.filter((a) => a && a.correct).length;
}

/** Mensagem de desempenho por faixa (RF05), proporcional ao total. */
export function getResultMessage(score, total) {
  const ratio = total > 0 ? score / total : 0;
  if (ratio >= 1) return 'Perfeito! Você é um expert em Claude Code!';
  if (ratio >= 0.8) return 'Excelente domínio do Claude Code!';
  if (ratio >= 0.5) return 'Bom trabalho — você está no caminho!';
  return 'Continue estudando — revise a documentação!';
}
