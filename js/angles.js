// The four F2L slots, viewed with white on the bottom and green in front.
// Each slot has its own algorithm list in js/data/f2l.js (nothing is derived).
export const ANGLES = [
  { id: 'FR', label: 'Front Right', corner: [1, -1, 1], edge: [1, 0, 1] },
  { id: 'FL', label: 'Front Left', corner: [-1, -1, 1], edge: [-1, 0, 1] },
  { id: 'BR', label: 'Back Right', corner: [1, -1, -1], edge: [1, 0, -1] },
  { id: 'BL', label: 'Back Left', corner: [-1, -1, -1], edge: [-1, 0, -1] },
];
