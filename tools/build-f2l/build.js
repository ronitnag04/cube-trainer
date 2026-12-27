// Builds js/data/f2l.json from the raw sources by simulating every algorithm.
// Open tools/build-f2l/index.html through the local server; tools/build-f2l.ps1 runs it headless.
import {
  solvedCube, parseAlg, applyAlg, invertAlg, algToString, toFaceMoves, simplify, stickersSolved,
} from '../../js/cube.js';

const SLOTS = {
  FR: { corner: '1,-1,1', edge: '1,0,1', toFR: '' },
  FL: { corner: '-1,-1,1', edge: '-1,0,1', toFR: "y'" },
  BL: { corner: '-1,-1,-1', edge: '-1,0,-1', toFR: 'y2' },
  BR: { corner: '1,-1,-1', edge: '1,0,-1', toFR: 'y' },
};
const SLOT_IDS = Object.keys(SLOTS);

// Cube Journey's 41 rotationless front-right algorithms (https://cubejourney.com/algorithms/f2l)
const CUBEJOURNEY_FR = [
  "U2 R2 U2 R' U' R U' R2", "F' U2 F U F' U' F", "R U2 R' U' R U R'", "U2 F2 U2 F U F' U F2",
  "U R U2 R2 F R F'", "U2 R U R' F' U' F", "U2 R U R2 F R F'", "U' F' U2 F2 R' F' R",
  "R' U2 R2 U R2 U R", "U' F' U F", "U' R U' R' U R U R'", "R U' R' U2 F' U' F", "R U R'",
  "R2 U2 F R2 F' U2 R2", "U F' U F U' R U R'", "U F' U' F U F' U2 F", "F' U F U2 R U R'",
  "U F' U F U' F' U' F", "U R U' R'", "F U2 F2 U' F2 U' F'", "U R2 U2 F R' F' U2 R2",
  "U R U R' U2 F' U' F", "F2 U2 R' F2 R U2 F2", "F' U' F", "F' U2 F U2 R U R'",
  "U R U R' U' F' U' F", "U' R U' R2 F R F'", "U R' F R F2 U' F", "U F' U F R U R'",
  "R U2 R' F' U2 F", "R2 U R2 U R2 U2 R2", "R U' R' F' U2 F", "U R U R' U2 R U R'",
  "U F' U' F U' R U R'", "U F' U2 F U' F' U' F", "U' R U R' U F' U' F",
  "F' U F' U2 R' F2 R U2 F2", "F' U F U' F' U2 F2 R' F' R", "R U2 R' F2 U2 F U F' U F2",
  "R U' R' U R U2 R2 F R F'", "R U' R' U2 R U R' F' U' F",
];

const solved = solvedCube();
const U = ['', 'U', 'U2', "U'"].map(parseAlg);
const isRotation = (m) => 'xyz'.includes(m.f);

// The state an algorithm solves, in the fixed white-bottom/blue-front frame.
const stateFor = (moves) => applyAlg(solved, invertAlg(toFaceMoves(moves)));

// Which slot is the only unsolved F2L slot (cross and the other three intact)?
function slotOf(state) {
  const pieceIds = (s) => [s.corner, s.edge];
  const home = (st) => st.id.split(',').map(Number);
  const bottomTwo = (st) => home(st)[1] <= 0;
  const open = SLOT_IDS.filter((k) => !stickersSolved(state, (st) => pieceIds(SLOTS[k]).includes(st.id)));
  if (open.length !== 1) return null;
  const others = stickersSolved(state, (st) => bottomTwo(st) && !pieceIds(SLOTS[open[0]]).includes(st.id));
  return others ? open[0] : null;
}

// Signature of the pair pieces only.
function pairSig(state, slot) {
  const ids = [SLOTS[slot].corner, SLOTS[slot].edge];
  return state.filter((s) => ids.includes(s.id)).map((s) => `${s.c}@${s.p}/${s.n}`).sort().join(';');
}

function countTurns(moves) {
  return moves.filter((m) => !isRotation(m)).length;
}

// ---- reference states: FR setup from SpeedCubeDB, viewed from each slot ----

const [scdb, candidates] = await Promise.all([
  fetch('../sources/speedcubedb-f2l.json').then((r) => r.text()).then((t) => JSON.parse(t.replace(/^\uFEFF/, ''))),
  fetch('../sources/cubeskills-candidates.json').then((r) => r.text()).then((t) => JSON.parse(t.replace(/^\uFEFF/, ''))),
]);

const log = [];
const cases = scdb.map((c) => {
  const setup = parseAlg(c.setup);
  const refs = {};
  for (const k of SLOT_IDS) {
    refs[k] = refState(setup, k);
    if (slotOf(refs[k]) !== k) log.push(`F2L ${c.id}: reference for ${k} not a ${k} case`);
  }
  return { id: c.id, group: c.group, setup: c.setup, refs, algs: { FR: [], FL: [], BL: [], BR: [] } };
});

// The FR case as it appears in slot k: turn slot k to front-right, set up, turn back.
function refState(setup, k) {
  const rot = parseAlg(SLOTS[k].toFR);
  return applyAlg(solved, toFaceMoves([...rot, ...setup, ...invertAlg(rot)]));
}

// index: slot -> pairSig (after any AUF) -> { case, auf }
const index = Object.fromEntries(SLOT_IDS.map((k) => [k, new Map()]));
for (const c of cases) {
  for (const k of SLOT_IDS) {
    const ref = c.refs[k];
    for (let j = 0; j < 4; j++) {
      // ref · U^j has signature s  =>  an alg solving that state needs prefix U^j from ref
      const sig = pairSig(applyAlg(ref, U[j]), k);
      if (index[k].has(sig) && index[k].get(sig).case.id !== c.id) {
        log.push(`signature clash F2L ${c.id}/${index[k].get(sig).case.id} ${k}`);
      }
      if (!index[k].has(sig)) index[k].set(sig, { case: c, auf: j });
    }
  }
}

function classify(text) {
  let moves;
  try { moves = parseAlg(text); } catch { return null; }
  if (!moves.length) return null;
  const st = stateFor(moves);
  const slot = slotOf(st);
  if (!slot) return null;
  const hit = index[slot].get(pairSig(st, slot));
  if (!hit) return null;
  // from the reference state, U^auf reaches this alg's start state
  const full = hit.auf ? [...U[hit.auf], ...moves] : moves;
  const cleaned = mergeLeadingU(full);
  const display = withPrefix(text, hit.auf);
  if (algToString(simplify(parseAlg(display))) !== algToString(cleaned)) {
    log.push(`display mismatch: "${display}" vs "${algToString(cleaned)}"`);
  }
  return { slot, caseId: hit.case.id, moves: cleaned, display };
}

/**
 * The source's own text (keeping its ( ) groupings) with a needed pre-turn of
 * the top layer added. A plain leading U turn is merged rather than repeated.
 */
function withPrefix(text, auf) {
  const clean = text.trim().replace(/\s+/g, ' ').replace(/2'/g, '2');
  if (!auf) return clean;
  const tokens = clean.split(' ');
  const lead = /^U(2|')?$/.exec(tokens[0]);
  if (lead) {
    const n = (auf + (lead[1] === '2' ? 2 : lead[1] === "'" ? 3 : 1)) % 4;
    tokens.shift();
    if (n) tokens.unshift(['', 'U', 'U2', "U'"][n]);
    return tokens.join(' ');
  }
  return `${['', 'U', 'U2', "U'"][auf]} ${clean}`;
}

// Merge only adjacent identical faces (keeps the written structure otherwise).
function mergeLeadingU(moves) {
  return simplify(moves);
}

function add(c, slot, moves, source, votes, display) {
  const key = algToString(moves); // normalized: used only to spot duplicates
  const list = c.algs[slot];
  const existing = list.find((a) => a.key === key);
  if (existing) {
    if (!existing.sources.includes(source)) existing.sources.push(source);
    existing.votes = Math.max(existing.votes, votes);
    // prefer a source that shows how the moves are grouped
    if (!existing.alg.includes('(') && display.includes('(')) existing.alg = display;
    return;
  }
  list.push({
    key,
    alg: display,
    sources: [source],
    votes,
    rotations: moves.filter(isRotation).length,
    moves: countTurns(moves),
  });
}

// SpeedCubeDB: verify each listed alg really solves that case in that slot.
let scdbOk = 0;
for (const c of scdb) {
  const target = cases.find((x) => x.id === c.id);
  for (const k of SLOT_IDS) {
    const list = Array.isArray(c.slots[k]) ? c.slots[k] : c.slots[k] ? [c.slots[k]] : [];
    for (const a of list) {
      const r = classify(a.alg);
      if (!r) { log.push(`SpeedCubeDB F2L ${c.id} ${k}: not an F2L alg: ${a.alg}`); continue; }
      if (r.slot !== k || r.caseId !== c.id) {
        log.push(`SpeedCubeDB F2L ${c.id} ${k}: actually solves F2L ${r.caseId} ${r.slot}: ${a.alg}`);
      }
      add(cases.find((x) => x.id === r.caseId), r.slot, r.moves, 'SpeedCubeDB', a.votes, r.display);
      scdbOk++;
    }
  }
  void target;
}

// CubeSkills: classify each candidate line; try joining wrapped lines.
let csOk = 0;
const csFailed = [];
for (let i = 0; i < candidates.length; i++) {
  const c = candidates[i];
  let r = classify(c.text);
  const next = candidates[i + 1];
  if (!r && next && next.page === c.page && next.col === c.col) {
    r = classify(`${c.text} ${next.text}`);
    if (r) i++;
  }
  if (r) {
    add(cases.find((x) => x.id === r.caseId), r.slot, r.moves, 'CubeSkills', 0, r.display);
    csOk++;
  } else {
    csFailed.push(`p${c.page} ${c.text}`);
  }
}

// Cube Journey
let cjOk = 0;
for (const a of CUBEJOURNEY_FR) {
  const r = classify(a);
  if (!r) { log.push(`Cube Journey: not an F2L alg: ${a}`); continue; }
  add(cases.find((x) => x.id === r.caseId), r.slot, r.moves, 'Cube Journey', 0, r.display);
  cjOk++;
}

// Sort: most community votes, then no rotations, then fewest moves.
for (const c of cases) {
  for (const k of SLOT_IDS) {
    c.algs[k].sort((a, b) => b.votes - a.votes || (a.rotations > 0) - (b.rotations > 0) || a.moves - b.moves);
  }
}

const out = cases.map((c) => ({
  id: c.id,
  group: c.group,
  setup: c.setup,
  // drop the internal duplicate key; `alg` is the source's text with its ( ) groupings
  algs: Object.fromEntries(SLOT_IDS.map((k) => [k, c.algs[k].map(({ key, ...a }) => a)])),
}));

const summary = {
  speedcubedb: scdbOk,
  cubeskills: csOk,
  cubeskillsUnclassified: csFailed,
  cubejourney: cjOk,
  perSlot: Object.fromEntries(SLOT_IDS.map((k) => [k, out.reduce((n, c) => n + c.algs[k].length, 0)])),
  rotationlessPrimary: Object.fromEntries(SLOT_IDS.map((k) => [k, out.filter((c) => c.algs[k][0]?.rotations === 0).length])),
  emptySlots: out.flatMap((c) => SLOT_IDS.filter((k) => !c.algs[k].length).map((k) => `F2L ${c.id} ${k}`)),
  log,
};

document.getElementById('summary').textContent = JSON.stringify(summary, null, 2);
document.getElementById('out').textContent = JSON.stringify(out);
document.title = 'DONE';
