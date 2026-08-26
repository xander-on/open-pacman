# AGENTS.md

## What this is

Vanilla JS Pac-Man clone (canvas 560×620, 28×31 grid, 20px tiles). No build system, no bundler, no package.json. Open `src/index.html` in a browser to run.

## Architecture

Four JS files loaded in order via `<script>` tags — **order matters**:

1. `src/js/maze.js` — grid data (MAZE), constants (TUNNEL_ROW, PACMAN_START, GHOST_STARTS)
2. `src/js/game.js` — state + rules (createGame, update, DIRS)
3. `src/js/render.js` — canvas drawing (draw)
4. `src/js/main.js` — game loop, keyboard input, overlay screens

All modules communicate through **window globals**, not ES modules. When adding new globals, expose them with `window.X = X` at the end of the file. When consuming globals from another file, rely on load order (not imports).

Tile values: `0` = empty, `1` = wall, `2` = dot, `3` = ghost pen door.

## Workflow: Spec-driven development

This project uses `/spec` and `/spec-impl` skills. The flow:

1. Run `/spec <description>` to create a spec in `specs/` (start with `specs/` dir if missing)
2. Review the drafted spec, change state to `Approved` / `Aprobado` manually
3. Run `/spec-impl <NN-slug>` to implement — it creates branch `spec-NN-slug`, works step-by-step with pauses

Specs can be in any language (Spanish or English). Match the language of existing specs when adding new ones.

## Conventions

- UI text is in **Spanish** (overlay titles, HUD labels, README)
- Code comments are in **Spanish**
- Semicolons, spaces inside parentheses: `fn( arg )` style
- No linting, formatting, or typecheck commands exist — keep style consistent manually
- No tests — verify changes by opening `src/index.html` in a browser
