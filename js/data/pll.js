// 21 PLL cases. Algorithms: https://www.speedcubedb.com/a/3x3/PLL
// SpeedCubeDB's standard alg is written with its ( ) groupings; the others are
// listed alternatives.

export const PLL_GROUP_ORDER = ['Edges only', 'Corners only', 'Adjacent corner swap', 'Diagonal corner swap'];

export const PLL_CASES = [
  { id: 'Ua', group: 'Edges only', algs: ["y2 (M2 U M) U2 (M' U M2)", "y2 R U' R U R U R U' R' U' R2"] },
  { id: 'Ub', group: 'Edges only', algs: ["y2 (M2 U' M) U2 (M' U' M2)", "y2 R2 U R U R' U' R' U' R' U R'"] },
  { id: 'H', group: 'Edges only', algs: ["M2 U M2 U2 M2 U M2", "(M2 U' M2) U2 (M2 U' M2)"] },
  { id: 'Z', group: 'Edges only', algs: ["M' U' M2 U' M2 U' M' U2 M2", "(M2 U) (M2 U) (M' U2) M2 (U2 M')"] },
  { id: 'Aa', group: 'Corners only', algs: ["x (R' U R') D2 (R U' R') D2 R2 x'", "l' U R' D2 R U' R' D2 R2 x'"] },
  { id: 'Ab', group: 'Corners only', algs: ["x R2 D2 (R U R') D2 (R U' R) x'", "R' B' R U' R D R' U R D' R2 B R"] },
  { id: 'E', group: 'Corners only', algs: ["y x' (R U' R' D) (R U R' D') (R U R' D) (R U' R' D') x", "y R' U' R' D' R U' R' D R U R' D' R U R' D R2"] },
  { id: 'T', group: 'Adjacent corner swap', algs: ["(R U R' U') (R' F R2) (U' R' U') (R U R' F')"] },
  { id: 'F', group: 'Adjacent corner swap', algs: ["y (R' U' F') (R U R' U') R' F R2 (U' R' U') (R U R' U) R", "R' U R U' R2 F' U' F U R F R' F' R2"] },
  { id: 'Ja', group: 'Adjacent corner swap', algs: ["y (R' U L') U2 (R U' R') U2 R L", "L' U' L F L' U' L U L F' L2 U L"] },
  { id: 'Jb', group: 'Adjacent corner swap', algs: ["(R U R' F') (R U R' U') R' F R2 U' R'", "R U2 R' U' R U2 L' U R' U' L"] },
  { id: 'Ra', group: 'Adjacent corner swap', algs: ["y (R U' R' U') (R U R D) (R' U' R D') (R' U2 R')", "y R U R' F' R U2 R' U2 R' F R U R U2 R'"] },
  { id: 'Rb', group: 'Adjacent corner swap', algs: ["(R' U2) (R U2) (R' F R) (U R' U' R') F' R2", "y R2 F R U R U' R' F' R U2 R' U2 R"] },
  { id: 'Ga', group: 'Adjacent corner swap', algs: ["R2 (U R' U R' U' R U') R2 D (U' R' U R) D'", "R2 u R' U R' U' R u' R2 F' U F"] },
  { id: 'Gb', group: 'Adjacent corner swap', algs: ["(R' U' R U) D' R2 (U R' U R U' R U') R2 D", "y F' U' F R2 u R' U R U' R u' R2"] },
  { id: 'Gc', group: 'Adjacent corner swap', algs: ["R2 (U' R U' R U R' U) R2 D' (U R U' R') D", "R2 u' R U' R U R' u R2 f R' f'"] },
  { id: 'Gd', group: 'Adjacent corner swap', algs: ["(R U R' U') D R2 (U' R U' R' U R' U) R2 D'", "R U R' y' R2 u' R U' R' U R' u R2"] },
  { id: 'Na', group: 'Diagonal corner swap', algs: ["(R U R' U) (R U R' F') (R U R' U') R' F R2 U' R' U2 (R U' R')", "F' R U R' U' R' F R2 F U' R' U' R U F' R'"] },
  { id: 'Nb', group: 'Diagonal corner swap', algs: ["(R' U R U' R') (F' U' F) (R U R') (F R' F') (R U' R)", "R' U L' U2 R U' L R' U L' U2 R U' L"] },
  { id: 'V', group: 'Diagonal corner swap', algs: ["(R' U R' U') (R D' R' D) (R' U D') (R2 U' R2) D R2", "R' U R U' R' f' U' R U2 R' U' R U' R' f R"] },
  { id: 'Y', group: 'Diagonal corner swap', algs: ["F R (U' R' U') (R U R' F') (R U R' U') (R' F R F')", "F R' F R2 U' R' U' R U R' F' R U R' U' F'"] },
].map((c) => ({ ...c, name: `${c.id} Perm`, alg: c.algs[0] }));
