// Random-state style scrambles for F2L practice.
//
// The target state has the cross and the other three slots solved, the case's
// pair placed exactly as displayed, and a randomised last layer. A Kociemba
// solver (cubejs, in a web worker) solves that state; the inverse of the
// solution is the scramble. It reads like an ordinary random scramble instead
// of revealing the case's solution.
import { solvedCube, parseAlg, applyAlg, invertAlg, toFaceMoves, algToString, simplify } from './cube.js';
import { caseState } from './cases.js';

// ---- facelet string in Kociemba / cubejs order (U R F D L B, 9 each) ----------

const FACE_ORDER = ['U', 'R', 'F', 'D', 'L', 'B'];

// Index 0-8 of a sticker within its face, as cubejs lays faces out.
function faceIndex(face, [x, y, z]) {
  switch (face) {
    case 'U': return (z + 1) * 3 + (x + 1); // back row first, left to right
    case 'D': return (1 - z) * 3 + (x + 1); // front row first
    case 'F': return (1 - y) * 3 + (x + 1);
    case 'B': return (1 - y) * 3 + (1 - x);
    case 'R': return (1 - y) * 3 + (1 - z); // front column first
    case 'L': return (1 - y) * 3 + (z + 1); // back column first
    default: throw new Error(face);
  }
}

const NORMAL_FACE = { '0,1,0': 'U', '0,-1,0': 'D', '0,0,1': 'F', '0,0,-1': 'B', '1,0,0': 'R', '-1,0,0': 'L' };

/** 54-character facelet string of a sticker state (centres must be home). */
export function facelets(state) {
  const out = new Array(54);
  for (const s of state) {
    const face = NORMAL_FACE[s.n.join()];
    out[FACE_ORDER.indexOf(face) * 9 + faceIndex(face, s.p)] = s.c;
  }
  return out.join('');
}

// ---- target state ------------------------------------------------------------

// Algorithms that only affect the last layer, used to randomise it.
const LL_ALGS = [
  "R U R' U R U2 R'",
  "R U2 R' U' R U' R'",
  "F R U R' U' F'",
  "R U R' U' R' F R2 U' R' U' R U R' F'",
  "R U R' F' R U R' U' R' F R2 U' R'",
  "F R U' R' U' R U R' F' R U R' U' R' F R F'",
  "R2 U R U R' U' R' U' R' U R'",
  "R' U' R U' R' U2 R",
].map(parseAlg);
const U_TURNS = ['U', 'U2', "U'"].map(parseAlg);

const pick = (list) => list[Math.floor(Math.random() * list.length)];

function randomLastLayer() {
  const moves = [];
  const n = 4 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) moves.push(...pick(U_TURNS), ...pick(LL_ALGS));
  moves.push(...pick(U_TURNS));
  return moves;
}

/** Pieces that belong to the first two layers (cross, slots, the case's pair). */
const isF2LPiece = (s) => Number(s.id.split(',')[1]) <= 0;
const f2lSig = (state) => state.filter(isF2LPiece).map((s) => `${s.id}|${s.p}|${s.n}`).sort().join(';');

// `auf` (0-3) turns the top layer after the case is set up, so the pair is not
// lined up with its slot. The solver has to undo it with U turns before the case.
const AUF_TURN = ['', 'U', 'U2', "U'"].map(parseAlg);

/** Does `scramble` set up the displayed case, with the top layer turned by `auf`, on the first two layers? */
export function setsUpCase(item, scramble, auf = 0) {
  try {
    return f2lSig(applyAlg(solvedCube(), parseAlg(scramble)))
      === f2lSig(applyAlg(caseState(item), AUF_TURN[auf]));
  } catch {
    return false;
  }
}

function targetState(item, auf) {
  const setup = invertAlg(toFaceMoves(parseAlg(item.alg)));
  return applyAlg(applyAlg(applyAlg(solvedCube(), randomLastLayer()), setup), AUF_TURN[auf]);
}

// ---- worker ------------------------------------------------------------------

let worker = null;
let ready = null;
let nextId = 0;
const pending = new Map();

/** Start building the solver tables (a few seconds) ahead of first use. */
export function warmUp() {
  if (worker || typeof Worker === 'undefined') return ready;
  try {
    worker = new Worker(new URL('./scramble-worker.js', import.meta.url));
  } catch {
    worker = null;
    return null;
  }
  ready = new Promise((resolve) => {
    worker.addEventListener('message', (e) => {
      const m = e.data;
      if (m.type === 'ready') resolve(true);
      const p = pending.get(m.id);
      if (!p) return;
      pending.delete(m.id);
      if (m.type === 'solved') p.resolve(m.solution);
      else p.reject(new Error(m.message));
    });
    worker.addEventListener('error', () => resolve(false));
  });
  return ready;
}

function solve(faceletString) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker.postMessage({ id, facelets: faceletString });
  });
}

const withTimeout = (promise, ms) => Promise.race([
  promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
]);

/**
 * A random-state F2L scramble for `item` with the top layer turned by `auf`,
 * or null if the solver is unavailable (the caller then falls back to the
 * plain setup moves).
 */
export async function f2lScramble(item, { timeoutMs = 20000, auf = 0 } = {}) {
  try {
    if (!(await withTimeout(warmUp() ?? Promise.resolve(false), timeoutMs))) return null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const solution = await withTimeout(solve(facelets(targetState(item, auf))), timeoutMs);
      const scramble = algToString(simplify(invertAlg(parseAlg(solution))));
      if (setsUpCase(item, scramble, auf)) return scramble;
    }
  } catch {
    // fall through to null
  }
  return null;
}
