// Classic web worker: Kociemba two-phase solver from cubejs (MIT, see vendor/cubejs/LICENSE).
// The solver's tables take a few seconds to build, so this runs off the main thread.
/* global Cube */
importScripts('vendor/cubejs/cube.js', 'vendor/cubejs/solve.js');

Cube.initSolver();
postMessage({ type: 'ready' });

onmessage = (e) => {
  const { id, facelets } = e.data;
  try {
    const solution = Cube.fromString(facelets).solve();
    postMessage({ type: 'solved', id, solution });
  } catch (err) {
    postMessage({ type: 'error', id, message: String(err && err.message || err) });
  }
};
