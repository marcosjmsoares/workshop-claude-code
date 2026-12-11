"use strict";

const GRID = 20;
const FOODS_PER_LEVEL = 5;
const POINTS_PER_FOOD = 10;
const BASE_DELAY_MS = 160;
const DELAY_STEP_MS = 12;
const MIN_DELAY_MS = 55;

// Mesma paleta das variáveis CSS em style.css.
const COLORS = {
  sheet: "#ffffff",
  grid: "#dbe7f3",
  snake: "#2e9e6b",
  food: "#ff8a3d",
  leaf: "#2e9e6b",
  eye: "#ffffff",
  pupil: "#1f3d6b",
};

const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const KEY_TO_DIR = {
  ArrowUp: "up", w: "up", W: "up",
  ArrowDown: "down", s: "down", S: "down",
  ArrowLeft: "left", a: "left", A: "left",
  ArrowRight: "right", d: "right", D: "right",
};

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const SIZE = canvas.width;
const cell = SIZE / GRID;

// Resolução extra para o traço ficar nítido em telas de alta densidade.
const dpr = window.devicePixelRatio || 1;
canvas.width = canvas.height = SIZE * dpr;
ctx.scale(dpr, dpr);

const el = {
  score: document.getElementById("score"),
  level: document.getElementById("level"),
  best: document.getElementById("best"),
  overlay: document.getElementById("overlay"),
  overlayTitle: document.getElementById("overlay-title"),
  overlayText: document.getElementById("overlay-text"),
  startBtn: document.getElementById("start-btn"),
  saveForm: document.getElementById("save-form"),
  playerName: document.getElementById("player-name"),
  progress: document.getElementById("progress"),
  ranking: document.getElementById("ranking-list"),
};

let state;
let timer = null;
let best = 0;

function newState() {
  const mid = Math.floor(GRID / 2);
  return {
    snake: [{ x: mid, y: mid }, { x: mid - 1, y: mid }, { x: mid - 2, y: mid }],
    dir: DIRS.right,
    queue: [],
    food: null,
    score: 0,
    level: 1,
    eaten: 0,
    running: false,
    paused: false,
    over: false,
  };
}

function delayForLevel(level) {
  return Math.max(MIN_DELAY_MS, BASE_DELAY_MS - (level - 1) * DELAY_STEP_MS);
}

function placeFood() {
  const free = [];
  for (let x = 0; x < GRID; x++) {
    for (let y = 0; y < GRID; y++) {
      if (!state.snake.some((s) => s.x === x && s.y === y)) free.push({ x, y });
    }
  }
  state.food = free.length ? free[Math.floor(Math.random() * free.length)] : null;
}

function start() {
  state = newState();
  placeFood();
  state.running = true;
  updateScoreboard();
  hideOverlay();
  schedule();
  draw();
}

function schedule() {
  clearInterval(timer);
  timer = setInterval(tick, delayForLevel(state.level));
}

function tick() {
  if (state.queue.length) state.dir = state.queue.shift();

  const head = state.snake[0];
  const next = { x: head.x + state.dir.x, y: head.y + state.dir.y };

  const hitWall = next.x < 0 || next.y < 0 || next.x >= GRID || next.y >= GRID;
  const willEat = state.food && next.x === state.food.x && next.y === state.food.y;
  // A cauda sai do lugar neste passo (a menos que a cobra coma), então não conta como colisão.
  const body = willEat ? state.snake : state.snake.slice(0, -1);
  const hitSelf = body.some((s) => s.x === next.x && s.y === next.y);

  if (hitWall || hitSelf) {
    gameOver();
    return;
  }

  state.snake.unshift(next);

  if (willEat) {
    state.eaten++;
    state.score += POINTS_PER_FOOD * state.level;
    bump(el.score);
    if (state.eaten % FOODS_PER_LEVEL === 0) {
      state.level++;
      bump(el.level);
      schedule();
    }
    placeFood();
    updateScoreboard();
  } else {
    state.snake.pop();
  }

  draw();
}

function changeDir(name) {
  if (!state || !state.running || state.paused) return;
  const want = DIRS[name];
  const last = state.queue.length ? state.queue[state.queue.length - 1] : state.dir;
  if (want === last || (want.x === -last.x && want.y === -last.y)) return;
  if (state.queue.length < 2) state.queue.push(want);
}

function togglePause() {
  if (!state || !state.running) return;
  state.paused = !state.paused;
  if (state.paused) {
    clearInterval(timer);
    showOverlay("Pausado", "Aperte <kbd>Espaço</kbd> para continuar", { button: false });
  } else {
    hideOverlay();
    schedule();
  }
}

function gameOver() {
  clearInterval(timer);
  state.running = false;
  state.over = true;
  if (state.score > best) best = state.score;
  updateScoreboard();
  draw();
  showOverlay(
    "Fim de jogo!",
    `Você fez <strong>${state.score}</strong> pontos no nível ${state.level}`,
    { button: true, save: state.score > 0 },
  );
}

function updateScoreboard() {
  el.score.textContent = state.score;
  el.level.textContent = state.level;
  el.best.textContent = Math.max(best, state.score);
  const filled = state.eaten % FOODS_PER_LEVEL;
  el.progress.innerHTML = "";
  for (let i = 0; i < FOODS_PER_LEVEL; i++) {
    const dot = document.createElement("i");
    if (i < filled) dot.className = "on";
    el.progress.append(dot);
  }
  el.progress.setAttribute("aria-label", `${filled} de ${FOODS_PER_LEVEL} frutas`);
}

function bump(node) {
  node.classList.remove("bump");
  void node.offsetWidth;
  node.classList.add("bump");
}

function showOverlay(title, html, { button = true, save = false } = {}) {
  el.overlayTitle.textContent = title;
  el.overlayText.innerHTML = html;
  el.startBtn.hidden = !button;
  el.startBtn.textContent = state && state.over ? "Jogar de novo" : "Jogar";
  el.saveForm.hidden = !save;
  el.overlay.hidden = false;
  if (save) el.playerName.focus();
}

function hideOverlay() {
  el.overlay.hidden = true;
}

// ---------- Desenho ----------

function draw() {
  ctx.fillStyle = COLORS.sheet;
  ctx.fillRect(0, 0, SIZE, SIZE);
  drawGrid();
  if (state.food) drawFood(state.food);
  drawSnake();
}

function drawGrid() {
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < GRID; i++) {
    const p = Math.round(i * cell) + 0.5;
    ctx.moveTo(p, 0);
    ctx.lineTo(p, SIZE);
    ctx.moveTo(0, p);
    ctx.lineTo(SIZE, p);
  }
  ctx.stroke();
}

const center = (seg) => ({ x: seg.x * cell + cell / 2, y: seg.y * cell + cell / 2 });

// A cobra é um traço contínuo de canetinha passando pelo centro de cada segmento.
function drawSnake() {
  const points = state.snake.map(center);
  ctx.strokeStyle = COLORS.snake;
  ctx.lineWidth = cell * 0.62;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  if (points.length === 1) ctx.lineTo(points[0].x + 0.01, points[0].y);
  ctx.stroke();

  const head = points[0];
  ctx.fillStyle = COLORS.snake;
  ctx.beginPath();
  ctx.arc(head.x, head.y, cell * 0.42, 0, Math.PI * 2);
  ctx.fill();

  const off = cell / 5;
  const { x: dx, y: dy } = state.dir;
  for (const side of [-1, 1]) {
    const ex = head.x + dx * off * 0.6 + dy * off * side;
    const ey = head.y + dy * off * 0.6 + dx * off * side;
    ctx.fillStyle = COLORS.eye;
    ctx.beginPath();
    ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.pupil;
    ctx.beginPath();
    ctx.arc(ex + dx * 1.2, ey + dy * 1.2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFood(food) {
  const { x, y } = center(food);
  ctx.fillStyle = COLORS.food;
  ctx.beginPath();
  ctx.arc(x, y + 1, cell * 0.34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.leaf;
  ctx.beginPath();
  ctx.ellipse(x + cell * 0.14, y - cell * 0.3, cell * 0.16, cell * 0.08, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

// ---------- Ranking (API Python) ----------

function renderRanking(scores) {
  el.ranking.innerHTML = "";
  if (!scores.length) {
    el.ranking.innerHTML = '<li class="empty">Ninguém jogou ainda. Faça a primeira pontuação.</li>';
    return;
  }
  for (const s of scores) {
    const li = document.createElement("li");
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = s.name;
    const meta = document.createElement("span");
    meta.innerHTML = `<strong>${Number(s.score)}</strong><span class="meta">nível ${Number(s.level)}</span>`;
    li.append(name, meta);
    el.ranking.append(li);
  }
  best = Math.max(best, scores[0].score);
  el.best.textContent = state ? Math.max(best, state.score) : best;
}

async function loadRanking() {
  try {
    const res = await fetch("/api/scores");
    renderRanking(await res.json());
  } catch {
    el.ranking.innerHTML = '<li class="empty">Ranking indisponível: rode python server.py para salvar pontuações.</li>';
  }
}

async function saveScore(event) {
  event.preventDefault();
  const name = el.playerName.value.trim() || "Anônimo";
  try {
    const res = await fetch("/api/scores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, score: state.score, level: state.level }),
    });
    if (res.ok) renderRanking(await res.json());
  } catch {
    /* ranking offline: ignora */
  }
  el.saveForm.hidden = true;
  el.startBtn.focus();
}

// ---------- Entrada ----------

document.addEventListener("keydown", (e) => {
  if (e.target === el.playerName) return;
  if (KEY_TO_DIR[e.key]) {
    e.preventDefault();
    changeDir(KEY_TO_DIR[e.key]);
  } else if (e.key === " ") {
    e.preventDefault();
    togglePause();
  } else if (e.key === "Enter" && (!state || !state.running)) {
    e.preventDefault();
    start();
  }
});

document.querySelectorAll("[data-dir]").forEach((btn) =>
  btn.addEventListener("click", () => changeDir(btn.dataset.dir)),
);

let touchStart = null;
canvas.addEventListener("touchstart", (e) => {
  touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}, { passive: true });
canvas.addEventListener("touchend", (e) => {
  if (!touchStart) return;
  const dx = e.changedTouches[0].clientX - touchStart.x;
  const dy = e.changedTouches[0].clientY - touchStart.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) {
    changeDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
  }
  touchStart = null;
});

el.startBtn.addEventListener("click", start);
el.saveForm.addEventListener("submit", saveScore);

state = newState();
placeFood();
updateScoreboard();
draw();
loadRanking();
