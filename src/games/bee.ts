import { range, rngFor, shuffle, type Hint } from './common.ts';

// Beeline: flowers are hidden on the board, and every bee knows its nearest one. Steps go up, down and sideways.

/** c: the color it knows, or -1 for a white bee. d: how many steps away, or 0 when it doesn't know. */
export interface Bee { p: number; c: number; d: number }
export interface BeeLevel { n: number; k: number; clues: Bee[]; sol: number[]; order: number[] }

/** On the board: a flower is its color, 0 to k-1. */
export const EMPTY = -1, CROSS = 9;
export const COLORS = ['pink', 'yellow', 'blue', 'purple', 'orange'];
export const dist = (n: number, a: number, b: number) => Math.abs((a / n | 0) - (b / n | 0)) + Math.abs(a % n - b % n);

const config = (l: number) => l < 2 ? { n: 5, k: 3, mix: [1, 0, 0], extra: 1 } : l < 4 ? { n: 5, k: 4, mix: [.5, .5, 0], extra: 1 } : l < 7 ? { n: 6, k: 4, mix: [.3, .4, .3], extra: 1 } : l < 12 ? { n: 6, k: 5, mix: [.2, .45, .35], extra: 1 } : { n: 7, k: 5, mix: [.1, .5, .4], extra: 0 };

/** Works the level out step by step and never guesses. `known` holds flowers already found, by color, and no flower is on a `taken` square. null: the clues contradict each other. */
export function solve(n: number, k: number, clues: Bee[], known: number[] = [], taken = clues) {
  const D = (a: number, b: number) => dist(n, a, b), hives = new Set(taken.map(q => q.p));
  const cand = range(k).map(c => known[c] >= 0 ? [known[c]] : range(n * n).filter(x => !hives.has(x))), order: number[] = [], done = new Set<number>();
  let ch = true;
  const keep = (c: number, f: (x: number) => boolean) => { const z = cand[c].filter(f); if (z.length < cand[c].length) { cand[c] = z; ch = true; } };
  while (ch) {
    ch = false;
    for (const { p, c, d } of clues) {
      if (c >= 0 && d) range(k).forEach(o => keep(o, x => o === c ? D(p, x) === d : D(p, x) > d));
      else if (c >= 0) {
        for (let o = 0; o < k; o++) if (o !== c) {
          const far = Math.max(...cand[o].map(x => D(p, x))); keep(c, x => D(p, x) < far);
          const near = Math.min(...cand[c].map(x => D(p, x))); keep(o, x => D(p, x) > near);
        }
      } else {
        range(k).forEach(o => keep(o, x => D(p, x) >= d));
        const can = range(k).filter(o => cand[o].some(x => D(p, x) === d));
        if (can.length === 1) keep(can[0], x => D(p, x) === d);
        if (!can.length) return null;
      }
      if (cand.some(z => !z.length)) return null;
    }
    for (let c = 0; c < k; c++) if (cand[c].length === 1 && !done.has(c)) { done.add(c); order.push(c); const x = cand[c][0]; range(k).forEach(o => o !== c && keep(o, y => y !== x)); }
    if (cand.some(z => !z.length)) return null;
  }
  return { solved: done.size === k, order, cand };
}

export function gen(level: number): BeeLevel {
  const { n, k, mix, extra } = config(level), r = rngFor(level * 3 + 1);
  for (;;) {
    const sol = shuffle(range(n * n), r).slice(0, k), pool: Bee[] = [];
    for (const p of range(n * n)) {
      if (sol.includes(p)) continue;
      const ds = sol.map(s => dist(n, p, s)), d = Math.min(...ds), c = ds.indexOf(d), uniq = ds.filter(x => x === d).length === 1;
      const t = r(); if (t < mix[0] + mix[1]) { if (uniq) pool.push({ p, c, d: t < mix[0] ? d : 0 }); } else pool.push({ p, c: -1, d });
    }
    shuffle(pool, r);
    // a bee that touches its own flower and gives a number is nearly a giveaway
    let clues = pool.filter(q => !(q.d === 1 && level > 1));
    if (!solve(n, k, clues)?.solved) continue;
    const cut: Bee[] = [];
    for (const q of [...clues]) { const t = clues.filter(x => x !== q); if (solve(n, k, t)?.solved) { clues = t; cut.push(q); } }
    clues.push(...cut.slice(0, extra));
    if (clues.length > n + 4) continue;
    return { n, k, clues, sol, order: solve(n, k, clues)!.order };
  }
}

export const blank = (p: BeeLevel) => Array<number>(p.n * p.n).fill(EMPTY);
export const beeAt = (p: BeeLevel, x: number) => p.clues.find(q => q.p === x);
export const fits = (p: BeeLevel, b: number[]) => b.length === p.n * p.n && b.every((v, x) => v === EMPTY || !beeAt(p, x) && (v === CROSS || v >= 0 && v < p.k && b.indexOf(v) === x));

/** Whose ground each square is: the color of the closest planted flower, or -1 on a tie. */
export function ground(p: BeeLevel, b: number[]): number[] {
  const on = range(p.k).filter(c => b.includes(c)).map(c => ({ c, x: b.indexOf(c) }));
  return range(p.n * p.n).map(x => {
    const D = on.map(o => dist(p.n, x, o.x)), m = Math.min(...D), near = on.filter((_, i) => D[i] === m);
    return near.length === 1 ? near[0].c : -1;
  });
}
/** 1 the bee agrees with the board, -1 it cannot be right, 0 too early to say. */
export function mood(p: BeeLevel, b: number[], q: Bee): number {
  const D = range(p.k).map(c => b.includes(c) ? dist(p.n, q.p, b.indexOf(c)) : 99), m = Math.min(...D), all = !D.includes(99);
  if (q.c >= 0) {
    const d = D[q.c];
    if (q.d && d < 99 && d !== q.d || D.some((x, i) => i !== q.c && x < 99 && (q.d && x <= q.d || d < 99 && x <= d))) return -1;
    return d < 99 && (all || q.d) ? 1 : 0;
  }
  return m < q.d ? -1 : m === q.d ? 1 : all ? -1 : 0;
}
export const solved = (p: BeeLevel, b: number[]) => range(p.k).every(c => b.includes(c)) && p.clues.every(q => mood(p, b, q) > 0);
export const full = (p: BeeLevel, b: number[]) => range(p.k).every(c => b.includes(c));

export const steps = (d: number) => `${d} ${d === 1 ? 'step' : 'steps'}`;
/** What one bee says, in words. */
export const says = (q: Bee) => {
  const C = q.c >= 0 ? COLORS[q.c] : '', Cap = C && C[0].toUpperCase() + C.slice(1);
  return q.c < 0 ? `Some flower is exactly ${steps(q.d)} away. None are closer.` : q.d ? `${Cap} is exactly ${steps(q.d)} away. All the others are farther.` : `${Cap} is this bee's closest flower. It doesn't know how far.`;
};

export function hint(p: BeeLevel, b: number[]): Hint | null {
  const bad = range(p.k).find(c => b.includes(c) && b.indexOf(c) !== p.sol[c]);
  if (bad !== undefined) { const x = b.indexOf(bad); return { text: `The ${COLORS[bad]} flower doesn't belong here.`, button: 'Dig it up', wrong: true, cells: [x], clues: [], move: { x, v: EMPTY } }; }
  const crossed = p.sol.find(s => b[s] === CROSS);
  if (crossed !== undefined) return { text: 'This crossed-out square has a flower after all.', button: 'Clear it', wrong: true, cells: [crossed], clues: [], move: { x: crossed, v: EMPTY } };
  const known = range(p.k).map(c => b.indexOf(c));
  // the flower that takes the fewest bees to find from here, and those bees
  let best: { c: number; need: Bee[] } | undefined;
  for (const c of range(p.k)) {
    if (known[c] >= 0) continue;
    let need = p.clues;
    // bees that are left out still take up their squares
    const pins = (q: Bee[]) => solve(p.n, p.k, q, known, p.clues)?.cand[c].length === 1;
    if (!pins(need)) continue;
    for (const q of p.clues) { const t = need.filter(x => x !== q); if (pins(t)) need = t; }
    if (!best || need.length < best.need.length) best = { c, need };
  }
  if (!best) return null;
  const { c, need } = best, m = need.length;
  return { text: m ? `You can find ${COLORS[c]} now. ${m === 1 ? 'This bee is' : `These ${m} bees are`} all you need.` : `There's only one square left for ${COLORS[c]}.`, button: 'Show me', wrong: false, cells: [], clues: need.map(q => q.p), move: { x: p.sol[c], v: c } };
}
