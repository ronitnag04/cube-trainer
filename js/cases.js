import {
  solvedCube, parseAlg, invertAlg, applyAlg, algToString, toFaceMoves, stickersSolved,
} from './cube.js';
import { F2L_CASES, F2L_GROUP_ORDER } from './data/f2l.js';
import { OLL_CASES, OLL_GROUP_ORDER } from './data/oll.js';
import { PLL_CASES, PLL_GROUP_ORDER } from './data/pll.js';
import { ANGLES } from './angles.js';

export const SETS = {
  f2l: { id: 'f2l', title: 'F2L', subtitle: '41 cases × 4 slots', groups: F2L_GROUP_ORDER },
  oll: { id: 'oll', title: 'OLL', subtitle: '57 cases', groups: OLL_GROUP_ORDER },
  pll: { id: 'pll', title: 'PLL', subtitle: '21 cases', groups: PLL_GROUP_ORDER },
};

/**
 * Canonical form for comparing algorithms: ( ) groupings, spacing and
 * "2'" vs "2" don't matter. Unparsable text is compared as written.
 */
export function normAlg(text) {
  try { return algToString(parseAlg(text)); } catch { return String(text).trim(); }
}
export const sameAlg = (a, b) => a != null && b != null && normAlg(a) === normAlg(b);

/** Consecutive turns of the same layer: [{ f, turns: [n, ...], n: total 0..3 }]. */
function layerRuns(moves) {
  const runs = [];
  for (const { f, n } of moves) {
    const last = runs.at(-1);
    if (last && last.f === f) { last.turns.push(n); last.n = (last.n + n) % 4; }
    else runs.push({ f, turns: [n], n: n % 4 });
  }
  return runs;
}

/** A natural way to write one run: a single move, or two quarter turns the same way (L L, L' L'). */
const naturalRun = (t) => t.length === 1 || (t.length === 2 && t[0] === t[1] && (t[0] === 1 || t[0] === 3));

/**
 * Whether `text` is a way of writing `base`. Brackets and spacing are free, and each run
 * of turns of one layer may be rewritten as long as it turns that layer by the same total
 * and is written naturally: a half turn as L2, L2', L L or L' L'; U' U' as U2 or U2'.
 * Runs must stay in the same order. A run written exactly as in `base` is always fine.
 * Unparsable text is never a grouping.
 */
export function isGroupingOf(text, base) {
  let a, b;
  try { a = layerRuns(parseAlg(text)); b = layerRuns(parseAlg(base)); } catch { return false; }
  return a.length === b.length && a.every((r, i) => r.f === b[i].f && r.n === b[i].n
    && (naturalRun(r.turns) || r.turns.join() === b[i].turns.join()));
}

/**
 * Splits off the turns an algorithm starts with that only line the cube up: U turns and
 * y rotations. `lead` + `rest` is always the original text. For OLL and PLL these are
 * not real moves (the cube can be in any U orientation, so you turn or rotate to match).
 */
export function leadingSetup(text) {
  const lead = /^(?:[\s(]*[Uy](?:2'|2|')?(?=[\s()]|$))+/.exec(text)?.[0] ?? '';
  return { lead, rest: text.slice(lead.length) };
}

/** Sets whose leading U / y turns are shown greyed out and not counted. */
export const hasSetupMoves = (set) => set === 'oll' || set === 'pll';

/** Algorithm metadata, shown when the alternates list is open. */
export function describe(alg, extra = {}, set = null) {
  const moves = parseAlg(alg);
  // OLL/PLL: leading U turns and y rotations are not counted as moves or rotations
  const lead = hasSetupMoves(set) ? parseAlg(leadingSetup(alg).lead) : [];
  const leadTurns = lead.filter((m) => m.f === 'U').length;
  const leadRotations = lead.filter((m) => m.f === 'y').length;
  return {
    alg,
    moves: moves.filter((m) => !'xyz'.includes(m.f)).length - leadTurns,
    rotations: moves.filter((m) => 'xyz'.includes(m.f)).length - leadRotations,
    wide: moves.filter((m) => 'du'.includes(m.f)).length,
    sources: [],
    votes: 0,
    ...extra,
  };
}

/**
 * A trainable item. F2L has one item per (case, slot) pair, each with its own
 * algorithm list, so any mix of cases and slots can be selected.
 * OLL and PLL have one item per case.
 */
function makeItem(set, c, angle) {
  const list = angle
    ? c.algs[angle].map((a) => describe(a.alg, { sources: a.sources, votes: a.votes }))
    : (c.algs ?? [c.alg]).map((a) => describe(a, { sources: ['SpeedCubeDB'] }, set));
  return {
    key: angle ? `f2l:${c.id}:${angle}` : `${set}:${c.id}`,
    set,
    caseId: c.id,
    angle: angle ?? null,
    name: angle ? `F2L ${c.id}` : set === 'oll' ? `OLL ${c.id}` : c.name,
    nickname: set === 'oll' ? c.name : null,
    group: c.group,
    alg: list[0].alg,
    algs: list,
  };
}

export const ITEMS = [
  ...F2L_CASES.flatMap((c) => ANGLES.map((a) => makeItem('f2l', c, a.id))),
  ...OLL_CASES.map((c) => makeItem('oll', c)),
  ...PLL_CASES.map((c) => makeItem('pll', c)),
];

export const ITEM_BY_KEY = Object.fromEntries(ITEMS.map((i) => [i.key, i]));

export const itemsInSet = (set) => ITEMS.filter((i) => i.set === set);

/** One representative item per case (F2L uses the front-right version). */
export const casesInSet = (set) => itemsInSet(set).filter((i) => !i.angle || i.angle === 'FR');

export const f2lKey = (caseId, angle) => `f2l:${caseId}:${angle}`;

// ---- states and scrambles --------------------------------------------------

const cache = new Map();

/**
 * Cube state the case is shown in: the inverse of the main algorithm on a
 * solved cube, with rotations folded out so white stays down and blue front.
 */
export function caseState(item) {
  if (!cache.has(item.key)) {
    cache.set(item.key, applyAlg(solvedCube(), invertAlg(toFaceMoves(parseAlg(item.alg)))));
  }
  return cache.get(item.key);
}

const AUF = ['', 'U', 'U2', "U'"];

/**
 * Face-turn scramble that sets up the case on a cube held white down, blue
 * front. `auf` (0-3) adds a random pre-adjustment of the top layer.
 */
export function scrambleFor(item, auf = 0) {
  // fold rotations out first (moves after a y are relative to the turned cube),
  // then invert, so the scramble matches caseState exactly
  const moves = invertAlg(toFaceMoves(parseAlg(item.alg)));
  const text = algToString(moves) + (AUF[auf] ? ` ${AUF[auf]}` : '');
  return algToString(toFaceMoves(parseAlg(text)));
}

export const aufMoves = (auf) => AUF[auf];

// ---- checking a user-entered algorithm -------------------------------------

/** Normal of the face currently holding the yellow (U-coloured) centre. */
function topNormal(state) {
  const c = state.find((s) => s.c === 'U' && Math.abs(s.p[0]) + Math.abs(s.p[1]) + Math.abs(s.p[2]) === 1);
  return c.n;
}
const inLayer = (s, n) => s.p[0] * n[0] + s.p[1] * n[1] + s.p[2] * n[2] === 1;

/**
 * F2L: first two layers solved. OLL: that plus the top face all yellow.
 * PLL: whole cube solved.
 */
export function goalReached(set, state) {
  if (set === 'pll') return stickersSolved(state);
  const n = topNormal(state);
  const f2l = stickersSolved(state, (s) => !inLayer(s, n));
  if (set === 'f2l') return f2l;
  const top = state.every((s) => !inLayer(s, n) || s.n.join() !== n.join() || s.c === 'U');
  return f2l && top;
}

/**
 * Does `algText` solve the case as displayed? A different starting top-layer
 * turn is accepted and prepended; PLL may also end with any U turn.
 * Returns { ok, message, alg } where `alg` is the text to save.
 */
export function checkAlg(item, algText) {
  let moves;
  try {
    moves = parseAlg(algText);
  } catch (e) {
    return { ok: false, message: e.message };
  }
  if (!moves.length) return { ok: false, message: 'Enter some moves.' };
  const finals = item.set === 'pll' ? AUF : [''];
  for (const pre of AUF) {
    // moves are applied in space, so rotations inside the alg behave as in the hand
    const after = applyAlg(caseState(item), [...parseAlg(pre), ...moves]);
    if (finals.some((t) => goalReached(item.set, applyAlg(after, parseAlg(t))))) {
      const what = item.set === 'oll' ? 'Orients the last layer' : 'Solves the case';
      const alg = pre ? `${pre} ${algText.trim()}` : algText.trim();
      return { ok: true, alg, message: pre ? `${what} after a ${pre} first, so ${pre} was added.` : `${what}.` };
    }
  }
  return { ok: false, message: 'That algorithm does not solve this case.' };
}
