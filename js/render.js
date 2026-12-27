// SVG case diagrams: an isometric cube for F2L, a top view for OLL/PLL.
import { COLORS, applyAlg, parseAlg } from './cube.js';
import { ANGLES } from './angles.js';
import { caseState } from './cases.js';

const GREY = '#48484d';
const DARK = '#2c2c2e';

// Turn the cube so the target slot faces front-right in the picture.
const VIEW_TURN = { FR: '', FL: "y'", BR: 'y', BL: 'y2' };

const iso = ([x, y, z]) => [(x - z) * 0.866, (x + z) * 0.5 - y];

function quad(c, t1, t2, s) {
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]]
    .map(([a, b]) => iso([0, 1, 2].map((i) => c[i] + s * (a * t1[i] + b * t2[i]))))
    .map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(' ');
}

const tangents = (n) => {
  if (n[1]) return [[1, 0, 0], [0, 0, 1]];
  if (n[0]) return [[0, 1, 0], [0, 0, 1]];
  return [[1, 0, 0], [0, 1, 0]];
};

export function f2lSvg(item) {
  const angle = ANGLES.find((a) => a.id === item.angle);
  const pair = [angle.corner.join(), angle.edge.join()];
  let state = caseState(item);
  if (VIEW_TURN[item.angle]) state = applyAlg(state, parseAlg(VIEW_TURN[item.angle]));
  const polys = [];
  for (const s of state) {
    const visible = s.n[0] === 1 || s.n[1] === 1 || s.n[2] === 1;
    if (!visible) continue;
    // Last-layer pieces are greyed out wherever they are (including inside the
    // empty slot), so only the pair and the solved F2L pieces show colour.
    const [hx, hy, hz] = s.id.split(',').map(Number);
    const isLastLayerPiece = hy === 1 && !(hx === 0 && hz === 0);
    const fill = isLastLayerPiece && !pair.includes(s.id) ? GREY : COLORS[s.c];
    const c = s.p.map((v, i) => v + 0.5 * s.n[i]);
    const [t1, t2] = tangents(s.n);
    polys.push(`<polygon points="${quad(c, t1, t2, 0.44)}" fill="${fill}"/>`);
  }
  const body = quad([0, 1.5, 0], [1, 0, 0], [0, 0, 1], 1.5); // top outline
  return `<svg class="diagram" viewBox="-2.75 -3.2 5.5 6.4" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${item.name} ${angle.label}">
    <polygon points="${body}" fill="#111"/>
    <polygon points="${quad([0, 0, 1.5], [1, 0, 0], [0, 1, 0], 1.5)}" fill="#111"/>
    <polygon points="${quad([1.5, 0, 0], [0, 1, 0], [0, 0, 1], 1.5)}" fill="#111"/>
    ${polys.join('')}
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
