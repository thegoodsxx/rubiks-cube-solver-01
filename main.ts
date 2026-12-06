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

const twistMove = new Uint16Array(N_TWIST * 18);
const flipMove = new Uint16Array(N_FLIP * 18);
const sliceSortedMove = new Uint16Array(N_SLICE_SORTED * 18);
const sliceMove = new Uint16Array(N_SLICE * 18);
const cpMove = new Uint16Array(N_CP * 18);
const cpP2Move = new Uint16Array(N_CP * 10);
const udepMove = new Uint16Array(N_UDEP * 10);
const spMove = new Uint8Array(N_SP * 10);
const pos3Move = new Uint16Array(1728 * 18);
const pos2Move = new Uint16Array(144 * 18);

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

  for (let ss = 0; ss < N_SLICE_SORTED; ss++) {
    setSliceSorted(tmp, ss);
    for (let m = 0; m < 18; m++) {
      const prod = multiplyCubie(tmp, MOVES[m]);
      sliceSortedMove[ss * 18 + m] = getSliceSorted(prod);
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

  for (let cp = 0; cp < N_CP; cp++) {
    setCp(tmp, cp);
    for (let m = 0; m < 18; m++) {
      const mv = MOVES[m];
      const ncp = new Uint8Array(8);
      for (let i = 0; i < 8; i++) ncp[i] = tmp.cp[mv.cp[i]];
      cpMove[cp * 18 + m] = rankPerm(ncp, 8);
    }
    for (let p2m = 0; p2m < 10; p2m++) {
      cpP2Move[cp * 10 + p2m] = cpMove[cp * 18 + P2_TO_FULL[p2m]];
    }
  }

  for (let udep = 0; udep < N_UDEP; udep++) {
    setUdep(tmp, udep);
    for (let p2m = 0; p2m < 10; p2m++) {
      const mv = MOVES[P2_TO_FULL[p2m]];
      const nep = new Uint8Array(8);
      for (let i = 0; i < 8; i++) nep[i] = tmp.ep[mv.ep[i]];
      udepMove[udep * 10 + p2m] = rankPerm(nep, 8);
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
const twistSlicePrun = new Uint8Array(N_TWIST * N_SLICE);
const flipSlicePrun = new Uint8Array(N_FLIP * N_SLICE);
const cpSpPrun = new Uint8Array(N_CP * N_SP);
const udepSpPrun = new Uint8Array(N_UDEP * N_SP);

function buildBfs2D(
  table: Uint8Array,
  nB: number,
  moveA: Uint16Array,
  moveB: Uint16Array,
  stride: number
): void {
  table.fill(255);
  table[0] = 0;
  const queue = new Int32Array(table.length);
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

function buildBfsUdepSp(): void {
  udepSpPrun.fill(255);
  udepSpPrun[0] = 0;
  const queue = new Int32Array(udepSpPrun.length);
  let head = 0;
  let tail = 1;
  queue[0] = 0;
  while (head < tail) {
    const idx = queue[head++];
    const dist = udepSpPrun[idx] + 1;
    const udep = (idx / N_SP) | 0;
    const sp = idx - udep * N_SP;
    const baseA = udep * 10;
    const baseB = sp * 10;
    for (let m = 0; m < 10; m++) {
      const nIdx = udepMove[baseA + m] * N_SP + spMove[baseB + m];
      if (udepSpPrun[nIdx] === 255) {
        udepSpPrun[nIdx] = dist;
        queue[tail++] = nIdx;
      }
    }
  }
}

function buildTables(): void {
  buildMoveTables();
  buildBfs2D(twistSlicePrun, N_SLICE, twistMove, sliceMove, 18);
  buildBfs2D(flipSlicePrun, N_SLICE, flipMove, sliceMove, 18);
  buildBfs2D(cpSpPrun, N_SP, cpP2Move, spMove as unknown as Uint16Array, 10);
  buildBfsUdepSp();
}

// --- Solver state ---
const MAX_DEPTH = 32;
const path1 = new Int32Array(MAX_DEPTH);
const path2 = new Int32Array(MAX_DEPTH);
const epBuf = new Uint8Array(8);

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
  isRoot: boolean,
  depth2: number,
  budget: { nodes: number; limit: number }
): boolean {
  if (rem === 0) {
    return cp === 0 && udep === 0 && sp === 0;
  }
  const h = Math.max(cpSpPrun[cp * N_SP + sp], udepSpPrun[udep * N_SP + sp]);
  if (h > rem) return false;
  if (budget.nodes >= budget.limit) return false;
  budget.nodes++;

  const baseCp = cp * 10;
  const baseUd = udep * 10;
  const baseSp = sp * 10;
  for (let m2 = 0; m2 < 10; m2++) {
    const face = P2_FACE[m2];
    if (face === prevFace) continue;
    if (!isRoot && prevFace - face === 3) continue;
    path2[depth2] = P2_TO_FULL[m2];
    if (
      search2(
        cpP2Move[baseCp + m2],
        udepMove[baseUd + m2],
        spMove[baseSp + m2],
        rem - 1,
        face,
        false,
        depth2 + 1,
        budget
      )
    ) {
      return true;
    }
    if (budget.nodes >= budget.limit) return false;
  }
  return false;
}

function solveCube(root: Cubie, nodeLimit: number): number[] | null {
  if (isCubieSolved(root)) return [];

  const rootTwist = getTwist(root);
  const rootFlip = getFlip(root);
  const rootSliceSorted = getSliceSorted(root);
  const rootSlice = (rootSliceSorted / 24) | 0;
  const rootCp = getCp(root);
  const rootUrToUl = getPos3(root, 0, 1, 2);
  const rootUbToDf = getPos3(root, 3, 4, 5);
  const rootDlToDb = getPos2(root, 6, 7);

  let bestLen = 99;
  let bestMoves: number[] | null = null;
  const budget = { nodes: 0, limit: nodeLimit };

  function tryPhase2(d1: number): void {
    let cp = rootCp;
    let ss = rootSliceSorted;
    let u1 = rootUrToUl;
    let u2 = rootUbToDf;
    let u3 = rootDlToDb;
    for (let i = 0; i < d1; i++) {
      const m = path1[i];
      const off = m;
      cp = cpMove[cp * 18 + off];
      ss = sliceSortedMove[ss * 18 + off];
      u1 = pos3Move[u1 * 18 + off];
      u2 = pos3Move[u2 * 18 + off];
      u3 = pos2Move[u3 * 18 + off];
    }
    const sp = ss; // slice is 0 at G1
    const udep = udepFromPos(u1, u2, u3);
    const h2 = Math.max(cpSpPrun[cp * N_SP + sp], udepSpPrun[udep * N_SP + sp]);
    const maxD2 = Math.min(18, bestLen - 1 - d1);
    if (h2 > maxD2) return;

    const lastFace1 = d1 > 0 ? ((path1[d1 - 1] / 3) | 0) : -1;
    for (let d2 = h2; d2 <= maxD2; d2++) {
      if (search2(cp, udep, sp, d2, lastFace1, true, 0, budget)) {
        bestLen = d1 + d2;
        const sol = new Array<number>(bestLen);
        for (let i = 0; i < d1; i++) sol[i] = path1[i];
        for (let i = 0; i < d2; i++) sol[d1 + i] = path2[i];
        bestMoves = sol;
        return;
      }
      if (bestMoves !== null && budget.nodes >= budget.limit) return;
    }
  }

  function search1(
    twist: number,
    flip: number,
    slice: number,
    rem: number,
    prevFace: number,
    depth: number,
    d1Target: number
  ): void {
    if (bestMoves !== null && budget.nodes >= budget.limit) return;
    if (rem === 0) {
      if (twist === 0 && flip === 0 && slice === 0) {
        tryPhase2(d1Target);
      }
      return;
    }
    if (twist === 0 && flip === 0 && slice === 0) return;

    const h = Math.max(
      twistSlicePrun[twist * N_SLICE + slice],
      flipSlicePrun[flip * N_SLICE + slice]
    );
    if (h > rem) return;

    budget.nodes++;
    const baseT = twist * 18;
    const baseF = flip * 18;
    const baseS = slice * 18;

    if (rem === 1) {
      for (let i = 0; i < 8; i++) {
        const m = NON_G1_MOVES[i];
        const face = (m / 3) | 0;
        if (face === prevFace || prevFace - face === 3) continue;
        const nt = twistMove[baseT + m];
        const nf = flipMove[baseF + m];
        const ns = sliceMove[baseS + m];
        if (nt === 0 && nf === 0 && ns === 0) {
          path1[depth] = m;
          tryPhase2(d1Target);
          if (bestMoves !== null && budget.nodes >= budget.limit) return;
        }
      }
      return;
    }

    for (let m = 0; m < 18; m++) {
      const face = (m / 3) | 0;
      if (face === prevFace || prevFace - face === 3) continue;
      path1[depth] = m;
      search1(
        twistMove[baseT + m],
        flipMove[baseF + m],
        sliceMove[baseS + m],
        rem - 1,
        face,
        depth + 1,
        d1Target
      );
      if (bestMoves !== null && budget.nodes >= budget.limit) return;
    }
  }

  const h1Root = Math.max(
    twistSlicePrun[rootTwist * N_SLICE + rootSlice],
    flipSlicePrun[rootFlip * N_SLICE + rootSlice]
  );

  for (let d1 = h1Root; d1 < bestLen && d1 <= 12; d1++) {
    search1(rootTwist, rootFlip, rootSlice, d1, -1, 0, d1);
    if (bestMoves !== null && budget.nodes >= budget.limit) break;
  }

  return bestMoves;
}

function verifyAndFormat(facelets: string, moves: number[] | null): string | null {
  if (moves === null) return null;
  let c = fromFacelets(facelets);
  for (let i = 0; i < moves.length; i++) {
    c = multiplyCubie(c, MOVES[moves[i]]);
  }
  if (!isCubieSolved(c) || toFacelets(c) !== SOLVED_FACELETS) return null;
  return moves.map((m) => MOVE_NAMES[m]).join(' ');
}

function solveInstance(facelets: string): string {
  const root = fromFacelets(facelets);
  let moves = solveCube(root, 4_000_000);
  let out = verifyAndFormat(facelets, moves);
  if (out !== null) return out;

  // Fallback with much larger deterministic budget if needed
  moves = solveCube(root, 40_000_000);
  out = verifyAndFormat(facelets, moves);
  if (out !== null) return out;

  throw new Error('Failed to solve cube');
}

function main(): void {
  buildTables();
  const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const ids = readdirSync(inputDir).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const id of ids) {
    const facelets = readFileSync(join(inputDir, id, 'cube.txt'), 'utf8').trim();
    const solution = solveInstance(facelets);
    const outDir = join(outputDir, id);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'solution.txt'), solution, 'utf8');
  }
}

main();
