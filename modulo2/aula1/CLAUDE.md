# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

This repo currently contains only `prd.md`, the spec for a static **True/False quiz web app about Claude Code** used in workshops. `prd.md` is the source of truth for requirements (RF01–RF07, RNF01–RNF07), the question schema, and acceptance criteria (§8). Read it before implementing anything; follow its suggested build order in §9 (logic + tests first, then question bank, then UI).

## Commands

No build step and no dependencies (no `npm install`). Requires Node.js ≥ 18 for tests only.

```bash
npm test                              # = node --test (auto-discovers tests/*.test.js)
node --test tests/quiz.test.js        # single test file
node --test --test-name-pattern="shuffle"   # single test by name
python -m http.server 8000            # serve the app, then open http://localhost:8000
```

Don't use `node --test tests/` (the PRD's form): Node ≥ 21 treats a directory argument as a module and fails.

The app must be served over HTTP: `fetch('data/questions.json')` fails under `file://` (the UI must show a friendly message explaining this — RF07).

## Architecture

Plain HTML + CSS + JavaScript ES Modules. No runtime libraries, no external fonts, no CDN — must work offline and on any static host.

Strict split between pure logic and UI (RNF06):

- `js/quiz.js` — **pure, no DOM/`window`**. Game state is **immutable**: every function returns a new object. `random` is injectable so tests are deterministic. `answerCurrent(game, null)` means timeout and counts as wrong; answering the same question twice is a no-op. Exports `LEVELS`, `QUESTIONS_PER_GAME = 10`, `TIME_PER_QUESTION = 20`.
- `js/storage.js` — wraps `localStorage` with every access in `try/catch`; the app must work when storage is unavailable. Keys: `ccquiz.bestScores` (`{iniciante, intermediario, avancado}`) and `ccquiz.theme` (`"light"|"dark"`).
- `js/questions-loader.js` — fetches and validates `data/questions.json` (`validateQuestion` returns a list of errors).
- `js/app.js` — the only DOM layer: toggles three `<section hidden>` screens (start, question, result) in `index.html`, owns the timer (always clear it on answer/screen change), keyboard shortcuts (V / F / Enter), and rendering. Render JSON content with `textContent`, never `innerHTML`.

Theming: CSS custom properties on `:root`, switched via `data-theme` on `<html>`; default follows `prefers-color-scheme`. Anthropic-inspired palette (cream `#F5F1E8` / terracotta `#CC785C` light; graphite `#1F1E1C` dark). Respect `prefers-reduced-motion`.

## Question bank rules (`data/questions.json`)

Enforced by `tests/questions.test.js`, so edits must keep them true:

- Exactly **15 questions per level** (45 total), **6–9 `true` answers per level**.
- Unique `id` with prefix matching level: `ini-`, `int-`, `ava-` + 3 digits. `level` is `iniciante` | `intermediario` | `avancado` (no accents).
- `reference` must start with `https://` and point to official Claude Code docs. Statements 20–220 chars; explanation 1–3 sentences (for false statements, state the correct fact).
- Facts must be verifiable in the official docs; avoid volatile numbers (prices, limits, versions) and single-word "sempre/nunca" traps.

## Conventions

- All user-facing text is **Brazilian Portuguese** (RNF07).
- Keep total page weight < 200 KB; question statement font ≥ 20 px on desktop (projector use); True/False buttons ≥ 56 px tall.
- Accessibility: visible focus, `aria-live="polite"` on feedback and timer, announcing only timer milestones (not every second).
