import { range, rngFor, shuffle, type Hint } from './common.ts';

// Potluck: a crossword with fruit. Every row and every column holds one basket from the list, in any order.

/** given: the fruit that comes with the level, or -1. Lines are the rows, then the columns. */
export interface PotLevel { n: number; f: number; baskets: number[][]; given: number[]; sol: number[]; order: number[] }
export const FRUIT = ['strawberry', 'lemon', 'blueberry', 'pear', 'orange'];

const config = (l: number) => l < 2 ? { n: 3, f: 4, min: 3 } : l < 4 ? { n: 3, f: 4, min: 1 } : l < 8 ? { n: 4, f: 5, min: 5 } : l < 14 ? { n: 4, f: 5, min: 3 } : { n: 4, f: 5, min: 0 };

function perms(m: number[]): number[][] {
  const out: number[][] = [];
  const go = (a: number[], rest: number[]) => { if (!rest.length) { out.push(a); return; } rest.forEach((x, i) => { if (!i || rest[i - 1] !== x) go([...a, x], rest.filter((_, j) => j !== i)); }); };
  go([], [...m].sort()); return out;
}
export const lines = (n: number) => [...range(n).map(i => range(n).map(j => i * n + j)), ...range(n).map(j => range(n).map(i => i * n + j))];

/** Works the level out step by step and never guesses. `why[i]` is the line that settled `order[i]`. null: it can't be finished from here. */
export function solve(n: number, f: number, baskets: number[][], given: number[]) {
  const L = lines(n), P = baskets.map(perms), full = (1 << f) - 1, order: number[] = [], why: number[] = [];
  const dom = range(n * n).map(i => given[i] >= 0 ? 1 << given[i] : full), can = L.map(() => new Set(range(2 * n)));
  const single = (x: number) => (x & x - 1) === 0;
  let ch = true;
  while (ch) {
    ch = false;
    for (let l = 0; l < L.length; l++) {
      const sup = Array<number>(n).fill(0);
      for (const b of [...can[l]]) {
        let ok = false;
        for (const q of P[b]) if (q.every((v, i) => dom[L[l][i]] >> v & 1)) { ok = true; q.forEach((v, i) => sup[i] |= 1 << v); }
        if (!ok) { can[l].delete(b); ch = true; }
      }
      if (!can[l].size) return null;
      L[l].forEach((x, i) => { const z = dom[x] & sup[i]; if (z !== dom[x]) { dom[x] = z; ch = true; if (single(z)) { order.push(x); why.push(l); } } });
    }
    for (let l = 0; l < L.length; l++) if (can[l].size === 1) { const [b] = can[l]; can.forEach((s, m) => { if (m !== l && s.delete(b)) ch = true; }); }
    for (let b = 0; b < 2 * n; b++) { const w = can.filter(s => s.has(b)); if (!w.length) return null; if (w.length === 1 && w[0].size > 1) { w[0].clear(); w[0].add(b); ch = true; } }
  }
  return { solved: dom.every(single), order, why };
}

export function gen(level: number): PotLevel {
  const { n, f, min } = config(level), r = rngFor(level * 3 + 2);
  for (;;) {
    const sol = range(n * n).map(() => r() * f | 0), b = lines(n).map(l => l.map(x => sol[x]).sort());
    if (new Set(b.map(x => x.join())).size < 2 * n || b.some(x => new Set(x).size < 2)) continue;
    const baskets = shuffle(b, r); let given = [...sol], left = n * n;
    for (const x of shuffle(range(n * n), r)) { if (left <= min) break; const t = [...given]; t[x] = -1; if (solve(n, f, baskets, t)?.solved) { given = t; left--; } }
    if (left > Math.max(min, n + 1)) continue;
    return { n, f, baskets, given, sol, order: solve(n, f, baskets, given)!.order };
  }
}

export const blank = (p: PotLevel) => [...p.given];
export const fits = (p: PotLevel, b: number[]) => b.length === p.n * p.n && b.every((v, x) => p.given[x] >= 0 ? v === p.given[x] : v >= -1 && v < p.f);
/** For every line: the basket it matches plus 1, 0 while it has gaps, -1 when it's full of the wrong fruit or repeats a basket. */
export function lineState(p: PotLevel, b: number[]): number[] {
  const names = p.baskets.map(t => t.join()), L = lines(p.n).map(l => { const v = l.map(x => b[x]); return v.includes(-1) ? null : names.indexOf([...v].sort().join()); });
  return L.map((t, l) => t === null ? 0 : t < 0 || L.some((o, m) => m !== l && o === t) ? -1 : t + 1);
}
/** The baskets that could still go in a line, going by the fruit in it and the baskets already used. */
export function basketsFor(p: PotLevel, b: number[], line: number): number[] {
  const st = lineState(p, b), have = lines(p.n)[line].map(x => b[x]).filter(v => v >= 0);
  return range(2 * p.n).filter(i => {
    if (st.some((s, l) => l !== line && s === i + 1)) return false;
    const rest = [...p.baskets[i]]; return have.every(v => { const j = rest.indexOf(v); if (j < 0) return false; rest.splice(j, 1); return true; });
  });
}
export const solved = (p: PotLevel, b: number[]) => lineState(p, b).every(x => x > 0);
export const full = (_: PotLevel, b: number[]) => !b.includes(-1);
export const lineName = (n: number, l: number) => l < n ? `row ${l + 1}` : `column ${l - n + 1}`;

export function hint(p: PotLevel, b: number[]): Hint | null {
  const wrong = b.findIndex((v, i) => v >= 0 && v !== p.sol[i]);
  if (wrong >= 0) return { text: `This ${FRUIT[b[wrong]]} doesn't belong here.`, button: 'Take it out', wrong: true, cells: [wrong], clues: [], move: { x: wrong, v: -1 } };
  const s = solve(p.n, p.f, p.baskets, b); if (!s?.order.length) return null;
  const x = s.order[0], line = s.why[0];
  return { text: `Look at ${lineName(p.n, line)}. Only one fruit can go in the glowing square.`, button: 'Show me', wrong: false, cells: [x], clues: [], line, move: { x, v: p.sol[x] } };
}
