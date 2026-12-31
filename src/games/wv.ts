import { range, rngFor, shuffle, type Hint } from './common.ts';

// Overlap: every row and every column is a ribbon, and one of the two is on top where they cross.
// A number is the size of the patch of one color that its square is in.

export interface Patch { p: number; v: number }
/** R and C: the colors of the rows and the columns. sol: ROW or COL for every square. */
export interface WvLevel { n: number; k: number; R: number[]; C: number[]; clues: Patch[]; sol: number[]; order: number[] }
/** On the board: which ribbon is on top. */
export const OPEN = 0, ROW = 1, COL = 2;
export const RIBBONS = ['pink', 'yellow', 'teal', 'blue'];

const config = (l: number) => l < 2 ? { n: 4, k: 3, extra: 2 } : l < 4 ? { n: 5, k: 3, extra: 2 } : l < 8 ? { n: 5, k: 4, extra: 1 } : l < 14 ? { n: 6, k: 4, extra: 1 } : { n: 6, k: 4, extra: 0 };
const neighbors = (n: number, x: number) => [x >= n ? x - n : -1, x < n * n - n ? x + n : -1, x % n ? x - 1 : -1, x % n < n - 1 ? x + 1 : -1].filter(y => y >= 0);
function flood(n: number, x: number, ok: (z: number) => boolean) { const seen = new Set([x]); for (const y of seen) for (const z of neighbors(n, y)) if (!seen.has(z) && ok(z)) seen.add(z); return seen; }

/** The first number that can no longer be right, if any. */
function broken(n: number, R: number[], C: number[], clues: Patch[], st: number[]): Patch | undefined {
  const O = range(n * n).map(x => { const a = R[x / n | 0], b = C[x % n]; return st[x] === ROW || a === b ? [a] : st[x] === COL ? [b] : [a, b]; });
  return clues.find(({ p, v }) => !O[p].some(c => {
    const sure = flood(n, p, z => O[z].length === 1 && O[z][0] === c);
    if (sure.size > v || clues.some(q => q.v !== v && sure.has(q.p))) return false;
    return flood(n, p, z => O[z].includes(c)).size >= v;
  }));
}
const isOpen = (n: number, R: number[], C: number[], st: number[], x: number) => !st[x] && R[x / n | 0] !== C[x % n];

/** Works the level out step by step and never guesses. null: it can't be finished from here. */
export function solve(n: number, R: number[], C: number[], clues: Patch[], from?: number[]) {
  const st = from ? [...from] : Array<number>(n * n).fill(OPEN), order: number[] = [], open = () => range(n * n).filter(x => isOpen(n, R, C, st, x));
  let ch = true;
  while (ch) {
    ch = false;
    for (const x of open()) {
      const [row, col] = [ROW, COL].map(v => { st[x] = v; return !!broken(n, R, C, clues, st); }); st[x] = OPEN;
      if (row && col) return null;
      if (row || col) { st[x] = row ? COL : ROW; order.push(x); ch = true; }
    }
  }
  return { solved: !open().length, order, st };
}

export function gen(level: number): WvLevel {
  const { n, k, extra } = config(level), r = rngFor(level * 3 + 3);
  const ends = () => { const a: number[] = []; while (a.length < n) { const c = r() * k | 0; if (c !== a.at(-1)) a.push(c); } return a; };
  for (;;) {
    const R = ends(), C = ends(), st = range(n * n).map(() => r() < .5 ? ROW : COL), col = range(n * n).map(x => st[x] === ROW ? R[x / n | 0] : C[x % n]);
    if (new Set([...R, ...C]).size < k || range(n * n).filter(x => R[x / n | 0] === C[x % n]).length > n * n * .4) continue;
    const all = shuffle(range(n * n), r).map(p => ({ p, v: flood(n, p, z => col[z] === col[p]).size }));
    if (Math.max(...all.map(q => q.v)) > 9) continue;
    let clues = all; if (!solve(n, R, C, clues)?.solved) continue;
    const cut: Patch[] = []; for (const q of all) { const t = clues.filter(x => x !== q); if (solve(n, R, C, t)?.solved) { clues = t; cut.push(q); } }
    clues = [...clues, ...cut.slice(0, extra)];
    const s = solve(n, R, C, clues)!; return { n, k, R, C, clues, sol: s.st, order: s.order };
  }
}

export const blank = (p: WvLevel) => Array<number>(p.n * p.n).fill(OPEN);
export const fits = (p: WvLevel, b: number[]) => b.length === p.n * p.n && b.every(v => v === OPEN || v === ROW || v === COL);
/** Both ribbons have the same color here, so there is nothing to choose. */
export const same = (p: WvLevel, x: number) => p.R[x / p.n | 0] === p.C[x % p.n];
export const colorAt = (p: WvLevel, b: number[], x: number) => same(p, x) || b[x] === ROW ? p.R[x / p.n | 0] : b[x] === COL ? p.C[x % p.n] : -1;
/** The squares of the patch that a square is in. Empty while its ribbon isn't chosen. */
export function patch(p: WvLevel, b: number[], x: number): number[] { const c = colorAt(p, b, x); return c < 0 ? [] : [...flood(p.n, x, z => colorAt(p, b, z) === c)]; }
/** 1 the number is right, -1 it can't be, 0 not yet. */
export function mood(p: WvLevel, b: number[], q: Patch): number {
  const c = colorAt(p, b, q.p); if (c < 0) return 0;
  const now = patch(p, b, q.p).length, most = flood(p.n, q.p, z => colorAt(p, b, z) === c || colorAt(p, b, z) < 0 && (p.R[z / p.n | 0] === c || p.C[z % p.n] === c)).size;
  return now > q.v || most < q.v ? -1 : now === q.v && most === now ? 1 : 0;
}
export const full = (p: WvLevel, b: number[]) => range(p.n * p.n).every(x => colorAt(p, b, x) >= 0);
export const solved = (p: WvLevel, b: number[]) => full(p, b) && p.clues.every(q => mood(p, b, q) > 0);

export function hint(p: WvLevel, b: number[]): Hint | null {
  const wrong = b.findIndex((v, x) => v && !same(p, x) && v !== p.sol[x]);
  if (wrong >= 0) return { text: 'The other ribbon should be on top here.', button: 'Flip it', wrong: true, cells: [wrong], clues: [], move: { x: wrong, v: p.sol[wrong] } };
  // a square where the wrong ribbon would spoil a number straight away, nearest to that number first
  let best: { x: number; q: Patch; far: number } | undefined;
  for (const x of range(p.n * p.n)) {
    if (!isOpen(p.n, p.R, p.C, b, x)) continue;
    const t = [...b]; t[x] = 3 - p.sol[x];
    const q = broken(p.n, p.R, p.C, p.clues, t); if (!q) continue;
    const far = Math.abs((x / p.n | 0) - (q.p / p.n | 0)) + Math.abs(x % p.n - q.p % p.n);
    if (!best || far < best.far) best = { x, q, far };
  }
  if (!best) return null;
  const { x, q } = best, bad = RIBBONS[p.sol[x] === ROW ? p.C[x % p.n] : p.R[x / p.n | 0]];
  return { text: x === q.p ? `Look at this ${q.v}. With ${bad} on top it could never work.` : `If ${bad} were on top here, the glowing ${q.v} could never work.`, button: 'Show me', wrong: false, cells: [x], clues: [q.p], move: { x, v: p.sol[x] } };
}
