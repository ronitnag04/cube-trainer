// SVG case diagrams: a folded-out top view for F2L, a top view for OLL/PLL.
import { COLORS } from './cube.js';
import { ANGLES } from './angles.js';
import { caseState } from './cases.js';

const GREY = '#48484d';
const DARK = '#2c2c2e';

// ---- F2L: seen from above as held (white down, green front at the bottom) ---
// The U face sits in the middle; the four side faces fold out around it, top
// row nearest the U face. Rows get thinner further out to suggest depth.
const DEPTH = { 1: 0.8, 0: 0.7, '-1': 0.6 }; // row thickness by layer y
const GAP = 0.12;
const OFFSET = { 1: GAP, 0: GAP + 0.85, '-1': GAP + 1.6 }; // distance from U-face edge
const REACH = OFFSET[-1] + DEPTH[-1];

/** Rectangle [x, y, w, h] for a sticker at position p with outward normal n. */
function netRect(p, n) {
  const [x, y, z] = p;
  if (n[1] === 1) return [x + 1, z + 1, 1, 1];
  if (n[2] === 1) return [x + 1, 3 + OFFSET[y], 1, DEPTH[y]];
  if (n[2] === -1) return [x + 1, -OFFSET[y] - DEPTH[y], 1, DEPTH[y]];
  if (n[0] === 1) return [3 + OFFSET[y], z + 1, DEPTH[y], 1];
  if (n[0] === -1) return [-OFFSET[y] - DEPTH[y], z + 1, DEPTH[y], 1];
  return null; // D face is not drawn
}

const union = (a, b) => {
  const x = Math.min(a[0], b[0]);
  const y = Math.min(a[1], b[1]);
  return [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y];
};

export function f2lSvg(item) {
  const angle = ANGLES.find((a) => a.id === item.angle);
  const pair = [angle.corner.join(), angle.edge.join()];
  const state = caseState(item);
  const cells = [];
  for (const s of state) {
    const r = netRect(s.p, s.n);
    if (!r) continue;
    // Last-layer pieces are greyed out wherever they are (including inside the
    // empty slot), so only the pair and the solved F2L pieces show colour.
    const [hx, hy, hz] = s.id.split(',').map(Number);
    const isLastLayerPiece = hy === 1 && !(hx === 0 && hz === 0);
    const fill = isLastLayerPiece && !pair.includes(s.id) ? GREY : COLORS[s.c];
    const inset = 0.05;
    cells.push(`<rect x="${r[0] + inset}" y="${r[1] + inset}" width="${r[2] - 2 * inset}" height="${r[3] - 2 * inset}" rx="0.08" fill="${fill}"/>`);
  }

  // Outline the target slot on both side faces it touches.
  const [cx, , cz] = angle.corner;
  const sideX = union(netRect([cx, 0, cz], [cx, 0, 0]), netRect([cx, -1, cz], [cx, 0, 0]));
  const sideZ = union(netRect([cx, 0, cz], [0, 0, cz]), netRect([cx, -1, cz], [0, 0, cz]));
  const outline = [sideX, sideZ].map((r) =>
    `<rect x="${r[0] - 0.01}" y="${r[1] - 0.01}" width="${r[2] + 0.02}" height="${r[3] + 0.02}" rx="0.12" fill="none" stroke="#fff" stroke-width="0.07"/>`).join('');

  const pad = REACH + 0.08;
  return `<svg class="diagram" viewBox="${-pad} ${-pad} ${3 + 2 * pad} ${3 + 2 * pad}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${item.name} ${angle.label}, seen from above with the front at the bottom">
    <rect x="0" y="0" width="3" height="3" rx="0.12" fill="${DARK}"/>
    ${cells.join('')}
    ${outline}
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
