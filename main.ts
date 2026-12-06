import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACES = 'URFDLB';
const SOLVED_FACELETS = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';

const fIdx = (face: string, n: number): number => 9 * FACES.indexOf(face) + n - 1;

const CORNER_FACELET: readonly (readonly number[])[] = [
  [fIdx('U', 9), fIdx('R', 1), fIdx('F', 3)],
  [fIdx('U', 7), fIdx('F', 1), fIdx('L', 3)],
  [fIdx('U', 1), fIdx('L', 1), fIdx('B', 3)],
  [fIdx('U', 3), fIdx('B', 1), fIdx('R', 3)],
  [fIdx('D', 3), fIdx('F', 9), fIdx('R', 7)],
  [fIdx('D', 1), fIdx('L', 9), fIdx('F', 7)],
  [fIdx('D', 7), fIdx('B', 9), fIdx('L', 7)],
  [fIdx('D', 9), fIdx('R', 9), fIdx('B', 7)],
];

const EDGE_FACELET: readonly (readonly number[])[] = [
  [fIdx('U', 6), fIdx('R', 2)],
  [fIdx('U', 8), fIdx('F', 2)],
  [fIdx('U', 4), fIdx('L', 2)],
  [fIdx('U', 2), fIdx('B', 2)],
  [fIdx('D', 6), fIdx('R', 8)],
  [fIdx('D', 2), fIdx('F', 8)],
  [fIdx('D', 4), fIdx('L', 8)],
  [fIdx('D', 8), fIdx('B', 8)],
  [fIdx('F', 6), fIdx('R', 4)],
  [fIdx('F', 4), fIdx('L', 6)],
  [fIdx('B', 6), fIdx('L', 4)],
  [fIdx('B', 4), fIdx('R', 6)],
];

const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

interface Cubie {
  cp: Uint8Array;
  co: Uint8Array;
  ep: Uint8Array;
  eo: Uint8Array;
}

function makeIdentity(): Cubie {
  return {
    cp: new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]),
    co: new Uint8Array(8),
    ep: new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
    eo: new Uint8Array(12),
  };
}

function cloneCubie(c: Cubie): Cubie {
  return {
    cp: c.cp.slice(),
    co: c.co.slice(),
    ep: c.ep.slice(),
    eo: c.eo.slice(),
  };
}

function multiplyCubie(a: Cubie, b: Cubie): Cubie {
  const cp = new Uint8Array(8);
  const co = new Uint8Array(8);
  const ep = new Uint8Array(12);
  const eo = new Uint8Array(12);
  for (let i = 0; i < 8; i++) {
    const from = b.cp[i];
    cp[i] = a.cp[from];
    co[i] = (a.co[from] + b.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    const from = b.ep[i];
    ep[i] = a.ep[from];
    eo[i] = (a.eo[from] + b.eo[i]) & 1;
  }
  return { cp, co, ep, eo };
}

function invertCubie(c: Cubie): Cubie {
  const cp = new Uint8Array(8);
  const co = new Uint8Array(8);
  const ep = new Uint8Array(12);
  const eo = new Uint8Array(12);
  for (let i = 0; i < 8; i++) {
    const p = c.cp[i];
    cp[p] = i;
    co[p] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    const p = c.ep[i];
    ep[p] = i;
    eo[p] = c.eo[i];
  }
  return { cp, co, ep, eo };
}

function cubieEquals(a: Cubie, b: Cubie): boolean {
  for (let i = 0; i < 8; i++) if (a.cp[i] !== b.cp[i] || a.co[i] !== b.co[i]) return false;
  for (let i = 0; i < 12; i++) if (a.ep[i] !== b.ep[i] || a.eo[i] !== b.eo[i]) return false;
  return true;
}

function isCubieSolved(c: Cubie): boolean {
  for (let i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}

function toFacelets(c: Cubie): string {
  const out = new Array<string>(54);
  for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
  for (let i = 0; i < 8; i++) {
    for (let n = 0; n < 3; n++) {
      out[CORNER_FACELET[i][(n + c.co[i]) % 3]] = CORNER_COLOR[c.cp[i]][n];
    }
  }
  for (let i = 0; i < 12; i++) {
    for (let n = 0; n < 2; n++) {
      out[EDGE_FACELET[i][(n + c.eo[i]) & 1]] = EDGE_COLOR[c.ep[i]][n];
    }
  }
  return out.join('');
}

function fromFacelets(s: string): Cubie {
  const c = makeIdentity();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    const col0 = s[CORNER_FACELET[i][ori]];
    const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
    const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
    let j = -1;
    for (let k = 0; k < 8; k++) {
      const cc = CORNER_COLOR[k];
      if (cc[0] === col0 && cc[1] === col1 && cc[2] === col2) {
        j = k;
        break;
      }
    }
    if (j < 0) throw new Error('Invalid corner in facelets');
    c.cp[i] = j;
    c.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]];
    const b = s[EDGE_FACELET[i][1]];
    let j = -1;
    let o = 0;
    for (let k = 0; k < 12; k++) {
      const ec = EDGE_COLOR[k];
      if (ec[0] === a && ec[1] === b) {
        j = k;
        o = 0;
        break;
      }
      if (ec[0] === b && ec[1] === a) {
        j = k;
        o = 1;
        break;
      }
    }
    if (j < 0) throw new Error('Invalid edge in facelets');
    c.ep[i] = j;
    c.eo[i] = o;
  }
  return c;
}

const BASIC_MOVES: readonly Cubie[] = [
  // U
  {
    cp: new Uint8Array([3, 0, 1, 2, 4, 5, 6, 7]),
    co: new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0]),
    ep: new Uint8Array([3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11]),
    eo: new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  },
  // R
  {
    cp: new Uint8Array([4, 1, 2, 0, 7, 5, 6, 3]),
    co: new Uint8Array([2, 0, 0, 1, 1, 0, 0, 2]),
    ep: new Uint8Array([8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0]),
    eo: new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  },
  // F
  {
    cp: new Uint8Array([1, 5, 2, 3, 0, 4, 6, 7]),
    co: new Uint8Array([1, 2, 0, 0, 2, 1, 0, 0]),
    ep: new Uint8Array([0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11]),
    eo: new Uint8Array([0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0]),
  },
  // D
  {
    cp: new Uint8Array([0, 1, 2, 3, 5, 6, 7, 4]),
    co: new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0]),
    ep: new Uint8Array([0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11]),
    eo: new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  },
  // L
  {
    cp: new Uint8Array([0, 2, 6, 3, 4, 1, 5, 7]),
    co: new Uint8Array([0, 1, 2, 0, 0, 2, 1, 0]),
    ep: new Uint8Array([0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11]),
    eo: new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  },
  // B
  {
    cp: new Uint8Array([0, 1, 3, 7, 4, 5, 2, 6]),
    co: new Uint8Array([0, 0, 1, 2, 0, 0, 2, 1]),
    ep: new Uint8Array([0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7]),
    eo: new Uint8Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1]),
  },
];

// Build all 18 single face moves: 0=U, 1=U2, 2=U', 3=R, ...
const MOVES: Cubie[] = [];
for (let f = 0; f < 6; f++) {
  let acc = makeIdentity();
  for (let p = 0; p < 3; p++) {
    acc = multiplyCubie(acc, BASIC_MOVES[f]);
    MOVES.push(acc);
  }
}

const MOVE_NAMES: string[] = [];
for (let m = 0; m < 18; m++) {
  MOVE_NAMES.push(FACES[(m / 3) | 0] + ['', '2', "'"][m % 3]);
}

// Phase-1 valid last moves (non-G1): R, R', F, F', L, L', B, B'
const NON_G1_MOVES = new Int32Array([3, 5, 6, 8, 12, 14, 15, 17]);
// Phase-2 moves: U, U2, U', R2, F2, D, D2, D', L2, B2
const P2_TO_FULL = new Int32Array([0, 1, 2, 4, 7, 9, 10, 11, 13, 16]);
const P2_FACE = new Int32Array([0, 0, 0, 1, 2, 3, 3, 3, 4, 5]);
const MOVE_FACE = new Int32Array(18);
const INV_MOVE = new Int32Array(18);
for (let m = 0; m < 18; m++) {
  MOVE_FACE[m] = (m / 3) | 0;
  INV_MOVE[m] = MOVE_FACE[m] * 3 + (2 - (m % 3));
}

// 120-degree URF-axis rotation: U->R->F->U, D->L->B->D
const ROT_FACE = new Int32Array([1, 2, 0, 4, 5, 3]);
const UNROT_MOVE: Int32Array[] = [
  new Int32Array(18),
  new Int32Array(18),
  new Int32Array(18),
];
for (let f = 0; f < 6; f++) {
  for (let p = 0; p < 3; p++) {
    const m = f * 3 + p;
    const rf = ROT_FACE[f] * 3 + p;
    UNROT_MOVE[0][m] = m;
    UNROT_MOVE[1][rf] = m; // S2 * M_rf * S1 = M_m
    UNROT_MOVE[2][m] = rf; // S1 * M_m * S2 = M_rf
  }
}

function buildSymmetry(): { s1: Cubie; s2: Cubie } {
  const rotChar = (ch: string): string => FACES[ROT_FACE[FACES.indexOf(ch)]];
  const s1 = makeIdentity();
  for (let i = 0; i < 8; i++) {
    const mapped = CORNER_COLOR[i].split('').map(rotChar).join('');
    for (let j = 0; j < 8; j++) {
      const cc = CORNER_COLOR[j];
      let found = -1;
      for (let ori = 0; ori < 3; ori++) {
        if (mapped[ori] === cc[0] && mapped[(ori + 1) % 3] === cc[1] && mapped[(ori + 2) % 3] === cc[2]) {
          found = ori;
          break;
        }
      }
      if (found >= 0) {
        s1.cp[i] = j;
        s1.co[i] = found;
        break;
      }
    }
  }
  for (let i = 0; i < 12; i++) {
    const ec = EDGE_COLOR[i];
    const m0 = rotChar(ec[0]);
    const m1 = rotChar(ec[1]);
    for (let j = 0; j < 12; j++) {
      const tc = EDGE_COLOR[j];
      if (tc[0] === m0 && tc[1] === m1) {
        s1.ep[i] = j;
        s1.eo[i] = 0;
        break;
      }
      if (tc[0] === m1 && tc[1] === m0) {
        s1.ep[i] = j;
        s1.eo[i] = 1;
        break;
      }
    }
  }
  const s2 = multiplyCubie(s1, s1);
  for (let f = 0; f < 6; f++) {
    const conj = multiplyCubie(multiplyCubie(s1, BASIC_MOVES[f]), s2);
    if (!cubieEquals(conj, BASIC_MOVES[ROT_FACE[f]])) {
      throw new Error('Symmetry check failed');
    }
  }
  return { s1, s2 };
}

const { s1: S1_CUBIE, s2: S2_CUBIE } = buildSymmetry();

// Precomputed allowed move lists by prevFace (0..5, 6=root)
const P1_NEXT_MOVES: Int32Array[] = [];
const P1_LAST_MOVES: Int32Array[] = [];
const P2_NEXT_MOVES: Int32Array[] = [];
const P2_ROOT_MOVES: Int32Array[] = [];
for (let pf = 0; pf <= 6; pf++) {
  const p1n: number[] = [];
  for (let m = 0; m < 18; m++) {
    const f = MOVE_FACE[m];
    if (f !== pf && (pf === 6 || pf - f !== 3)) p1n.push(m);
  }
  P1_NEXT_MOVES.push(new Int32Array(p1n));

  const p1l: number[] = [];
  for (let i = 0; i < NON_G1_MOVES.length; i++) {
    const m = NON_G1_MOVES[i];
    const f = MOVE_FACE[m];
    if (f !== pf && (pf === 6 || pf - f !== 3)) p1l.push(m);
  }
  P1_LAST_MOVES.push(new Int32Array(p1l));

  const p2n: number[] = [];
  const p2r: number[] = [];
  for (let m2 = 0; m2 < 10; m2++) {
    const f = P2_FACE[m2];
    if (f !== pf) {
      p2r.push(m2);
      if (pf === 6 || pf - f !== 3) p2n.push(m2);
    }
  }
  P2_NEXT_MOVES.push(new Int32Array(p2n));
  P2_ROOT_MOVES.push(new Int32Array(p2r));
}

// Binomial table C(n, k) for n <= 12, k <= 4
const C_NK: number[][] = Array.from({ length: 13 }, () => new Array(5).fill(0));
for (let n = 0; n <= 12; n++) {
  C_NK[n][0] = 1;
  for (let k = 1; k <= Math.min(n, 4); k++) {
    C_NK[n][k] = C_NK[n - 1][k - 1] + C_NK[n - 1][k];
  }
}

function rankPerm(arr: Uint8Array, n: number): number {
  let idx = 0;
  for (let i = n - 1; i > 0; i--) {
    let cnt = 0;
    const v = arr[i];
    for (let j = 0; j < i; j++) {
      if (arr[j] > v) cnt++;
    }
    idx = (idx + cnt) * i;
  }
  return idx;
}

function unrankPerm(idx: number, n: number, out: Uint8Array): void {
  const cnts = new Uint8Array(n);
  for (let i = 1; i < n; i++) {
    const base = i + 1;
    const c = idx % base;
    cnts[i] = c;
    idx = (idx - c) / base;
  }
  const used = new Uint8Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let rem = cnts[i];
    let v = n - 1;
    while (true) {
      if (!used[v]) {
        if (rem === 0) break;
        rem--;
      }
      v--;
    }
    used[v] = 1;
    out[i] = v;
  }
}

function getTwist(c: Cubie): number {
  let ret = 0;
  for (let i = 0; i < 7; i++) ret = ret * 3 + c.co[i];
  return ret;
}

function setTwist(c: Cubie, twist: number): void {
  let sum = 0;
  for (let i = 6; i >= 0; i--) {
    const o = twist % 3;
    c.co[i] = o;
    sum += o;
    twist = (twist - o) / 3;
  }
  c.co[7] = (3 - (sum % 3)) % 3;
}

function getFlip(c: Cubie): number {
  let ret = 0;
  for (let i = 0; i < 11; i++) ret = (ret << 1) | c.eo[i];
  return ret;
}

function setFlip(c: Cubie, flip: number): void {
  let parity = 0;
  for (let i = 10; i >= 0; i--) {
    const o = flip & 1;
    c.eo[i] = o;
    parity ^= o;
    flip >>= 1;
  }
  c.eo[11] = parity;
}

function getSliceSorted(c: Cubie): number {
  let rank = 0;
  let k = 0;
  const sub = new Uint8Array(4);
  for (let j = 0; j < 12; j++) {
    if (c.ep[j] >= 8) {
      sub[k] = c.ep[j] - 8;
      k++;
      rank += C_NK[j][k];
    }
  }
  const slice = 494 - rank;
  return slice * 24 + rankPerm(sub, 4);
}

function setSliceSorted(c: Cubie, ss: number): void {
  let r = 494 - ((ss / 24) | 0);
  const perm = ss % 24;
  const sub = new Uint8Array(4);
  unrankPerm(perm, 4, sub);
  const inSlice = new Uint8Array(12);
  let k = 4;
  for (let j = 11; j >= 0 && k > 0; j--) {
    if (r >= C_NK[j][k]) {
      r -= C_NK[j][k];
      inSlice[j] = 1;
      k--;
    }
  }
  let sIdx = 0;
  let oIdx = 0;
  for (let j = 0; j < 12; j++) {
    if (inSlice[j]) {
      c.ep[j] = 8 + sub[sIdx++];
    } else {
      c.ep[j] = oIdx++;
    }
  }
}

function getCp(c: Cubie): number {
  return rankPerm(c.cp, 8);
}

function setCp(c: Cubie, cp: number): void {
  unrankPerm(cp, 8, c.cp);
}

function getUdep(c: Cubie): number {
  return rankPerm(c.ep.subarray(0, 8), 8);
}

function setUdep(c: Cubie, udep: number): void {
  unrankPerm(udep, 8, c.ep.subarray(0, 8));
  for (let i = 8; i < 12; i++) c.ep[i] = i;
}

function getPos3(c: Cubie, e0: number, e1: number, e2: number): number {
  let p0 = 0;
  let p1 = 0;
  let p2 = 0;
  for (let i = 0; i < 12; i++) {
    const v = c.ep[i];
    if (v === e0) p0 = i;
    else if (v === e1) p1 = i;
    else if (v === e2) p2 = i;
  }
  return p0 * 144 + p1 * 12 + p2;
}

function getPos2(c: Cubie, e0: number, e1: number): number {
  let p0 = 0;
  let p1 = 0;
  for (let i = 0; i < 12; i++) {
    const v = c.ep[i];
    if (v === e0) p0 = i;
    else if (v === e1) p1 = i;
  }
  return p0 * 12 + p1;
}

// --- Move tables ---
const N_TWIST = 2187;
const N_FLIP = 2048;
const N_SLICE = 495;
const N_SLICE_SORTED = 11880;
const N_CP = 40320;
const N_UDEP = 40320;
const N_SP = 24;
const N_U4 = 70;

const twistMove = new Uint16Array(N_TWIST * 18);
const flipMove = new Uint16Array(N_FLIP * 18);
const sliceSortedMove = new Uint16Array(N_SLICE_SORTED * 18);
const sliceMove = new Uint16Array(N_SLICE * 18);
const cpMove = new Uint16Array(N_CP * 18);
const cpP2Move = new Uint16Array(N_CP * 10);
const udepMove = new Uint16Array(N_UDEP * 10);
const spMove = new Uint8Array(N_SP * 10);
const u4cMove = new Uint8Array(N_U4 * 10);
const u4eMove = new Uint8Array(N_U4 * 10);
const cpToU4c = new Uint8Array(N_CP);
const udepToU4e = new Uint8Array(N_UDEP);
const pos3Move = new Uint16Array(1728 * 18);
const pos2Move = new Uint16Array(144 * 18);

function rankU4(arr: Uint8Array): number {
  let rank = 0;
  let k = 0;
  for (let j = 0; j < 8; j++) {
    if (arr[j] < 4) {
      k++;
      rank += C_NK[j][k];
    }
  }
  return rank;
}

function buildMoveTables(): void {
  const tmp = makeIdentity();
  for (let t = 0; t < N_TWIST; t++) {
    setTwist(tmp, t);
    for (let m = 0; m < 18; m++) {
      const mv = MOVES[m];
      let nt = 0;
      for (let i = 0; i < 7; i++) {
        nt = nt * 3 + ((tmp.co[mv.cp[i]] + mv.co[i]) % 3);
      }
      twistMove[t * 18 + m] = nt;
    }
  }

  for (let fl = 0; fl < N_FLIP; fl++) {
    setFlip(tmp, fl);
    for (let m = 0; m < 18; m++) {
      const mv = MOVES[m];
      let nf = 0;
      for (let i = 0; i < 11; i++) {
        nf = (nf << 1) | ((tmp.eo[mv.ep[i]] + mv.eo[i]) & 1);
      }
      flipMove[fl * 18 + m] = nf;
    }
  }

  const subSS = new Uint8Array(4);
  for (let ss = 0; ss < N_SLICE_SORTED; ss++) {
    setSliceSorted(tmp, ss);
    for (let m = 0; m < 18; m++) {
      const mep = MOVES[m].ep;
      let rank = 0;
      let k = 0;
      for (let j = 0; j < 12; j++) {
        const v = tmp.ep[mep[j]];
        if (v >= 8) {
          subSS[k++] = v - 8;
          rank += C_NK[j][k];
        }
      }
      sliceSortedMove[ss * 18 + m] = (494 - rank) * 24 + rankPerm(subSS, 4);
    }
  }
  for (let s = 0; s < N_SLICE; s++) {
    for (let m = 0; m < 18; m++) {
      sliceMove[s * 18 + m] = (sliceSortedMove[s * 24 * 18 + m] / 24) | 0;
    }
  }
  for (let sp = 0; sp < N_SP; sp++) {
    for (let p2m = 0; p2m < 10; p2m++) {
      spMove[sp * 10 + p2m] = sliceSortedMove[sp * 18 + P2_TO_FULL[p2m]];
    }
  }

  const ncp = new Uint8Array(8);
  for (let cp = 0; cp < N_CP; cp++) {
    setCp(tmp, cp);
    cpToU4c[cp] = rankU4(tmp.cp);
    for (let m = 0; m < 18; m++) {
      const mv = MOVES[m];
      for (let i = 0; i < 8; i++) ncp[i] = tmp.cp[mv.cp[i]];
      cpMove[cp * 18 + m] = rankPerm(ncp, 8);
    }
    for (let p2m = 0; p2m < 10; p2m++) {
      cpP2Move[cp * 10 + p2m] = cpMove[cp * 18 + P2_TO_FULL[p2m]];
    }
  }

  const nep = new Uint8Array(8);
  for (let udep = 0; udep < N_UDEP; udep++) {
    setUdep(tmp, udep);
    udepToU4e[udep] = rankU4(tmp.ep);
    for (let p2m = 0; p2m < 10; p2m++) {
      const mv = MOVES[P2_TO_FULL[p2m]];
      for (let i = 0; i < 8; i++) nep[i] = tmp.ep[mv.ep[i]];
      udepMove[udep * 10 + p2m] = rankPerm(nep, 8);
    }
  }

  const isU = new Uint8Array(8);
  for (let u = 0; u < N_U4; u++) {
    isU.fill(0);
    let r = u;
    let k = 4;
    for (let j = 7; j >= 0 && k > 0; j--) {
      if (r >= C_NK[j][k]) {
        r -= C_NK[j][k];
        isU[j] = 1;
        k--;
      }
    }
    for (let p2m = 0; p2m < 10; p2m++) {
      const mv = MOVES[P2_TO_FULL[p2m]];
      let rc = 0;
      let kc = 0;
      let re = 0;
      let ke = 0;
      for (let j = 0; j < 8; j++) {
        if (isU[mv.cp[j]]) {
          kc++;
          rc += C_NK[j][kc];
        }
        if (isU[mv.ep[j]]) {
          ke++;
          re += C_NK[j][ke];
        }
      }
      u4cMove[u * 10 + p2m] = rc;
      u4eMove[u * 10 + p2m] = re;
    }
  }

  const invEp = new Uint8Array(12);
  for (let m = 0; m < 18; m++) {
    const mv = MOVES[m];
    for (let to = 0; to < 12; to++) invEp[mv.ep[to]] = to;
    for (let p0 = 0; p0 < 12; p0++) {
      const q0 = invEp[p0];
      for (let p1 = 0; p1 < 12; p1++) {
        const q1 = invEp[p1];
        pos2Move[(p0 * 12 + p1) * 18 + m] = q0 * 12 + q1;
        for (let p2 = 0; p2 < 12; p2++) {
          pos3Move[(p0 * 144 + p1 * 12 + p2) * 18 + m] = q0 * 144 + q1 * 12 + invEp[p2];
        }
      }
    }
  }
}

// --- Pruning tables ---
const twistDist1D = new Uint8Array(N_TWIST);
const flipDist1D = new Uint8Array(N_FLIP);
const sliceDist1D = new Uint8Array(N_SLICE);

const twistSlicePrun = new Uint8Array(N_TWIST * N_SLICE);
const flipSlicePrun = new Uint8Array(N_FLIP * N_SLICE);
const twistFlipPrun = new Uint8Array(N_TWIST * N_FLIP);
const cpSpPrun = new Uint8Array(N_CP * N_SP);
const udepSpPrun = new Uint8Array(N_UDEP * N_SP);
const cpU4ePrun = new Uint8Array(N_CP * N_U4);
const udepU4cPrun = new Uint8Array(N_UDEP * N_U4);

const N_FS = N_FLIP * N_SLICE;
const N_FS_SYM = 64430;
const fsToSym = new Uint32Array(N_FS);
const twistSym = new Uint16Array(N_TWIST * 16);
const hugePrun = new Uint8Array((N_FS_SYM * N_TWIST + 1) >>> 1);

function buildBfs1D(tbl: Uint8Array, moveTbl: Uint16Array, queue: Int32Array): void {
  tbl.fill(255);
  tbl[0] = 0;
  let head = 0;
  let tail = 1;
  queue[0] = 0;
  while (head < tail) {
    const idx = queue[head++];
    const dist = tbl[idx] + 1;
    const base = idx * 18;
    for (let m = 0; m < 18; m++) {
      const nIdx = moveTbl[base + m];
      if (tbl[nIdx] === 255) {
        tbl[nIdx] = dist;
        queue[tail++] = nIdx;
      }
    }
  }
}

function buildBfs2D(
  table: Uint8Array,
  nB: number,
  moveA: Uint16Array,
  moveB: Uint16Array | Uint8Array,
  stride: number,
  queue: Int32Array
): void {
  table.fill(255);
  table[0] = 0;
  let head = 0;
  let tail = 1;
  queue[0] = 0;
  while (head < tail) {
    const idx = queue[head++];
    const dist = table[idx] + 1;
    const a = (idx / nB) | 0;
    const b = idx - a * nB;
    const baseA = a * stride;
    const baseB = b * stride;
    for (let m = 0; m < stride; m++) {
      const nIdx = moveA[baseA + m] * nB + moveB[baseB + m];
      if (table[nIdx] === 255) {
        table[nIdx] = dist;
        queue[tail++] = nIdx;
      }
    }
  }
}

function buildBfsTwistFlip(queue: Int32Array): void {
  twistFlipPrun.fill(255);
  twistFlipPrun[0] = 0;
  let head = 0;
  let tail = 1;
  queue[0] = 0;
  while (head < tail) {
    const idx = queue[head++];
    const dist = twistFlipPrun[idx] + 1;
    const baseT = (idx >>> 11) * 18;
    const baseF = (idx & 2047) * 18;
    for (let m = 0; m < 18; m++) {
      const nIdx = (twistMove[baseT + m] << 11) | flipMove[baseF + m];
      if (twistFlipPrun[nIdx] === 255) {
        twistFlipPrun[nIdx] = dist;
        queue[tail++] = nIdx;
      }
    }
  }
}

function buildHugePrun(queue: Int32Array): void {
  const buildD4hGen = (fn: (ch: string) => string, isMirror: boolean) => {
    const cPerm = new Uint8Array(8);
    for (let i = 0; i < 8; i++) {
      const s = new Set(CORNER_COLOR[i].split('').map(fn));
      cPerm[i] = CORNER_COLOR.findIndex((cc) => s.has(cc[0]) && s.has(cc[1]) && s.has(cc[2]));
    }
    const ep = new Uint8Array(12);
    const eo = new Uint8Array(12);
    for (let i = 0; i < 12; i++) {
      const ec = EDGE_COLOR[i];
      const m0 = fn(ec[0]);
      const m1 = fn(ec[1]);
      for (let j = 0; j < 12; j++) {
        const tc = EDGE_COLOR[j];
        if (tc[0] === m0 && tc[1] === m1) {
          ep[i] = j;
          eo[i] = 0;
          break;
        }
        if (tc[0] === m1 && tc[1] === m0) {
          ep[i] = j;
          eo[i] = 1;
          break;
        }
      }
    }
    return { cPerm, mirror: isMirror, ep, eo };
  };

  const gU4 = buildD4hGen((c) => ({ U: 'U', D: 'D', R: 'F', F: 'L', L: 'B', B: 'R' }[c]!), false);
  const gF2 = buildD4hGen((c) => ({ U: 'D', D: 'U', R: 'L', L: 'R', F: 'F', B: 'B' }[c]!), false);
  const gLR = buildD4hGen((c) => ({ U: 'U', D: 'D', F: 'F', B: 'B', L: 'R', R: 'L' }[c]!), true);

  interface SymD4h {
    cp: Uint8Array;
    cpi: Uint8Array;
    mirror: boolean;
    ep: Uint8Array;
    eo: Uint8Array;
    epi: Uint8Array;
    eoi: Uint8Array;
  }
  const d4h: SymD4h[] = [];
  for (let m = 0; m < 2; m++) {
    for (let f = 0; f < 2; f++) {
      for (let u = 0; u < 4; u++) {
        let c = makeIdentity();
        let mir = false;
        const applyG = (g: typeof gU4) => {
          const n = makeIdentity();
          for (let i = 0; i < 8; i++) n.cp[i] = c.cp[g.cPerm[i]];
          for (let i = 0; i < 12; i++) {
            n.ep[i] = c.ep[g.ep[i]];
            n.eo[i] = c.eo[g.ep[i]] ^ g.eo[i];
          }
          c = n;
          if (g.mirror) mir = !mir;
        };
        for (let k = 0; k < u; k++) applyG(gU4);
        if (f) applyG(gF2);
        if (m) applyG(gLR);
        const cpi = new Uint8Array(8);
        for (let i = 0; i < 8; i++) cpi[c.cp[i]] = i;
        const epi = new Uint8Array(12);
        const eoi = new Uint8Array(12);
        for (let i = 0; i < 12; i++) {
          const p = c.ep[i];
          epi[p] = i;
          eoi[p] = c.eo[i];
        }
        d4h.push({ cp: c.cp, cpi, mirror: mir, ep: c.ep, eo: c.eo, epi, eoi });
      }
    }
  }

  const symInv = new Int32Array(16);
  for (let a = 0; a < 16; a++) {
    for (let b = 0; b < 16; b++) {
      let ok = true;
      for (let i = 0; i < 8; i++) {
        if (d4h[a].cp[d4h[b].cp[i]] !== i) {
          ok = false;
          break;
        }
      }
      if (ok) {
        symInv[a] = b;
        break;
      }
    }
  }

  const getSliceOnly = (ep: Uint8Array): number => {
    let r = 0;
    let k = 0;
    for (let j = 0; j < 12; j++) {
      if (ep[j] >= 8) {
        k++;
        r += C_NK[j][k];
      }
    }
    return 494 - r;
  };
  const setSliceOnly = (ep: Uint8Array, slice: number): void => {
    let r = 494 - slice;
    let k = 4;
    let s = 8;
    let o = 0;
    for (let j = 11; j >= 0; j--) {
      if (k > 0 && r >= C_NK[j][k]) {
        r -= C_NK[j][k];
        ep[j] = s++;
        k--;
      } else {
        ep[j] = o++;
      }
    }
  };

  fsToSym.fill(0xffffffff);
  const symFl = new Uint16Array(N_FS_SYM);
  const symSl = new Uint16Array(N_FS_SYM);
  const fsStab: number[][] = [];
  const tmp = makeIdentity();
  const tmp2 = makeIdentity();
  let clsCount = 0;
  for (let fl = 0; fl < N_FLIP; fl++) {
    setFlip(tmp, fl);
    for (let sl = 0; sl < N_SLICE; sl++) {
      const fs = fl * N_SLICE + sl;
      if (fsToSym[fs] !== 0xffffffff) continue;
      const cls = clsCount++;
      symFl[cls] = fl;
      symSl[cls] = sl;
      setSliceOnly(tmp.ep, sl);
      const stab: number[] = [];
      for (let si = 0; si < 16; si++) {
        const s = d4h[si];
        for (let i = 0; i < 12; i++) tmp2.ep[i] = s.ep[tmp.ep[s.epi[i]]];
        const nsl = getSliceOnly(tmp2.ep);
        let nfl = 0;
        for (let i = 0; i < 11; i++) {
          const y = s.epi[i];
          const seo = tmp.ep[y] >= 8 ? s.eo[8] : s.eo[0];
          nfl = (nfl << 1) | (seo ^ tmp.eo[y] ^ s.eoi[i]);
        }
        const fs2 = nfl * N_SLICE + nsl;
        if (fs2 === fs) stab.push(si);
        if (fsToSym[fs2] === 0xffffffff) fsToSym[fs2] = (cls << 4) | symInv[si];
      }
      fsStab.push(stab);
    }
  }

  for (let t = 0; t < N_TWIST; t++) {
    setTwist(tmp, t);
    for (let si = 0; si < 16; si++) {
      const s = d4h[si];
      let nt = 0;
      for (let i = 0; i < 7; i++) {
        let o = tmp.co[s.cpi[i]];
        if (s.mirror && o !== 0) o = 3 - o;
        nt = nt * 3 + o;
      }
      twistSym[(t << 4) | si] = nt;
    }
  }

  hugePrun.fill(0x99);
  hugePrun[0] = 0x90;
  let head = 0;
  let tail = 1;
  queue[0] = 0;
  while (head < tail) {
    const packed = queue[head++];
    const cls = packed >>> 12;
    const t = packed & 4095;
    const idx = cls * N_TWIST + t;
    const d = (hugePrun[idx >>> 1] >>> ((idx & 1) << 2)) & 15;
    if (d === 8) break;
    const dist = d + 1;
    const baseF = symFl[cls] * 18;
    const baseS = symSl[cls] * 18;
    const baseT = t * 18;
    for (let m = 0; m < 18; m++) {
      const nFs = flipMove[baseF + m] * N_SLICE + sliceMove[baseS + m];
      const nt = twistMove[baseT + m];
      const fss = fsToSym[nFs];
      const nCls = fss >>> 4;
      const nT = twistSym[(nt << 4) | (fss & 15)];
      const baseN = nCls * N_TWIST;
      const direct = baseN + nT;
      if (((hugePrun[direct >>> 1] >>> ((direct & 1) << 2)) & 15) === 9) {
        const byteIdx = direct >>> 1;
        if (direct & 1) hugePrun[byteIdx] = (hugePrun[byteIdx] & 0x0f) | (dist << 4);
        else hugePrun[byteIdx] = (hugePrun[byteIdx] & 0xf0) | dist;
        queue[tail++] = (nCls << 12) | nT;
        const stab = fsStab[nCls];
        if (stab.length > 1) {
          for (let k = 0; k < stab.length; k++) {
            const stT = twistSym[(nT << 4) | stab[k]];
            const sIdx = baseN + stT;
            if (((hugePrun[sIdx >>> 1] >>> ((sIdx & 1) << 2)) & 15) === 9) {
              const sByte = sIdx >>> 1;
              if (sIdx & 1) hugePrun[sByte] = (hugePrun[sByte] & 0x0f) | (dist << 4);
              else hugePrun[sByte] = (hugePrun[sByte] & 0xf0) | dist;
              queue[tail++] = (nCls << 12) | stT;
            }
          }
        }
      }
    }
  }
}

function buildTables(): void {
  buildMoveTables();
  const queue = new Int32Array(9_500_000);
  buildBfs1D(twistDist1D, twistMove, queue);
  buildBfs1D(flipDist1D, flipMove, queue);
  buildBfs1D(sliceDist1D, sliceMove, queue);
  buildBfs2D(twistSlicePrun, N_SLICE, twistMove, sliceMove, 18, queue);
  buildBfs2D(flipSlicePrun, N_SLICE, flipMove, sliceMove, 18, queue);
  buildBfsTwistFlip(queue);
  buildBfs2D(cpSpPrun, N_SP, cpP2Move, spMove, 10, queue);
  buildBfs2D(udepSpPrun, N_SP, udepMove, spMove, 10, queue);
  buildBfs2D(cpU4ePrun, N_U4, cpP2Move, u4eMove, 10, queue);
  buildBfs2D(udepU4cPrun, N_U4, udepMove, u4cMove, 10, queue);
  buildHugePrun(queue);
}

// --- Solver state (top-level for V8 speed) ---
const MAX_DEPTH = 32;
const path1 = new Int32Array(MAX_DEPTH);
const path2 = new Int32Array(MAX_DEPTH);
const stackCp = new Int32Array(MAX_DEPTH + 1);
const stackSs = new Int32Array(MAX_DEPTH + 1);
const epBuf = new Uint8Array(8);

let nodesUsed = 0;
let roundLimit = 0;
let cubeLimit = 0;
let p2Limit = 0;
let curD1 = 0;
let syncedDepth = 0;
let bestLen = 99;
let bestMoves: number[] | null = null;
let curOrient = 0;
let curRootCp = 0;
let curRootSs = 0;
let curRootU1 = 0;
let curRootU2 = 0;
let curRootU3 = 0;

function udepFromPos(urToUl: number, ubToDf: number, dlToDb: number): number {
  const p0 = (urToUl / 144) | 0;
  const p1 = ((urToUl / 12) | 0) % 12;
  const p2 = urToUl % 12;
  const p3 = (ubToDf / 144) | 0;
  const p4 = ((ubToDf / 12) | 0) % 12;
  const p5 = ubToDf % 12;
  const p6 = (dlToDb / 12) | 0;
  const p7 = dlToDb % 12;
  epBuf[p0] = 0;
  epBuf[p1] = 1;
  epBuf[p2] = 2;
  epBuf[p3] = 3;
  epBuf[p4] = 4;
  epBuf[p5] = 5;
  epBuf[p6] = 6;
  epBuf[p7] = 7;
  return rankPerm(epBuf, 8);
}

function search2(
  cp: number,
  udep: number,
  sp: number,
  rem: number,
  prevFace: number,
  depth2: number
): boolean {
  const moves = P2_NEXT_MOVES[prevFace];
  const baseCp = cp * 10;
  const baseUd = udep * 10;
  const baseSp = sp * 10;

  if (rem === 1) {
    for (let i = 0; i < moves.length; i++) {
      const m2 = moves[i];
      if (cpP2Move[baseCp + m2] === 0 && udepMove[baseUd + m2] === 0 && spMove[baseSp + m2] === 0) {
        path2[depth2] = P2_TO_FULL[m2];
        return true;
      }
    }
    return false;
  }

  nodesUsed++;
  if (nodesUsed >= roundLimit || nodesUsed >= p2Limit) return false;

  for (let i = 0; i < moves.length; i++) {
    const m2 = moves[i];
    const ncp = cpP2Move[baseCp + m2];
    const nsp = spMove[baseSp + m2];
    if (cpSpPrun[ncp * N_SP + nsp] >= rem) continue;
    const nud = udepMove[baseUd + m2];
    if (
      udepSpPrun[nud * N_SP + nsp] >= rem ||
      cpU4ePrun[ncp * N_U4 + udepToU4e[nud]] >= rem ||
      udepU4cPrun[nud * N_U4 + cpToU4c[ncp]] >= rem
    ) {
      continue;
    }
    path2[depth2] = P2_TO_FULL[m2];
    if (search2(ncp, nud, nsp, rem - 1, P2_FACE[m2], depth2 + 1)) return true;
    if (nodesUsed >= roundLimit || nodesUsed >= p2Limit) return false;
  }
  return false;
}

function search2Root(
  cp: number,
  udep: number,
  sp: number,
  d2: number,
  lastFace1: number
): boolean {
  if (d2 === 0) return cp === 0 && udep === 0 && sp === 0;
  const moves = P2_ROOT_MOVES[lastFace1];
  const baseCp = cp * 10;
  const baseUd = udep * 10;
  const baseSp = sp * 10;

  if (d2 === 1) {
    for (let i = 0; i < moves.length; i++) {
      const m2 = moves[i];
      if (cpP2Move[baseCp + m2] === 0 && udepMove[baseUd + m2] === 0 && spMove[baseSp + m2] === 0) {
        path2[0] = P2_TO_FULL[m2];
        return true;
      }
    }
    return false;
  }

  nodesUsed++;
  if (nodesUsed >= roundLimit || nodesUsed >= p2Limit) return false;

  for (let i = 0; i < moves.length; i++) {
    const m2 = moves[i];
    const ncp = cpP2Move[baseCp + m2];
    const nsp = spMove[baseSp + m2];
    if (cpSpPrun[ncp * N_SP + nsp] >= d2) continue;
    const nud = udepMove[baseUd + m2];
    if (
      udepSpPrun[nud * N_SP + nsp] >= d2 ||
      cpU4ePrun[ncp * N_U4 + udepToU4e[nud]] >= d2 ||
      udepU4cPrun[nud * N_U4 + cpToU4c[ncp]] >= d2
    ) {
      continue;
    }
    path2[0] = P2_TO_FULL[m2];
    if (search2(ncp, nud, nsp, d2 - 1, P2_FACE[m2], 1)) return true;
    if (nodesUsed >= roundLimit || nodesUsed >= p2Limit) return false;
  }
  return false;
}

function recordSolution(d1: number, d2: number): void {
  const total = d1 + d2;
  bestLen = total;
  const axis = curOrient % 3;
  const isInv = curOrient >= 3;
  const unrot = UNROT_MOVE[axis];
  const sol = new Array<number>(total);
  if (!isInv) {
    for (let i = 0; i < d1; i++) sol[i] = unrot[path1[i]];
    for (let i = 0; i < d2; i++) sol[d1 + i] = unrot[path2[i]];
  } else {
    for (let i = 0; i < d2; i++) sol[i] = INV_MOVE[unrot[path2[d2 - 1 - i]]];
    for (let i = 0; i < d1; i++) sol[d2 + i] = INV_MOVE[unrot[path1[d1 - 1 - i]]];
  }
  bestMoves = sol;
  if (bestLen <= 14 || (curD1 >= 14 && bestLen <= 15)) {
    roundLimit = nodesUsed;
    cubeLimit = nodesUsed;
  } else if (curD1 >= 14 && bestLen === 16) {
    const cap = nodesUsed + 600_000;
    if (cap < cubeLimit) cubeLimit = cap;
    if (cap < roundLimit) roundLimit = cap;
  }
}

function tryPhase2(d1: number): void {
  nodesUsed += 2;
  const maxD2 = Math.min(18, bestLen - 1 - d1);
  if (maxD2 < 0) return;
  for (let i = syncedDepth; i < d1; i++) {
    const m = path1[i];
    stackCp[i + 1] = cpMove[stackCp[i] * 18 + m];
    stackSs[i + 1] = sliceSortedMove[stackSs[i] * 18 + m];
  }
  syncedDepth = d1;
  const cp = stackCp[d1];
  const sp = stackSs[d1];
  const hCpSp = cpSpPrun[cp * N_SP + sp];
  if (hCpSp > maxD2) return;

  let u1 = curRootU1;
  let u2 = curRootU2;
  let u3 = curRootU3;
  for (let i = 0; i < d1; i++) {
    const m = path1[i];
    u1 = pos3Move[u1 * 18 + m];
    u2 = pos3Move[u2 * 18 + m];
    u3 = pos2Move[u3 * 18 + m];
  }
  const udep = udepFromPos(u1, u2, u3);
  const h2 = Math.max(
    hCpSp,
    udepSpPrun[udep * N_SP + sp],
    cpU4ePrun[cp * N_U4 + udepToU4e[udep]],
    udepU4cPrun[udep * N_U4 + cpToU4c[cp]]
  );
  if (h2 > maxD2) return;

  const lastFace1 = d1 > 0 ? MOVE_FACE[path1[d1 - 1]] : 6;
  const perLeafCap = bestMoves === null ? 600_000 : 60_000;
  p2Limit = nodesUsed + perLeafCap;
  for (let d2 = h2; d2 <= maxD2 && d1 + d2 < bestLen; d2++) {
    if (search2Root(cp, udep, sp, d2, lastFace1)) {
      recordSolution(d1, d2);
      return;
    }
    if (nodesUsed >= roundLimit || nodesUsed >= p2Limit) return;
  }
}

function search1(
  twist: number,
  flip: number,
  slice: number,
  rem: number,
  prevFace: number,
  depth: number
): void {
  if (nodesUsed >= roundLimit) return;
  const baseT = twist * 18;
  const baseF = flip * 18;
  const baseS = slice * 18;

  if (rem === 1) {
    const moves = P1_LAST_MOVES[prevFace];
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      if (twistMove[baseT + m] === 0 && flipMove[baseF + m] === 0 && sliceMove[baseS + m] === 0) {
        path1[depth] = m;
        if (syncedDepth > depth) syncedDepth = depth;
        tryPhase2(depth + 1);
        if (nodesUsed >= roundLimit || bestLen <= 14) return;
      }
    }
    return;
  }

  nodesUsed++;
  if (nodesUsed >= roundLimit) return;

  const moves = P1_NEXT_MOVES[prevFace];
  if (rem === 2) {
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const nf = flipMove[baseF + m];
      if (flipDist1D[nf] > 1) continue;
      const ns = sliceMove[baseS + m];
      if (sliceDist1D[ns] > 1) continue;
      const nt = twistMove[baseT + m];
      if (twistDist1D[nt] > 1) continue;
      if (nt === 0 && nf === 0 && ns === 0) continue;
      if (twistFlipPrun[(nt << 11) | nf] > 1 || twistSlicePrun[nt * N_SLICE + ns] > 1 || flipSlicePrun[nf * N_SLICE + ns] > 1) continue;
      path1[depth] = m;
      if (syncedDepth > depth) syncedDepth = depth;
      const lmoves = P1_LAST_MOVES[MOVE_FACE[m]];
      const bT2 = nt * 18;
      const bF2 = nf * 18;
      const bS2 = ns * 18;
      for (let j = 0; j < lmoves.length; j++) {
        const m2 = lmoves[j];
        if (twistMove[bT2 + m2] === 0 && flipMove[bF2 + m2] === 0 && sliceMove[bS2 + m2] === 0) {
          path1[depth + 1] = m2;
          if (syncedDepth > depth + 1) syncedDepth = depth + 1;
          tryPhase2(depth + 2);
          if (nodesUsed >= roundLimit || bestLen <= 14) return;
        }
      }
    }
    return;
  }

  if (rem === 3) {
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const nf = flipMove[baseF + m];
      if (flipDist1D[nf] > 2) continue;
      const ns = sliceMove[baseS + m];
      if (sliceDist1D[ns] > 2) continue;
      const nt = twistMove[baseT + m];
      if (twistDist1D[nt] > 2) continue;
      if (twistFlipPrun[(nt << 11) | nf] >= 3 || twistSlicePrun[nt * N_SLICE + ns] >= 3 || flipSlicePrun[nf * N_SLICE + ns] >= 3) continue;
      if (nt === 0 && nf === 0 && ns === 0) continue;
      path1[depth] = m;
      if (syncedDepth > depth) syncedDepth = depth;
      search1(nt, nf, ns, 2, MOVE_FACE[m], depth + 1);
      if (nodesUsed >= roundLimit || bestLen <= 14) return;
    }
    return;
  }

  if (rem <= 9) {
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const nt = twistMove[baseT + m];
      const nf = flipMove[baseF + m];
      if (twistFlipPrun[(nt << 11) | nf] >= rem) continue;
      const ns = sliceMove[baseS + m];
      const fss = fsToSym[nf * N_SLICE + ns];
      const hIdx = (fss >>> 4) * N_TWIST + twistSym[(nt << 4) | (fss & 15)];
      if (((hugePrun[hIdx >>> 1] >>> ((hIdx & 1) << 2)) & 15) >= rem) continue;
      if (nt === 0 && nf === 0 && ns === 0) continue;
      path1[depth] = m;
      if (syncedDepth > depth) syncedDepth = depth;
      search1(nt, nf, ns, rem - 1, MOVE_FACE[m], depth + 1);
      if (nodesUsed >= roundLimit || bestLen <= 14) return;
    }
    return;
  }

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const nt = twistMove[baseT + m];
    const nf = flipMove[baseF + m];
    if (twistFlipPrun[(nt << 11) | nf] >= rem) continue;
    const ns = sliceMove[baseS + m];
    if (twistSlicePrun[nt * N_SLICE + ns] >= rem || flipSlicePrun[nf * N_SLICE + ns] >= rem) continue;
    if (nt === 0 && nf === 0 && ns === 0) continue;
    path1[depth] = m;
    if (syncedDepth > depth) syncedDepth = depth;
    search1(nt, nf, ns, rem - 1, MOVE_FACE[m], depth + 1);
    if (nodesUsed >= roundLimit || bestLen <= 14) return;
  }
}

interface OrientState {
  twist: number;
  flip: number;
  slice: number;
  ss: number;
  cp: number;
  u1: number;
  u2: number;
  u3: number;
  h1: number;
}

function makeOrientState(c: Cubie): OrientState {
  const twist = getTwist(c);
  const flip = getFlip(c);
  const ss = getSliceSorted(c);
  const slice = (ss / 24) | 0;
  const h1 = Math.max(
    twistSlicePrun[twist * N_SLICE + slice],
    flipSlicePrun[flip * N_SLICE + slice],
    twistFlipPrun[(twist << 11) | flip]
  );
  return {
    twist,
    flip,
    slice,
    ss,
    cp: getCp(c),
    u1: getPos3(c, 0, 1, 2),
    u2: getPos3(c, 3, 4, 5),
    u3: getPos2(c, 6, 7),
    h1,
  };
}

function solveCube(root: Cubie, nodeBudget: number): number[] | null {
  if (isCubieSolved(root)) return [];

  const invRoot = invertCubie(root);
  const r1 = multiplyCubie(multiplyCubie(S1_CUBIE, root), S2_CUBIE);
  const r2 = multiplyCubie(multiplyCubie(S2_CUBIE, root), S1_CUBIE);
  const ir1 = multiplyCubie(multiplyCubie(S1_CUBIE, invRoot), S2_CUBIE);
  const ir2 = multiplyCubie(multiplyCubie(S2_CUBIE, invRoot), S1_CUBIE);

  const states: OrientState[] = [
    makeOrientState(root),
    makeOrientState(r1),
    makeOrientState(r2),
    makeOrientState(invRoot),
    makeOrientState(ir1),
    makeOrientState(ir2),
  ];

  nodesUsed = 0;
  cubeLimit = nodeBudget;
  bestLen = 99;
  bestMoves = null;
  const hardLimit = nodeBudget * 5;

  let minH1 = 99;
  for (let o = 0; o < 6; o++) {
    if (states[o].h1 < minH1) minH1 = states[o].h1;
  }

  for (let d1 = minH1; d1 < bestLen && d1 <= 16 && bestLen > 14; d1++) {
    if (bestMoves !== null) {
      if (nodesUsed >= cubeLimit) break;
      if (d1 >= 14 && bestLen <= 15) break;
      if (d1 >= 14 && bestLen === 16) {
        cubeLimit = Math.min(cubeLimit, Math.max(nodesUsed + 1_000_000, 5_500_000));
      }
    }
    curD1 = d1;
    let remActive = 0;
    for (let o = 0; o < 6; o++) if (states[o].h1 <= d1) remActive++;

    for (let o = 0; o < 6 && d1 < bestLen && bestLen > 14; o++) {
      const st = states[o];
      if (st.h1 > d1) continue;
      if (bestMoves !== null && nodesUsed >= cubeLimit) break;

      if (nodesUsed < cubeLimit) {
        const share = Math.max(20_000, ((cubeLimit - nodesUsed) / remActive) | 0);
        roundLimit = nodesUsed + share;
      } else {
        roundLimit = hardLimit;
      }
      remActive--;

      curOrient = o;
      curRootCp = st.cp;
      curRootSs = st.ss;
      curRootU1 = st.u1;
      curRootU2 = st.u2;
      curRootU3 = st.u3;
      stackCp[0] = st.cp;
      stackSs[0] = st.ss;
      syncedDepth = 0;

      if (d1 === 0) {
        tryPhase2(0);
      } else {
        search1(st.twist, st.flip, st.slice, d1, 6, 0);
      }
    }
  }

  return bestMoves;
}

function simplifyMoves(moves: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < moves.length; i++) {
    let m = moves[i];
    let f = MOVE_FACE[m];
    let p = (m % 3) + 1; // 1, 2, 3
    if (out.length > 0 && MOVE_FACE[out[out.length - 1]] === f) {
      const prevP = (out.pop()! % 3) + 1;
      const sumP = (prevP + p) & 3;
      if (sumP !== 0) out.push(f * 3 + sumP - 1);
    } else if (
      out.length >= 2 &&
      MOVE_FACE[out[out.length - 2]] === f &&
      Math.abs(MOVE_FACE[out[out.length - 1]] - f) === 3
    ) {
      const mid = out.pop()!;
      const prevP = (out.pop()! % 3) + 1;
      const sumP = (prevP + p) & 3;
      if (sumP !== 0) out.push(f * 3 + sumP - 1);
      out.push(mid);
    } else {
      out.push(m);
    }
  }
  return out;
}

function verifyAndFormat(facelets: string, moves: number[] | null): string | null {
  if (moves === null) return null;
  const clean = simplifyMoves(moves);
  let c = fromFacelets(facelets);
  for (let i = 0; i < clean.length; i++) {
    c = multiplyCubie(c, MOVES[clean[i]]);
  }
  if (!isCubieSolved(c) || toFacelets(c) !== SOLVED_FACELETS) return null;
  return clean.map((m) => MOVE_NAMES[m]).join(' ');
}

function solveInstance(facelets: string, budget: number): { sol: string; used: number } {
  const root = fromFacelets(facelets);
  let moves = solveCube(root, budget);
  let out = verifyAndFormat(facelets, moves);
  if (out !== null) return { sol: out, used: nodesUsed };

  // Fallback with much larger deterministic budget if needed
  moves = solveCube(root, 60_000_000);
  out = verifyAndFormat(facelets, moves);
  if (out !== null) return { sol: out, used: nodesUsed };

  throw new Error('Failed to solve cube');
}

function main(): void {
  buildTables();
  const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const ids = readdirSync(inputDir).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  let remTotal = Math.max(1, ids.length) * 6_000_000;
  for (let idx = 0; idx < ids.length; idx++) {
    const id = ids[idx];
    const remCubes = ids.length - idx;
    const cubeBudget = Math.min(9_500_000, Math.floor(remTotal / remCubes));
    const facelets = readFileSync(join(inputDir, id, 'cube.txt'), 'utf8').trim();
    const { sol, used } = solveInstance(facelets, cubeBudget);
    remTotal = Math.max(remCubes - 1, remTotal - used);
    const outDir = join(outputDir, id);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'solution.txt'), sol, 'utf8');
  }
}

main();
