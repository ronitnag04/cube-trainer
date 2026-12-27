# Cube Trainer

An iPhone-first web app for drilling 3x3 algorithms: F2L in all four slots (FR, FL, BR, BL), OLL and PLL. It has no build step or dependencies and runs on GitHub Pages. You can add it to the iPhone home screen and it works offline.

## Features

- **Algorithm library** with case diagrams for 41 F2L cases × 4 slots, 57 OLL and 21 PLL cases.
- **Per-slot F2L algorithms.** Every case/slot pair has its own list of real algorithms. They are not one front-right algorithm relabelled for the other slots. Lists are sorted with no-rotation algorithms first, and every pair has a rotationless main algorithm. Tap **Use this** to train with a different one.
- **Your own algorithms.** Type one in and it is checked by simulation before it is saved. If it needs a different starting U turn, that turn is added for you.
- **Train any mix of case/slot pairs.** For example, F2L 9 in BR and BL only. You can toggle single slots, whole cases, whole slots or whole groups, and save selections as named presets.
- **Trainer** with a scramble, a hold-to-start timer (tap or space bar), random or recap order, per-case times (best, average of 5) and learning status.
- Progress is stored in `localStorage` on the device. Settings has export and import for backups.

## Run locally

Node and Python aren't needed. A PowerShell static server is included:

```powershell
powershell -ExecutionPolicy Bypass -File tools/serve.ps1 -Port 8080
```

Then open http://localhost:8080/. The app uses ES modules, so opening `index.html` directly as a file won't work.

Tests: open http://localhost:8080/tests/ (the title shows PASS or FAIL).

## Deploy to GitHub Pages

1. Create a repo on GitHub and push this folder to it (`main` branch).
2. Go to repo **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`.
3. Open `https://<user>.github.io/<repo>/` on your iPhone in Safari, then **Share → Add to Home Screen**.

When you deploy changes, bump `VERSION` in `sw.js` so installed copies pick up the new files.

## Rebuilding the F2L data

`js/data/f2l.js` is generated. `tools/build-f2l/build.js` simulates every algorithm from every source. An algorithm is kept only if it solves its case in its slot without touching the cross or the other slots. Each one is adjusted to start from the same displayed case and filed under the case and slot it actually solves.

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
js/cube.js        sticker-level cube simulator, notation parser
js/cases.js       trainable items, case states, scrambles, algorithm checking
js/render.js      SVG diagrams (F2L: folded-out top view as held, slot outlined; OLL/PLL: top view)
js/app.js         router and screens (library, case, train, select, session, settings)
js/store.js       localStorage persistence
js/data/          F2L (generated), OLL, PLL algorithm data
tools/            dev server, icon generator, F2L data pipeline
tests/            browser test page
```

## Sources

- F2L: [SpeedCubeDB](https://www.speedcubedb.com/a/3x3/F2L) (algorithms per slot, community votes, case numbering), [CubeSkills F2L for all four slot angles](https://www.cubeskills.com/uploads/pdf/tutorials/f2l-algorithms-different-slot-positions.pdf) by Feliks Zemdegs and Andy Klise, and [Cube Journey](https://cubejourney.com/algorithms/f2l).
- OLL and PLL: [SpeedCubeDB](https://www.speedcubedb.com/). OLL names come from the [Speedsolving wiki](https://www.speedsolving.com/wiki/index.php/OLL).
