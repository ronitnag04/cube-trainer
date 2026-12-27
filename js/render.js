// SVG case diagrams: a 3D cube for F2L, a top view for OLL/PLL.
import { COLORS } from './cube.js';
import { ANGLES } from './angles.js';
import { caseState } from './cases.js';

const GREY = '#48484d';
const DARK = '#2c2c2e';

// ---- F2L: 3D cube as held (white down, green front), seen from front-right --
// The camera is turned 30° from straight-on toward the right face, so the
// front shows more than the right, and tilted 25° down onto the top face.
const TURN = (30 * Math.PI) / 180;
const TILT = (25 * Math.PI) / 180;

function project([x, y, z]) {
  const sx = x * Math.cos(TURN) - z * Math.sin(TURN);
  const depth = x * Math.sin(TURN) + z * Math.cos(TURN);
  return [sx, depth * Math.sin(TILT) - y * Math.cos(TILT)];
}

const VISIBLE = ['1,0,0', '0,1,0', '0,0,1']; // right, top, front

const tangents = (n) => {
  if (n[1]) return [[1, 0, 0], [0, 0, 1]];
  if (n[0]) return [[0, 1, 0], [0, 0, 1]];
  return [[1, 0, 0], [0, 1, 0]];
};

/** Projected corners of a square centred on c, spanned by t1/t2, half-size s. */
function square(c, [t1, t2], s) {
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]]
    .map(([a, b]) => project([0, 1, 2].map((i) => c[i] + s * (a * t1[i] + b * t2[i]))));
}

const points = (pts) => pts.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(' ');

export function f2lSvg(item) {
  const angle = ANGLES.find((a) => a.id === item.angle);
  const pair = [angle.corner.join(), angle.edge.join()];
  const body = VISIBLE.map((f) => {
    const n = f.split(',').map(Number);
    return square(n.map((v) => v * 1.5), tangents(n), 1.5);
  });
  const stickers = [];
  for (const s of caseState(item)) {
    if (!VISIBLE.includes(s.n.join())) continue;
    // Last-layer pieces are greyed out wherever they are (including inside the
    // empty slot), so only the pair and the solved F2L pieces show colour.
    const [hx, hy, hz] = s.id.split(',').map(Number);
    const isLastLayerPiece = hy === 1 && !(hx === 0 && hz === 0);
    const fill = isLastLayerPiece && !pair.includes(s.id) ? GREY : COLORS[s.c];
    const centre = s.p.map((v, i) => v + 0.5 * s.n[i]);
    stickers.push(`<polygon points="${points(square(centre, tangents(s.n), 0.44))}" fill="${fill}"/>`);
  }
  const all = body.flat();
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const pad = 0.12;
  const vb = [Math.min(...xs) - pad, Math.min(...ys) - pad,
    Math.max(...xs) - Math.min(...xs) + 2 * pad, Math.max(...ys) - Math.min(...ys) + 2 * pad];
  return `<svg class="diagram" viewBox="${vb.map((v) => v.toFixed(3)).join(' ')}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${item.name} ${angle.label}">
    ${body.map((q) => `<polygon points="${points(q)}" fill="#111" stroke="#111" stroke-width="0.08" stroke-linejoin="round"/>`).join('')}
    ${stickers.join('')}
  </svg>`;
}

export function topSvg(item) {
  const state = caseState(item);
  const oll = item.set === 'oll';
  const fillFor = (s) => (oll ? (s.c === 'U' ? COLORS.U : GREY) : COLORS[s.c]);
  const cells = [];
  const strip = 0.32;
  const gap = 0.06;
  for (const s of state) {
    if (s.p[1] !== 1) continue;
    const [x, , z] = s.p;
    const col = x + 1;
    const row = z + 1;
    let r;
    if (s.n[1] === 1) r = [col, row, 1, 1];
    else if (s.n[2] === 1) r = [col, 3 + gap, 1, strip];
    else if (s.n[2] === -1) r = [col, -strip - gap, 1, strip];
    else if (s.n[0] === 1) r = [3 + gap, row, strip, 1];
    else if (s.n[0] === -1) r = [-strip - gap, row, strip, 1];
    if (!r) continue;
    const inset = 0.05;
    cells.push(`<rect x="${r[0] + inset}" y="${r[1] + inset}" width="${r[2] - 2 * inset}" height="${r[3] - 2 * inset}" rx="0.08" fill="${fillFor(s)}"/>`);
  }
  const pad = strip + gap + 0.1;
  return `<svg class="diagram" viewBox="${-pad} ${-pad} ${3 + 2 * pad} ${3 + 2 * pad}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${item.name}">
    <rect x="0" y="0" width="3" height="3" rx="0.12" fill="${DARK}"/>
    ${cells.join('')}
  </svg>`;
}

export const diagram = (item) => (item.set === 'f2l' ? f2lSvg(item) : topSvg(item));
