// Sticker-based 3x3 cube simulator.
// Coordinates: x = right, y = up, z = front (toward the viewer).
// Each sticker has a position p (cubie coords in -1..1), an outward normal n,
// a colour letter c (the face it started on) and the id of its cubie.

export const COLORS = {
  // Standard scheme held yellow up, blue front: red right, orange left, green back.
  // The front-right corner is yellow-blue-red.
  U: '#ffd500', D: '#ffffff', F: '#0046ad', B: '#009b48', R: '#b71234', L: '#ff5800',
};

const NORMALS = {
  U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0],
};

// For every move letter: axis of a clockwise turn (right-handed, -90deg about it)
// and which stickers it carries.
const DEFS = {
  U: { a: NORMALS.U, in: (p) => p[1] === 1 },
  D: { a: NORMALS.D, in: (p) => p[1] === -1 },
  R: { a: NORMALS.R, in: (p) => p[0] === 1 },
  L: { a: NORMALS.L, in: (p) => p[0] === -1 },
  F: { a: NORMALS.F, in: (p) => p[2] === 1 },
  B: { a: NORMALS.B, in: (p) => p[2] === -1 },
  u: { a: NORMALS.U, in: (p) => p[1] >= 0 },
  d: { a: NORMALS.D, in: (p) => p[1] <= 0 },
  r: { a: NORMALS.R, in: (p) => p[0] >= 0 },
  l: { a: NORMALS.L, in: (p) => p[0] <= 0 },
  f: { a: NORMALS.F, in: (p) => p[2] >= 0 },
  b: { a: NORMALS.B, in: (p) => p[2] <= 0 },
  M: { a: NORMALS.L, in: (p) => p[0] === 0 },
  E: { a: NORMALS.D, in: (p) => p[1] === 0 },
  S: { a: NORMALS.F, in: (p) => p[2] === 0 },
  x: { a: NORMALS.R, in: () => true },
  y: { a: NORMALS.U, in: () => true },
  z: { a: NORMALS.F, in: () => true },
};

const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const fix = (v) => v.map((n) => (n === 0 ? 0 : n)); // avoid -0

// One right-handed quarter turn of v about the unit axis a.
function quarter(v, a) {
  const c = cross(a, v);
  const d = dot(a, v);
  return fix([c[0] + a[0] * d, c[1] + a[1] * d, c[2] + a[2] * d]);
}

/** Axis (outward, clockwise looks like -90° about it) and layer test for a move letter. */
export function moveLayer(f) {
  const def = DEFS[f];
  if (!def) throw new Error(`Unknown move ${f}`);
  return { axis: def.a, contains: def.in };
}

export function solvedCube() {
  const out = [];
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const id = `${x},${y},${z}`;
        for (const [face, n] of Object.entries(NORMALS)) {
          const on = n[0] * x + n[1] * y + n[2] * z === 1;
          if (on) out.push({ p: [x, y, z], n: [...n], c: face, id });
        }
      }
    }
  }
  return out;
}

// ---- move parsing / manipulation -------------------------------------------

// A move is { f: 'R', n: 1|2|3 } where n counts clockwise quarter turns.
export function parseAlg(text) {
  const clean = text.replace(/[()\[\]]/g, ' ').trim();
  if (!clean) return [];
  return clean.split(/\s+/).map((tok) => {
    const m = /^([URFDLBurfdlbMESxyz])(w?)(\d*)('?)$/.exec(tok.replace(/2'/, "2"));
    if (!m) throw new Error(`Bad move "${tok}" in "${text}"`);
    let f = m[1];
    if (m[2] === 'w') f = f.toLowerCase();
    let n = m[3] === '' ? 1 : Number(m[3]) % 4;
    if (m[4]) n = (4 - n) % 4;
    if (n === 0) n = 4; // "R4" style, treated as a full turn (no-op)
    return { f, n };
  });
}

export function algToString(moves) {
  return moves
    .map(({ f, n }) => f + (n === 2 ? '2' : n === 3 ? "'" : n === 4 ? '4' : ''))
    .join(' ');
}

export function invertAlg(moves) {
  return [...moves].reverse().map(({ f, n }) => ({ f, n: n === 2 ? 2 : 4 - n }));
}

export function applyMove(state, { f, n }) {
  const def = DEFS[f];
  if (!def) throw new Error(`Unknown move ${f}`);
  return state.map((s) => {
    if (!def.in(s.p)) return s;
    let p = s.p;
    let nn = s.n;
    for (let i = 0; i < n; i++) {
      // clockwise = three right-handed quarters about the outward axis
      for (let k = 0; k < 3; k++) {
        p = quarter(p, def.a);
        nn = quarter(nn, def.a);
      }
    }
    return { ...s, p, n: nn };
  });
}

export function applyAlg(state, moves) {
  return moves.reduce(applyMove, state);
}

// ---- face-turn-only rewriting (for scrambles) ------------------------------

// Wide and slice moves expressed as an outer face move plus a rotation.
const EXPAND = {
  r: [['L', 1], ['x', 1]], l: [['R', 1], ['x', 3]],
  u: [['D', 1], ['y', 1]], d: [['U', 1], ['y', 3]],
  f: [['B', 1], ['z', 1]], b: [['F', 1], ['z', 3]],
  M: [['R', 1], ['L', 3], ['x', 3]],
  E: [['U', 1], ['D', 3], ['y', 3]],
  S: [['F', 3], ['B', 1], ['z', 1]],
};

function labelOf(v) {
  for (const [face, n] of Object.entries(NORMALS)) {
    if (n[0] === v[0] && n[1] === v[1] && n[2] === v[2]) return face;
  }
  throw new Error('bad normal');
}

/**
 * Rewrite moves as U/D/F/B/R/L turns only, in the frame where the centres
 * never move. The result reaches the same state up to a whole-cube rotation.
 */
export function toFaceMoves(moves) {
  // map[label] = which original face is currently sitting at `label`
  let map = { U: 'U', D: 'D', F: 'F', B: 'B', R: 'R', L: 'L' };
  const out = [];
  const step = (f, n) => {
    if ('xyz'.includes(f)) {
      const axis = DEFS[f].a;
      const next = {};
      for (const label of Object.keys(map)) {
        // A clockwise rotation moves whatever was at label-rotated-back here.
        let v = NORMALS[label];
        for (let i = 0; i < n % 4; i++) v = quarter(v, axis);
        next[label] = map[labelOf(v)];
      }
      map = next;
    } else if (n % 4) {
      out.push({ f: map[f], n: n % 4 });
    }
  };
  for (const { f, n } of moves) {
    if (EXPAND[f]) for (const [g, k] of EXPAND[f]) step(g, (k * n) % 4);
    else step(f, n);
  }
  return simplify(out);
}

/** Merge consecutive turns of the same face and drop cancellations. */
export function simplify(moves) {
  const out = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (last && last.f === m.f) {
      const n = (last.n + m.n) % 4;
      out.pop();
      if (n) out.push({ f: m.f, n });
    } else {
      out.push({ ...m });
    }
  }
  return out;
}

// ---- alg transforms (used to derive the four F2L slot angles) --------------

const MIRROR = { R: 'L', L: 'R' };

export function mirrorAlg(moves) {
  return moves.map(({ f, n }) => {
    const up = f.toUpperCase();
    if ('MESxyz'.includes(f)) throw new Error(`Cannot mirror ${f}`);
    const swapped = MIRROR[up] ?? up;
    const letter = f === up ? swapped : swapped.toLowerCase();
    return { f: letter, n: n === 2 ? 2 : 4 - n };
  });
}

export function relabelAlg(moves, map) {
  return moves.map(({ f, n }) => {
    const up = f.toUpperCase();
    if ('MESxyz'.includes(f)) throw new Error(`Cannot relabel ${f}`);
    const to = map[up] ?? up;
    return { f: f === up ? to : to.toLowerCase(), n };
  });
}

// ---- state queries ---------------------------------------------------------

// The face a sticker is currently on.
export function faceOf(s) {
  for (const [face, n] of Object.entries(NORMALS)) {
    if (n[0] === s.n[0] && n[1] === s.n[1] && n[2] === s.n[2]) return face;
  }
  return null;
}

// Colour currently showing at each centre.
export function centreColours(state) {
  const out = {};
  for (const s of state) {
    if (Math.abs(s.p[0]) + Math.abs(s.p[1]) + Math.abs(s.p[2]) === 1) out[faceOf(s)] = s.c;
  }
  return out;
}

// True when every sticker whose predicate passes sits on a face whose centre
// shares its colour.
export function stickersSolved(state, pred = () => true) {
  const centres = centreColours(state);
  return state.every((s) => !pred(s) || centres[faceOf(s)] === s.c);
}
