// Animated 3D cube for the notation page: a solved cube, held yellow up /
// blue front, playing one move on a loop. Same camera as the F2L diagrams.
import { COLORS, moveLayer } from './cube.js';

const TURN = (30 * Math.PI) / 180;
const TILT = (25 * Math.PI) / 180;
// unit vector pointing from the cube toward the viewer
const VIEW = [Math.sin(TURN) * Math.cos(TILT), Math.sin(TILT), Math.cos(TURN) * Math.cos(TILT)];

const project = ([x, y, z]) => {
  const sx = x * Math.cos(TURN) - z * Math.sin(TURN);
  const depth = x * Math.sin(TURN) + z * Math.cos(TURN);
  return [sx, depth * Math.sin(TILT) - y * Math.cos(TILT)];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Rodrigues rotation of v about unit axis k by angle t (right-handed).
function rotate(v, k, t) {
  const c = Math.cos(t);
  const s = Math.sin(t);
  const kv = dot(k, v);
  const cr = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
  return [0, 1, 2].map((i) => v[i] * c + cr[i] * s + k[i] * kv * (1 - c));
}

const FACES = [
  { n: [1, 0, 0], face: 'R', t: [[0, 1, 0], [0, 0, 1]] },
  { n: [-1, 0, 0], face: 'L', t: [[0, 1, 0], [0, 0, 1]] },
  { n: [0, 1, 0], face: 'U', t: [[1, 0, 0], [0, 0, 1]] },
  { n: [0, -1, 0], face: 'D', t: [[1, 0, 0], [0, 0, 1]] },
  { n: [0, 0, 1], face: 'F', t: [[1, 0, 0], [0, 1, 0]] },
  { n: [0, 0, -1], face: 'B', t: [[1, 0, 0], [0, 1, 0]] },
];

// Each cubie face as local corner points (relative to the cubie centre).
const CUBIES = [];
for (let x = -1; x <= 1; x++) {
  for (let y = -1; y <= 1; y++) {
    for (let z = -1; z <= 1; z++) {
      const p = [x, y, z];
      const faces = FACES.map(({ n, face, t: [t1, t2] }) => {
        const outer = dot(p, n) === 1;
        const corners = (s, lift) => [[1, 1], [1, -1], [-1, -1], [-1, 1]]
          .map(([a, b]) => [0, 1, 2].map((i) => p[i] + (0.5 + lift) * n[i] + s * (a * t1[i] + b * t2[i])));
        return { n, body: corners(0.5, 0), sticker: outer ? corners(0.42, 0.002) : null, color: COLORS[face] };
      });
      CUBIES.push({ p, faces });
    }
  }
}

const pts = (list) => list.map((q) => project(q)).map(([a, b]) => `${a.toFixed(3)},${b.toFixed(3)}`).join(' ');

/** SVG markup of the cube with the move layer turned by `angle` radians. */
function frame(move, angle) {
  const { axis, contains } = moveLayer(move);
  const polys = [];
  for (const c of CUBIES) {
    const turning = contains(c.p);
    const tf = (v) => (turning ? rotate(v, axis, angle) : v);
    for (const f of c.faces) {
      const n = tf(f.n);
      if (dot(n, VIEW) <= 1e-6) continue; // back-facing
      const body = f.body.map(tf);
      const centre = body.reduce((s, q) => s.map((v, i) => v + q[i] / 4), [0, 0, 0]);
      polys.push({ depth: dot(centre, VIEW), body, sticker: f.sticker?.map(tf), color: f.color });
    }
  }
  polys.sort((a, b) => a.depth - b.depth);
  return polys.map((q) => `<polygon points="${pts(q.body)}" fill="#111" stroke="#111" stroke-width="0.04" stroke-linejoin="round"/>${
    q.sticker ? `<polygon points="${pts(q.sticker)}" fill="${q.color}"/>` : ''}`).join('');
}

// Viewbox that fits the cube at any turn angle.
const VB = '-2.55 -2.75 5.1 5.3';

/** Quarter turns for a variant: '' clockwise, "'" counter-clockwise, '2' half turn. */
const TURNS = { '': 1, "'": -1, 2: 2 };

/**
 * Mount a looping animation of `move` + `variant` into `el`.
 * Returns { setVariant, start, stop }.
 */
export function animateMove(el, move, variant = '') {
  el.innerHTML = `<svg class="anim" viewBox="${VB}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${move}${variant} animation"><g>${frame(move, 0)}</g></svg>`;
  const g = el.querySelector('g');
  let turns = TURNS[variant];
  let raf = null;
  let t0 = 0;
  const HOLD = 500;
  const tick = (now) => {
    if (!t0) t0 = now;
    const spin = 550 * Math.abs(turns);
    const cycle = HOLD + spin + HOLD + 250;
    const t = (now - t0) % cycle;
    let k = 0;
    if (t < HOLD) k = 0;
    else if (t < HOLD + spin) {
      const u = (t - HOLD) / spin;
      k = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u); // ease in-out
    } else k = 1;
    // clockwise as seen from the face = negative right-handed rotation about the outward axis
    g.innerHTML = frame(move, -k * turns * (Math.PI / 2));
    g.setAttribute('opacity', t > HOLD + spin + HOLD ? '0.35' : '1');
    raf = requestAnimationFrame(tick);
  };
  return {
    setVariant(v) { turns = TURNS[v]; t0 = 0; },
    start() { if (!raf) { t0 = 0; raf = requestAnimationFrame(tick); } },
    stop() { cancelAnimationFrame(raf); raf = null; g.innerHTML = frame(move, 0); g.setAttribute('opacity', '1'); },
    /** Freeze at fraction k (0..1) of the move, e.g. for previews and tests. */
    pose(k) { cancelAnimationFrame(raf); raf = null; g.innerHTML = frame(move, -k * turns * (Math.PI / 2)); },
  };
}
