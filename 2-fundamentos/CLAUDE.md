# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Classic Snake game ("jogo da cobrinha") built from `.llm/prd.md` (Portuguese). Requirements: light colors, a scoreboard, and speed that increases as the level rises. UI text is in Portuguese (pt-BR).

## Commands

- Run: `python server.py` → open http://127.0.0.1:8000
- JS syntax check: `node --check static/game.js`

No dependencies (Python stdlib only, vanilla JS), no build step, no test suite.

## Architecture

- **`server.py`**: Python half. A `ThreadingHTTPServer` serves `static/` and exposes `GET/POST /api/scores`. It keeps a top-10 ranking in `scores.json` (created at runtime, guarded by a lock) and validates and truncates the POST payload `{name, score, level}`.
- **`static/game.js`**: JavaScript half, where all game logic runs client-side on a `<canvas>` (20×20 grid).
  - The game loop is a `setInterval` that `schedule()` resets whenever the level changes. The delay comes from `delayForLevel()` (`BASE_DELAY_MS` minus `DELAY_STEP_MS` per level, floored at `MIN_DELAY_MS`).
  - You level up every `FOODS_PER_LEVEL` foods, and each food is worth `POINTS_PER_FOOD × level`.
  - Direction changes are buffered in `state.queue` (max 2) so fast key presses aren't lost and the snake can't reverse into itself.
  - The ranking fetch fails gracefully: the game still works when opened without the server.
- **`static/style.css`**: The light palette lives in CSS variables on `:root`. The canvas colors are in the `COLORS` constant in `game.js`, so keep the two in sync.
