# AGENTS.md — context for coding agents

This file is for an AI agent (or a new developer) picking up work on this repo. Read it fully before changing anything. `README.md` covers features and commands for humans; this file covers how the project works, the owner's preferences, and decisions already made.

## What this is

**Cube Trainer** is an iPhone-first web app (a PWA) for drilling 3x3 Rubik's cube algorithms: F2L in all four slots, OLL and PLL. It is modelled on the iOS app CubeAlgo. The owner's main goal is to **train F2L case/slot pairs individually and avoid cube rotations**.

- Live: https://ronitnag04.github.io/cube-trainer/ (GitHub Pages, deploys from `main` at `/` root)
- Repo: `git@github.com:ronitnag04/cube-trainer.git`
- Plain HTML/CSS/ES modules. **No build step, no npm, no framework, no runtime dependencies.** The only third-party code is vendored cubejs (see below).
- Users add it to the iPhone home screen and use it offline. Progress lives in `localStorage`.

## Working agreement with the owner (important)

1. **Show design changes locally before committing.** For any visual or UX change, build it, take screenshots or give a local URL, and wait for explicit approval before `git commit`/`push`. Plain bug fixes the owner specified exactly may be pushed when they ask.
2. **When exploring options**, build throwaway mockups (screenshots or a local page) and delete them once a choice is made. Don't record rejected options in the code or the docs.
3. **Every deploy must bump `VERSION` in `sw.js`**, otherwise installed phones keep the old cached files. Also add any new runtime file to the `FILES` list in `sw.js`; the install fails if any listed file is missing.
4. Keep the UI minimal. The owner removed labels they found unnecessary ("Main", "Training", "Use this", d/u-move and "awkward move" labels, explanatory paragraphs). Don't add explanatory text or badges without asking.
5. Don't invent data or heuristics and present them as facts. If something is a judgement call (for example "awkward moves"), say so and ask first.
6. Commit as Ronit Nagarapu <ronitnag04@gmail.com> (set in the repo's local git config, not global).

## Cube conventions (decided; don't change without asking)

- **Colour scheme as held:** yellow on top, white on the bottom, **blue in front, red on the right**, orange on the left, green at the back. The front-right corner is yellow-blue-red. The colours are in `COLORS` in `js/cube.js` (F = blue, R = red, L = orange, B = green).
- **Slot order everywhere: FR, FL, BL, BR** (`ANGLES` in `js/angles.js`).
- **F2L diagram:** a 3D cube as held, seen from the front-right. The camera is turned **30°** from straight-on toward the right face and tilted **25°** down onto the top face (`TURN`/`TILT` in `js/render.js` and `js/anim.js`). There are no floating "ghost" faces. Last-layer pieces are greyed out; the pair and the solved F2L pieces show colour.
- **OLL/PLL diagram:** a top view with side stickers.
- Notation: standard WCA plus wide moves (`r`, or `Rw`), slices (`M E S`) and rotations (`x y z`). `( )` brackets are **grouping only**; they never change an algorithm's identity. A grouping may also rewrite a double move or a pair of same-direction quarter turns of one layer: `L2` = `L2'` = `L L` = `L' L'`, and `U' U'` = `U2`. Other rewrites (`F F' F'` for `F'`, inserting `D D'`) and reordering are rejected. Checked by `isGroupingOf` in `js/cases.js`.

## Architecture

```
index.html             app shell, tab bar (Algorithms / Train / Settings)
sw.js                  service worker: cache-first offline cache; bump VERSION per deploy
css/styles.css         all styles (dark iOS look)
js/cube.js             sticker-level cube model: parseAlg, applyAlg, invertAlg, toFaceMoves (folds rotations
                       and slices out into U/D/F/B/R/L), simplify, mirror/relabel, moveLayer (for animation)
js/angles.js           the four F2L slots
js/cases.js            builds trainable ITEMS from the data, plus caseState, scrambleFor (setup moves),
                       checkAlg (verifies a user alg; adds a needed pre-AUF), goalReached, normAlg/sameAlg, describe
js/render.js           SVG case diagrams
js/anim.js             animated cube for the notation page (tap to play)
js/scrambler.js        random-state F2L scrambles: builds a target state, solves it in a worker, inverts and verifies
js/scramble-worker.js  classic web worker; importScripts cubejs, Cube.initSolver(), solves facelet strings
js/vendor/cubejs/      cubejs 1.3.2 (MIT): Kociemba two-phase solver; facelet order U R F D L B
js/store.js            localStorage (key 'cube-trainer:v1'): status, custom (main choice), mine (own alg),
                       groupings, times, selection, presets, settings
js/app.js              hash router and all screens
js/data/f2l.js         GENERATED; don't edit by hand (see the data pipeline)
js/data/oll.js, pll.js hand-maintained from SpeedCubeDB, with source ( ) groupings
tests/                 browser test page (tests/index.html + tests.js)
tools/                 dev server, test runner, F2L data pipeline, icon generator (PowerShell)
```

### Key concepts

- **Item:** one trainable unit. F2L has one item per (case, slot): key `f2l:<id>:<FR|FL|BL|BR>`, 164 in total. OLL/PLL: `oll:<n>`, `pll:<name>`. `item.alg` is the default main algorithm; `item.algs` is the full list with metadata (`moves`, `rotations`, `sources`, `votes`).
- **Case state:** `caseState(item)` = solved cube with `invert(toFaceMoves(main alg))` applied, always in the fixed frame (white down, blue front). Diagrams and checks use it.
- **Algorithm identity** = `normAlg(text)` (parsed and re-serialized, so brackets and spacing are ignored). Always compare with `sameAlg`, never `===`.
- **Main algorithm:** `store.custom[key]` overrides `item.alg`. Choosing the listed default clears the override. `algOf(item)` resolves it; `displayAlg`/`shownAlg` apply the chosen grouping.
- **Groupings:** `store.groupings[itemKey][normAlg] = { options: [...], selected }`. Each algorithm row on the case page (main and alternates) has a pencil that opens an inline editor (only brackets, and how each run of same-layer turns is written, may change), plus indented sub-rows to pick or delete a grouping.
- **My algorithm:** `store.mine[key]`. If it is a grouping of a listed algorithm (`isGroupingOf`), it is saved as a grouping of that algorithm instead.
- **Resilience to U moves:** practice scrambles do not line the case up. With the "Random top-layer turn" setting on (default), every session case gets a random top-layer offset `auf` (0-3, `U^auf` applied after the setup), for F2L, OLL and PLL. The case preview and the stored algorithm stay aligned; the result card says "Do <U turn> first". F2L: `f2lScramble(item, { auf })` solves the offset state and `setsUpCase(item, scramble, auf)` checks it. OLL/PLL: `scrambleFor(item, auf)`.
- **Leading U / y (OLL, PLL only):** an algorithm's leading U turns and y rotations only line the cube up. `leadingSetup(text)` splits them off; they are drawn greyed (`algHtml`, class `.lead`) and `describe(alg, extra, set)` leaves them out of `moves` and `rotations`. F2L algorithms are unchanged: their leading U is part of the stored algorithm and is counted.
- **Setup scramble vs practice scramble:** `scrambleFor()` is the plain inverse (the case page "Setup" card, and OLL/PLL practice). F2L practice uses `f2lScramble()`, which needs the solver in the worker (a few seconds of table building; `warmUp()` is called on the Train screen). It falls back to `scrambleFor()` if the solver fails.
  - **Ordering pitfall (already fixed):** scrambles must be `invertAlg(toFaceMoves(alg))`, never `toFaceMoves(invertAlg(alg))`. Moves after a `y` are relative to the rotated cube.

### Screens (hash routes in `js/app.js`)

`#/` library · `#/set/<set>?filter=` case list (F2L shows one card per case, with a status dot per slot in the matching corner) · `#/case/<key>` case page (slot tabs with status dots, ‹ › previous/next case, main algorithm + expandable alternates with metadata, groupings, My algorithm, setup, times) · `#/status/<set>` bulk status editor · `#/train/<set>` · `#/select/<set>` trainer case selection (41×4 grid for F2L; shares `caseGrid`/`bindCaseGrid` with the status editor) · `#/session/<set>?only=` timer session (a history of the cases shown: after a solve the time stays up for 1 s, then the next case loads; ‹ › step through the history, a past solve shows its case card with Delete time, which makes it unsolved so it can be redone; in Recap, after the last case, skipped cases can be done before finishing, and the summary shows Solved n/total and the mean) · `#/notation` · `#/settings`.

The router remembers the scroll position per hash and restores it for the library and set lists. The case page's back link returns to the list (and filter) it was opened from.

## Data pipeline (F2L)

`js/data/f2l.js` is generated by `tools/build-f2l.ps1`, which runs `tools/build-f2l/build.js` in headless Chrome. The build **simulates every algorithm**. An algorithm is kept only if it solves its case in its slot without disturbing the cross or the other slots. It is AUF-normalized to the displayed case and deduplicated by its normalized moves; the source's `( )` groupings are kept, with CubeSkills preferred. Lists are sorted by **votes, then no rotations, then fewest moves** (the owner chose this order).

Sources (the raw PDF/HTML downloads are git-ignored; the extracted JSON is committed):
- SpeedCubeDB F2L page (per-slot lists plus votes) → `tools/extract-speedcubedb-f2l.ps1` → `tools/sources/speedcubedb-f2l.json`
- CubeSkills "F2L for all four slot angles" PDF → `pdf-text.ps1` → `pdf-lines.ps1` → `cubeskills-candidates.ps1` → `tools/sources/cubeskills-candidates.json`
- Cube Journey front-right list (inline in `build.js`)

Current result: 709 algorithms across 164 case/slot pairs. The README has the exact rebuild commands.

## Running, testing, deploying

The tooling is **Windows PowerShell** (the original machine had no Node or Python):
- Dev server: `powershell -ExecutionPolicy Bypass -File tools/serve.ps1 -Port 8080`, then open http://localhost:8080/. It also accepts `POST /__test-result`, which the test page uses to write `tests/last-run.txt`.
- Tests: `powershell -ExecutionPolicy Bypass -File tools/run-tests.ps1` (needs the dev server and Chrome or Edge). Or open `/tests/` in a browser; the title shows PASS/FAIL. The current suite has 49 checks:
  - the engine, and every F2L/OLL/PLL algorithm against its case
  - that every scramble produces the displayed case
  - grouping logic
  - that the facelet layout matches cubejs
  - random-state scrambles generated through the real worker
- Headless screenshots: `chrome --headless=new --window-size=500,H --virtual-time-budget=8000 --screenshot=out.png URL`. Desktop Chrome won't go narrower than about 500px. Virtual time does **not** wait for web-worker CPU, so check the scrambler through `run-tests.ps1` (real time), not `--dump-dom`.

**On Linux or macOS (including Kiro cloud sessions):** run `tools/run-tests.sh` (no server needed; it starts its own Python server with the POST endpoint, runs the suite in headless Chrome, prints the report and exits 0 on PASS; about 4 s). It finds `chrome-headless-shell`, Chrome or Chromium, or takes `CHROME=/path`. Plain `chrome-headless-shell` takes no `--headless=new` flag; that flag, and extra flags such as `--disable-dev-shm-usage`, crashed the browser in the Kiro sandbox. In Kiro cloud sessions a background process does not survive between commands, so start the server and the browser in the same command (for screenshots: `python3 -m http.server 8000 & ... chrome-headless-shell --no-sandbox --screenshot=...; kill %1`).

**Design review in Kiro cloud sessions:** the owner reviews on a phone, where chat images don't show. Push the change to a branch and open a PR. Commit screenshots to a separate orphan `previews` branch and link them through `raw.githubusercontent.com` in the PR. Iterate with new commits, squash-merge only when the owner says so, then delete the `previews` branch.

**Deploy:** bump `sw.js` `VERSION`, run the tests, commit, then `git push` to `main`. GitHub Pages publishes in 1–2 minutes. On the phone: open the app online, wait, close it fully and reopen.

## Gotchas

- Windows PowerShell 5.1 mis-parses regex like `'\('` inside `"$(...)"` strings, which can leave the shell waiting for more input. Prefer script files for complex commands.
- `toFaceMoves` returns the same state *up to a whole-cube rotation*. Compare F2L states by piece identity and position (see the tests), not raw sticker arrays, after rotations.
- Service-worker install uses `cache: 'reload'` so GitHub Pages' 10-minute HTTP cache can't poison a new version.
- The OLL/PLL standard algorithms were copied from SpeedCubeDB's "Standard Alg" lines. There is no scraper for OLL/PLL.
