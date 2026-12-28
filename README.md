# Cube Trainer

An iPhone-first web app for drilling 3x3 algorithms: F2L in all four slots (FR, FL, BL, BR), OLL and PLL. It has no build step and runs on GitHub Pages. You can add it to the iPhone home screen and it works offline.

## Features

- **Algorithm library** with case diagrams for 41 F2L cases × 4 slots, 57 OLL and 21 PLL cases. F2L cases are drawn as a 3D cube held yellow up, blue front.
- **Per-slot F2L algorithms.** Every case/slot pair has its own list of real algorithms. They are not one front-right algorithm relabelled for the other slots. Lists are sorted by most community votes, then no rotations, then fewest moves.
- **Main algorithm and alternates.** A case page shows the main algorithm. Tap it to see the alternates with their move count, rotations, source and votes. Tap an alternate (and confirm) to make it the main one.
- **( ) groupings.** Brackets are kept as each source writes them. They show how moves are grouped for execution and don't make a new algorithm. Tap the pencil on any algorithm to save your own grouping of the same moves, and tap a grouping to use it.
- **Your own algorithms.** Type one in, with brackets if you like, and it is checked by simulation before it is saved. If it needs a different starting U turn, that turn is added for you. If it has the same moves as a listed algorithm, it is saved as a grouping of that one.
- **Learning status in bulk.** Tap **Edit status** on a set page to select many cases (F2L as a 41 × 4 case/slot grid) and set them to Not started, Learning or Learned at once.
- **Train any mix of case/slot pairs.** For example, F2L 9 in BL and BR only. You can toggle single slots, whole cases, whole slots or whole groups, and save selections as named presets.
- **Trainer** with a scramble, a hold-to-start timer (tap or space bar), random or recap order, per-case times (best, average of 5), learning status and a show/hide case card.
- **Random-state F2L scrambles.** Practice scrambles keep the cross and the other three slots solved, place the pair as the case shows, and randomise the last layer. They don't reveal the solution. They are made by solving that state with a Kociemba solver in a web worker and checked before use. The plain setup moves are the fallback.
- **Notation page** with an animated cube for every face, wide and slice move and rotation. Tap X, X' or X2 to play it.
- Progress is stored in `localStorage` on the device. Settings has export and import for backups.

## Run locally

Node and Python aren't needed. A PowerShell static server is included:

```powershell
powershell -ExecutionPolicy Bypass -File tools/serve.ps1 -Port 8080
```

Then open http://localhost:8080/. The app uses ES modules, so opening `index.html` directly as a file won't work.

Tests: open http://localhost:8080/tests/ (the title shows PASS or FAIL), or run them headless with the dev server running:

```powershell
powershell -ExecutionPolicy Bypass -File tools/run-tests.ps1
```

On Linux or macOS, `tools/run-tests.sh` starts its own server and runs the same tests in headless Chrome or Chromium.

## Deploy to GitHub Pages

1. Push to the `main` branch.
2. Repo **Settings → Pages → Build and deployment**: **Deploy from a branch**, `main`, `/ (root)`.
3. On the iPhone, open `https://<user>.github.io/<repo>/` in Safari, then **Share → Add to Home Screen**.

When you deploy changes, bump `VERSION` in `sw.js` so installed copies pick up the new files. Open the app, close it fully, and open it again to see the update.

## Rebuilding the F2L data

`js/data/f2l.js` is generated. `tools/build-f2l/build.js` simulates every algorithm from every source. An algorithm is kept only if it solves its case in its slot without touching the cross or the other slots. Each one is adjusted to start from the same displayed case and filed under the case and slot it actually solves. The source's ( ) groupings are kept.

```powershell
# 1. download sources into tools/sources/
Invoke-WebRequest -UseBasicParsing https://www.speedcubedb.com/a/3x3/F2L -OutFile tools/sources/speedcubedb-f2l.html -UserAgent 'Mozilla/5.0'
Invoke-WebRequest -UseBasicParsing https://www.cubeskills.com/uploads/pdf/tutorials/f2l-algorithms-different-slot-positions.pdf -OutFile tools/sources/cubeskills-f2l.pdf
# 2. extract
powershell -ExecutionPolicy Bypass -File tools/extract-speedcubedb-f2l.ps1
powershell -ExecutionPolicy Bypass -File tools/pdf-text.ps1 -Pdf tools/sources/cubeskills-f2l.pdf -Out tools/sources/cubeskills-raw.txt
powershell -ExecutionPolicy Bypass -File tools/pdf-lines.ps1 -In tools/sources/cubeskills-raw.txt -Out tools/sources/cubeskills-lines.txt
powershell -ExecutionPolicy Bypass -File tools/cubeskills-candidates.ps1
# 3. build (dev server must be running)
powershell -ExecutionPolicy Bypass -File tools/build-f2l.ps1
```

## Project layout

```
index.html, manifest.webmanifest, sw.js   app shell, PWA manifest, offline cache
css/styles.css                            iOS-style dark UI
js/cube.js            sticker-level cube simulator, notation parser
js/cases.js           trainable items, case states, setup scrambles, algorithm checking
js/render.js          SVG case diagrams (F2L: 3D cube; OLL/PLL: top view)
js/anim.js            animated 3D cube for the notation page
js/scrambler.js       random-state F2L scrambles (facelets, target state, worker client)
js/scramble-worker.js web worker running the Kociemba solver
js/app.js             router and screens (library, case, train, select, session, notation, settings)
js/store.js           localStorage persistence
js/data/              F2L (generated), OLL, PLL algorithm data
js/vendor/cubejs/     cubejs 1.3.2 (MIT): cube model and Kociemba two-phase solver
tools/                dev server, test runner, icon generator, F2L data pipeline
tests/                browser test page
```

## Sources and credits

- F2L: [SpeedCubeDB](https://www.speedcubedb.com/a/3x3/F2L) (algorithms per slot, community votes, case numbering), [CubeSkills F2L for all four slot angles](https://www.cubeskills.com/uploads/pdf/tutorials/f2l-algorithms-different-slot-positions.pdf) by Feliks Zemdegs and Andy Klise, and [Cube Journey](https://cubejourney.com/algorithms/f2l).
- OLL and PLL: [SpeedCubeDB](https://www.speedcubedb.com/). OLL names come from the [Speedsolving wiki](https://www.speedsolving.com/wiki/index.php/OLL).
- Scramble solver: [cubejs](https://github.com/ldez/cubejs) by Petri Lehtinen and contributors, MIT licence (see `js/vendor/cubejs/LICENSE`).
