// Camada de UI: telas, timer, teclado e renderização. Toda regra de jogo vem de quiz.js.
import {
  LEVELS,
  QUESTIONS_PER_GAME,
  TIME_PER_QUESTION,
  pickQuestions,
  createGame,
  answerCurrent,
  nextQuestion,
  getScore,
  getResultMessage,
} from './quiz.js';
import { loadQuestions } from './questions-loader.js';
import { getBestScores, saveBestScore, getTheme, saveTheme } from './storage.js';

const LEVEL_INFO = {
  iniciante: { name: 'Iniciante', desc: 'Visão de negócio: o que é, para quem serve e onde roda.' },
  intermediario: { name: 'Intermediário', desc: 'Uso diário: CLAUDE.md, comandos, modos de permissão e git.' },
  avancado: { name: 'Avançado', desc: 'Automação: hooks, MCP, subagentes, skills, settings e headless.' },
};

const SCREENS = ['loading', 'error', 'start', 'question', 'result'];
const WARNING_AT = 5; // segundos
const ANNOUNCE_AT = [10, WARNING_AT];
const TICK_MS = 200;

const $ = (id) => document.getElementById(id);

const state = {
  allQuestions: [],
  level: null,
  game: null,
  phase: 'idle', // 'answering' | 'feedback' | 'idle'
  timerId: null,
  deadline: 0,
  announced: new Set(),
};

// ---------- Telas ----------
function showScreen(name) {
  for (const s of SCREENS) $(`screen-${s}`).hidden = s !== name;
  if (name !== 'question') stopTimer();
  window.scrollTo(0, 0);
}

// ---------- Tema ----------
function systemTheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const toDark = theme === 'light';
  $('theme-icon').textContent = toDark ? '🌙' : '☀️';
  $('theme-label').textContent = toDark ? 'Tema escuro' : 'Tema claro';
  $('theme-toggle').setAttribute('aria-label', toDark ? 'Ativar tema escuro' : 'Ativar tema claro');
}

function initTheme() {
  applyTheme(getTheme() ?? systemTheme());
  $('theme-toggle').addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    saveTheme(next);
  });
  // Sem preferência salva, acompanha mudanças do sistema.
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (!getTheme()) applyTheme(systemTheme());
  });
}

// ---------- Tela inicial ----------
function gameSize(level) {
  const available = state.allQuestions.filter((q) => q.level === level).length;
  return Math.min(QUESTIONS_PER_GAME, available);
}

function renderStart({ focus = false } = {}) {
  const best = getBestScores();
  const container = $('levels');
  container.replaceChildren();

  for (const level of LEVELS) {
    const info = LEVEL_INFO[level];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'level-card';
    const size = gameSize(level);
    // Nível sem perguntas válidas não pode iniciar partida.
    button.disabled = size === 0;
    button.addEventListener('click', () => startGame(level));

    const name = document.createElement('span');
    name.className = 'level-name';
    name.textContent = info.name;

    const desc = document.createElement('span');
    desc.className = 'level-desc';
    desc.textContent = info.desc;

    const record = document.createElement('span');
    record.className = 'level-record';
    if (size === 0) record.textContent = 'Indisponível';
    else record.textContent = best[level] === null ? 'Sem recorde' : `Recorde: ${best[level]}/${size}`;

    button.append(name, desc, record);
    container.append(button);
  }
  showScreen('start');
  // O botão que trouxe o usuário até aqui ficou oculto; sem isso o foco cai no <body>.
  if (focus) container.querySelector('.level-card:not(:disabled)')?.focus();
}

// ---------- Partida ----------
function startGame(level) {
  state.level = level;
  state.game = createGame(pickQuestions(state.allQuestions, level, QUESTIONS_PER_GAME));
  showScreen('question');
  renderQuestion();
}

function renderQuestion() {
  const { game } = state;
  const question = game.questions[game.index];
  const total = game.questions.length;

  $('q-level').textContent = LEVEL_INFO[state.level].name;
  $('q-progress-text').textContent = `Pergunta ${game.index + 1} de ${total}`;
  $('q-progress-bar').style.width = `${(game.index / total) * 100}%`;
  $('q-score').textContent = String(getScore(game));
  $('q-statement').textContent = question.statement;

  for (const btn of [$('btn-true'), $('btn-false')]) {
    btn.disabled = false;
    btn.classList.remove('is-correct', 'is-wrong');
  }
  $('feedback-body').hidden = true;
  $('feedback-title').textContent = '';
  $('feedback-explanation').textContent = '';
  $('btn-next').hidden = true;

  state.phase = 'answering';
  startTimer();
  $('q-statement').focus();
}

function handleAnswer(value) {
  if (state.phase !== 'answering') return;
  stopTimer();

  const result = answerCurrent(state.game, value);
  state.game = result.game;
  state.phase = 'feedback';

  const question = state.game.questions[state.game.index];
  const total = state.game.questions.length;
  const isLast = state.game.index === total - 1;

  // Botões: desabilita e destaca a resposta certa e a errada escolhida.
  const btnTrue = $('btn-true');
  const btnFalse = $('btn-false');
  btnTrue.disabled = true;
  btnFalse.disabled = true;
  const correctBtn = question.answer ? btnTrue : btnFalse;
  correctBtn.classList.add('is-correct');
  if (value !== null && !result.correct) (value ? btnTrue : btnFalse).classList.add('is-wrong');

  // Feedback
  const body = $('feedback-body');
  body.classList.toggle('is-correct', result.correct);
  body.classList.toggle('is-wrong', !result.correct);
  const answerLabel = question.answer ? 'Verdadeiro' : 'Falso';
  let title;
  if (result.correct) title = '✅ Correto!';
  else if (value === null) title = `⏰ Tempo esgotado! A resposta certa é ${answerLabel}.`;
  else title = `❌ Incorreto. A resposta certa é ${answerLabel}.`;
  $('feedback-link').href = question.reference;
  body.hidden = false;

  $('q-score').textContent = String(getScore(state.game));
  $('q-progress-bar').style.width = `${((state.game.index + 1) / total) * 100}%`;

  const next = $('btn-next');
  next.textContent = isLast ? 'Ver resultado' : 'Próxima';
  next.hidden = false;
  next.focus();

  // Texto inserido depois do foco e com a região já visível: o leitor de tela
  // anuncia o botão e em seguida o feedback, em vez de um interromper o outro.
  $('feedback-title').textContent = title;
  $('feedback-explanation').textContent = question.explanation;
}

function goNext() {
  if (state.phase !== 'feedback') return;
  state.game = nextQuestion(state.game);
  if (state.game.finished) {
    state.phase = 'idle';
    renderResult();
  } else {
    renderQuestion();
  }
}

// ---------- Timer ----------
function startTimer() {
  stopTimer();
  state.deadline = Date.now() + TIME_PER_QUESTION * 1000;
  state.announced = new Set();
  $('timer-announcer').textContent = '';
  $('timer').classList.remove('is-warning');
  // Volta a barra a 100% ainda sem transição; o reflow fixa a largura antes de reativá-la.
  updateTimer();
  void $('timer-fill').offsetWidth;
  $('timer').classList.remove('is-stopped');
  state.timerId = setInterval(updateTimer, TICK_MS);
}

function stopTimer() {
  if (state.timerId !== null) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
  $('timer').classList.add('is-stopped');
}

function updateTimer() {
  const msLeft = Math.max(0, state.deadline - Date.now());
  const seconds = Math.ceil(msLeft / 1000);

  $('timer-number').textContent = String(seconds);
  $('timer-fill').style.width = `${(msLeft / (TIME_PER_QUESTION * 1000)) * 100}%`;
  $('timer').classList.toggle('is-warning', seconds <= WARNING_AT);

  // Anuncia apenas marcos para leitores de tela.
  for (const mark of ANNOUNCE_AT) {
    if (seconds <= mark && !state.announced.has(mark) && msLeft > 0) {
      state.announced.add(mark);
      $('timer-announcer').textContent = `Restam ${mark} segundos`;
    }
  }

  if (msLeft === 0) handleAnswer(null);
}

// ---------- Resultado ----------
function labelFor(value) {
  if (value === null) return 'Sem resposta (tempo esgotado)';
  return value ? 'Verdadeiro' : 'Falso';
}

function renderResult() {
  const { game, level } = state;
  const total = game.questions.length;
  const score = getScore(game);
  const isRecord = saveBestScore(level, score);

  $('r-level').textContent = LEVEL_INFO[level].name;
  $('r-score').textContent = `${score}/${total}`;
  $('r-percent').textContent = `${Math.round((score / total) * 100)}% de acertos`;
  $('r-message').textContent = getResultMessage(score, total);
  // Não comemora recorde com zero acertos.
  $('r-record').hidden = !(isRecord && score > 0);

  const list = $('review');
  list.replaceChildren();
  game.questions.forEach((q, i) => {
    const answer = game.answers[i];
    const item = document.createElement('li');
    item.className = `review-item ${answer.correct ? 'is-correct' : 'is-wrong'}`;

    const statement = document.createElement('p');
    statement.className = 'review-statement';
    statement.textContent = `${answer.correct ? '✅' : '❌'} ${i + 1}. ${q.statement}`;

    const meta = document.createElement('div');
    meta.className = 'review-meta';
    const given = document.createElement('span');
    given.append('Sua resposta: ', strong(labelFor(answer.given)));
    const correct = document.createElement('span');
    correct.append('Correta: ', strong(labelFor(q.answer)));
    meta.append(given, correct);

    const explanation = document.createElement('p');
    explanation.className = 'review-explanation';
    explanation.textContent = q.explanation;

    const linkP = document.createElement('p');
    const link = document.createElement('a');
    link.href = q.reference;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Saiba mais ↗';
    linkP.append(link);

    item.append(statement, meta, explanation, linkP);
    list.append(item);
  });

  showScreen('result');
  // Foca o placar, não "Jogar novamente": um Enter extra não reinicia a partida.
  $('r-score').focus();
}

function strong(text) {
  const el = document.createElement('strong');
  el.textContent = text;
  return el;
}

// ---------- Teclado ----------
function onKeydown(event) {
  // Enter segurado ativaria em sequência o botão que recebe o foco a seguir.
  if (event.repeat && event.key === 'Enter') {
    event.preventDefault();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if ($('screen-question').hidden) return;

  const key = (event.key ?? '').toLowerCase();
  if (state.phase === 'answering' && (key === 'v' || key === 'f')) {
    event.preventDefault();
    handleAnswer(key === 'v');
  } else if (state.phase === 'feedback' && key === 'enter') {
    // Em botões e links, o Enter nativo já age; evita avanço duplo.
    if (event.target.closest?.('button, a')) return;
    event.preventDefault();
    goNext();
  }
}

// ---------- Inicialização ----------
async function init() {
  initTheme();
  $('rule-count').textContent = String(QUESTIONS_PER_GAME);
  $('rule-time').textContent = `${TIME_PER_QUESTION} s`;

  $('btn-true').addEventListener('click', () => handleAnswer(true));
  $('btn-false').addEventListener('click', () => handleAnswer(false));
  $('btn-next').addEventListener('click', goNext);
  $('btn-again').addEventListener('click', () => startGame(state.level));
  $('btn-levels').addEventListener('click', () => renderStart({ focus: true }));
  document.addEventListener('keydown', onKeydown);

  try {
    state.allQuestions = await loadQuestions();
    renderStart();
  } catch (error) {
    $('error-message').textContent = error.message;
    // A instrução do servidor local só vale para falha de carregamento, não para banco inválido.
    $('error-help').hidden = !error.cause;
    showScreen('error');
    $('error-title').focus();
  }
}

init();
