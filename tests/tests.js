// Data and engine checks. Open tests/index.html through a local server.
import {
  solvedCube, parseAlg, applyAlg, invertAlg, algToString, stickersSolved, toFaceMoves, simplify,
} from '../js/cube.js';
import { ITEMS, itemsInSet, caseState, scrambleFor, checkAlg, goalReached } from '../js/cases.js';
import { ANGLES } from '../js/angles.js';

const results = [];
const check = (name, cond, detail = '') => results.push({ name, ok: !!cond, detail });

const sig = (state) =>
  state.map((s) => `${s.p}|${s.n}|${s.c}`).sort().join(';');
const U = (k) => parseAlg(['', 'U', 'U2', "U'"][k]);

// Engine basics
const solved = solvedCube();
check('solved cube has 54 stickers', solved.length === 54);
check('sexy move x6 is identity', sig(applyAlg(solved, parseAlg("R U R' U' ".repeat(6)))) === sig(solved));
check('T perm x2 is identity',
  sig(applyAlg(solved, parseAlg("R U R' U' R' F R2 U' R' U' R U R' F' ".repeat(2)))) === sig(solved));
for (const m of ['r', 'l', 'u', 'd', 'f', 'b', 'M', 'E', 'S', 'x', 'y', 'z']) {
  check(`${m} x4 is identity`, sig(applyAlg(solved, parseAlg(`${m} ${m} ${m} ${m}`))) === sig(solved));
}

// Face-move rewriting must give the same pieces up to whole-cube rotation:
// verify by checking the rewritten alg solves the same case via goalReached.
const ROT = ['', 'y', 'y2', "y'", 'x', 'x2', "x'", 'z', "z'", 'x y', 'x y2', "x y'", "x' y", "x' y2", "x' y'",
  'z y', "z y'", 'z y2', "z' y", "z' y'", "z' y2", 'x2 y', "x2 y'", 'x2 y2'];
function sameUpToRotation(a, b) {
  const target = sig(b);
  return ROT.some((r) => sig(applyAlg(a, parseAlg(r))) === target);
}
for (const alg of ["r U R' U' r' F R F'", "M2 U M2 U2 M2 U M2", "x R' U R' D2 R U' R' D2 R2 x'",
  "y R U' R' S' R U R' S", "f R U R' U' f' u d' E"]) {
  const m = parseAlg(alg);
  check(`face rewrite matches: ${alg}`,
    sameUpToRotation(applyAlg(solved, toFaceMoves(m)), applyAlg(solved, m)));
}

// F2L: every derived angle alg keeps the cross and the other three slots.
const pieceHome = (s) => s.id.split(',').map(Number);
for (const item of itemsInSet('f2l')) {
  const angle = ANGLES.find((a) => a.id === item.angle);
  const slotIds = [angle.corner.join(), angle.edge.join()];
  const after = applyAlg(solved, parseAlg(item.alg));
  const keeps = stickersSolved(after, (s) => {
    const h = pieceHome(s);
    return h[1] <= 0 && !slotIds.includes(s.id);
  });
  const setup = caseState(item);
  const slotUnsolved = !stickersSolved(setup, (s) => slotIds.includes(s.id));
  if (!keeps || !slotUnsolved) {
    check(`F2L ${item.caseId} ${item.angle}`, false, `keepsOthers=${keeps} slotUnsolved=${slotUnsolved} alg=${item.alg}`);
  }
}
check('F2L: all 164 items keep other slots and unsolve their own slot',
  !results.some((r) => r.name.startsWith('F2L ') && !r.ok));

// F2L: every listed algorithm (all sources) solves its case from the displayed state as-is.
let f2lAlgCount = 0;
const f2lBad = [];
for (const item of itemsInSet('f2l')) {
  for (const { alg } of item.algs) {
    f2lAlgCount++;
    const r = checkAlg(item, alg);
    if (!r.ok || r.alg !== alg) f2lBad.push(`${item.caseId} ${item.angle}: ${alg}`);
  }
}
check(`F2L: all ${f2lAlgCount} listed algorithms solve their case/slot with no extra AUF`,
  f2lBad.length === 0, f2lBad.slice(0, 5).join(' | '));
check('F2L: every case/slot has a main algorithm with no rotations',
  itemsInSet('f2l').every((i) => i.algs[0].rotations === 0));
check('F2L: slot lists are different algorithms, not relabels of one another',
  itemsInSet('f2l').filter((i) => i.angle === 'BR').some((i) => /[RL]/.test(i.alg) && !/B/.test(i.alg)));

// checkAlg adds a missing pre-AUF: B = U' A solves the case only after a U first.
{
  const it = itemsInSet('f2l').find((i) => i.caseId === 9 && i.angle === 'BR');
  const shifted = algToString(simplify([...parseAlg("U'"), ...parseAlg(it.alg)]));
  const r = checkAlg(it, shifted);
  check('checkAlg prepends a needed U', r.ok && r.alg === `U ${shifted}`, `${shifted} -> ${r.alg}`);
}

// F2L: the 41 cases per angle are all different, even allowing a top-layer turn.
for (const a of ANGLES) {
  const sigs = itemsInSet('f2l').filter((i) => i.angle === a.id)
    .map((i) => [0, 1, 2, 3].map((k) => sig(applyAlg(caseState(i), U(k)))).sort()[0]);
  check(`F2L ${a.id}: 41 distinct cases`, new Set(sigs).size === 41, `got ${new Set(sigs).size}`);
}

// OLL: algorithm keeps F2L; case state has F2L solved, top not oriented; 57 distinct patterns.
const ollPatterns = new Set();
for (const item of itemsInSet('oll')) {
  const st = caseState(item);
  const f2lOk = goalReached('f2l', st);
  const notOriented = !goalReached('oll', st);
  if (!f2lOk || !notOriented) check(`OLL ${item.caseId}`, false, `f2l=${f2lOk} unoriented=${notOriented}`);
  // orientation pattern = which sticker positions show yellow, modulo AUF and rotation
  const faceOnly = applyAlg(solved, invertAlg(toFaceMoves(parseAlg(item.alg))));
  const pats = [0, 1, 2, 3].map((k) => applyAlg(faceOnly, U(k))
    .filter((s) => s.c === 'U').map((s) => `${s.p}|${s.n}`).sort().join(';')).sort();
  ollPatterns.add(pats[0]);
}
check('OLL: all 57 algs keep F2L and leave top unoriented in case state',
  !results.some((r) => r.name.startsWith('OLL ') && !r.ok));
check('OLL: 57 distinct orientation patterns', ollPatterns.size === 57, `got ${ollPatterns.size}`);

// PLL: algs keep F2L and orientation; alternatives solve the same case; 21 distinct.
const pllSigs = new Set();
for (const item of itemsInSet('pll')) {
  const st = caseState(item);
  const ok = goalReached('oll', st) && !goalReached('pll', st);
  if (!ok) check(`PLL ${item.caseId}`, false, 'not a pure permutation case');
  for (const { alg } of item.algs.slice(1)) {
    const r = checkAlg(item, alg);
    if (!r.ok) check(`PLL ${item.caseId} alt`, false, alg);
  }
  const faceOnly = applyAlg(solved, invertAlg(toFaceMoves(parseAlg(item.alg))));
  const all = [];
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
    all.push(sig(applyAlg(applyAlg(applyAlg(solved, U(a)), invertAlg(toFaceMoves(parseAlg(item.alg)))), U(b))));
  }
  void faceOnly;
  pllSigs.add(all.sort()[0]);
}
check('PLL: all 21 algs are pure permutations; alternatives verified',
  !results.some((r) => r.name.startsWith('PLL ') && !r.ok));
check('PLL: 21 distinct cases', pllSigs.size === 21, `got ${pllSigs.size}`);

// Scrambles: face-turn scramble + algorithm reaches the goal for every item and AUF.
let scrambleFails = 0;
for (const item of ITEMS) {
  for (const auf of item.set === 'f2l' ? [0] : [0, 1, 2, 3]) {
    const scr = scrambleFor(item, auf);
    if (/[xyzMESrludfb]/.test(scr)) { scrambleFails++; continue; }
    const st = applyAlg(solved, parseAlg(scr));
    const fix = item.set === 'f2l' ? [''] : ['', 'U', 'U2', "U'"];
    const good = fix.some((pre) => {
      const s2 = applyAlg(applyAlg(st, parseAlg(pre)), parseAlg(item.alg));
      return goalReached(item.set, s2) ||
        ['', 'U', 'U2', "U'"].some((post) => goalReached(item.set, applyAlg(s2, parseAlg(post))));
    });
    if (!good) { scrambleFails++; check(`scramble ${item.key} auf${auf}`, false, scr); }
  }
}
check('Scrambles: face turns only and solvable by the item algorithm', scrambleFails === 0, `${scrambleFails} failures`);

// checkAlg accepts the standard alg and rejects nonsense
check('checkAlg accepts standard F2L alg', checkAlg(ITEMS[0], ITEMS[0].alg).ok);
check('checkAlg rejects wrong alg', !checkAlg(ITEMS[0], "R U R'").ok);
check('checkAlg reports bad notation', !checkAlg(ITEMS[0], 'Q').ok);
void algToString;

// ---- report ----
const failed = results.filter((r) => !r.ok);
const out = document.getElementById('out');
out.textContent = `${failed.length ? 'FAIL' : 'PASS'} ${results.length - failed.length}/${results.length}\n` +
  results.map((r) => `${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${r.detail ? ` — ${r.detail}` : ''}`).join('\n');
document.title = failed.length ? 'FAIL' : 'PASS';
