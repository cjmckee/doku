import { climb, neighbors, range, rngFor, shuffle, type Climb, type Hint, type Rng } from './common.ts';
import { APART, PICKS } from './picks.ts';

// Beeline: flowers are hidden on the board, and every bee knows its nearest one. Steps go up, down and sideways, and around hedges.
// Later levels add torn bees, which have two flowers equally close, and moths, which know the farthest flower instead of the nearest.

/** c: the color it knows, or -1 for a white one. d: how many steps away, or 0 when it doesn't know. e: a torn bee's second color. far: it's a moth. */
export interface Bee { p: number; c: number; d: number; e?: number; far?: boolean }
/** walls: squares with a hedge. */
export interface BeeLevel { n: number; k: number; clues: Bee[]; sol: number[]; order: number[]; walls?: number[] }
type Ground = Pick<BeeLevel, 'n' | 'k' | 'walls'>;

/** On the board: a flower is its color, 0 to k-1. */
export const EMPTY = -1, CROSS = 9;
export const COLORS = ['pink', 'yellow', 'blue', 'purple', 'orange', 'teal'];

const walks = new WeakMap<number[], number[][]>();
/** Every distance on a board with hedges, by square and square. 99: no way there. */
function walk(n: number, walls: number[]): number[][] {
  let all = walks.get(walls); if (all) return all;
  all = range(n * n).map(a => {
    const D = Array<number>(n * n).fill(99); if (walls.includes(a)) return D;
    D[a] = 0; const next = [a];
    for (const x of next) for (const y of neighbors(n, x)) if (D[y] === 99 && !walls.includes(y)) { D[y] = D[x] + 1; next.push(y); }
    return D;
  });
  walks.set(walls, all); return all;
}
/** Steps from one square to another. */
export const dist = ({ n, walls }: Pick<BeeLevel, 'n' | 'walls'>, a: number, b: number) => walls?.length ? walk(n, walls)[a][b] : Math.abs((a / n | 0) - (b / n | 0)) + Math.abs(a % n - b % n);
/** A moth is a bee that measures backward, so what's farthest comes out smallest. */
const BACK = 99, seen = (q: Bee, d: number) => q.far ? BACK - d : d;

/** mix: how many bees know color and distance, only color, or only distance. hedges: how many rows of 2 or 3. torn and moths: the most there can be. A level with either has at least one. */
interface Config { n: number; k: number; mix: number[]; extra: number; hedges?: number; torn?: number; moths?: number }
const MIX = [.12, .5, .38], H = { hedges: 4 }, T = { torn: 3 }, M = { moths: 3 };
const b8 = { n: 8, k: 5, mix: MIX, extra: 0 }, b86 = { ...b8, k: 6 }, b9 = { ...b86, n: 9 };
export const CLIMB: Climb<Config> = [
  [1, [{ n: 5, k: 3, mix: [1, 0, 0], extra: 1 }]], [2, [{ n: 5, k: 4, mix: [.5, .5, 0], extra: 1 }]], [4, [{ n: 6, k: 4, mix: [.3, .4, .3], extra: 1 }]],
  [7, [{ n: 6, k: 5, mix: [.2, .45, .35], extra: 1 }]], [12, [{ n: 7, k: 5, mix: [.1, .5, .4], extra: 0 }]],
  [18, [{ n: 7, k: 5, mix: MIX, extra: 1, hedges: 3 }]], [26, [b8, { ...b8, ...H }]],
  [36, [{ ...b8, ...T, extra: 1 }]], [40, [{ ...b8, ...T }, { ...b8, ...H }, { ...b8, ...T, ...H }]],
  [48, [b86, { ...b86, ...T }, { ...b86, ...H }]],
  [58, [{ ...b86, ...M, extra: 1 }]], [62, [{ ...b86, ...M }, { ...b86, ...H, ...M }, { ...b86, ...T }, { ...b86, ...M, ...T }]],
  [74, [b9, { ...b9, ...H }, { ...b9, ...M }, { ...b9, ...T }]], [86, [{ ...b9, ...H, ...T }, { ...b9, ...M, ...T }, { ...b9, ...H, ...M }]],
  [96, [{ ...b9, ...H, ...T, ...M }, { ...b9, ...M, ...T }, { ...b9, ...H, ...M }]],
];

/** Works the level out step by step and never guesses. `known` holds flowers already found, by color, and no flower is on a `taken` square. null: the clues contradict each other. */
export function solve(on: Ground, clues: Bee[], known: number[] = [], taken = clues) {
  const { n, k, walls = [] } = on, hives = new Set([...taken.map(q => q.p), ...walls]);
  const cand = range(k).map(c => known[c] >= 0 ? [known[c]] : range(n * n).filter(x => !hives.has(x))), order: number[] = [], done = new Set<number>();
  let ch = true;
  const keep = (c: number, f: (x: number) => boolean) => { const z = cand[c].filter(f); if (z.length < cand[c].length) { cand[c] = z; ch = true; } };
  while (ch) {
    ch = false;
    for (const q of clues) {
      const { c, e } = q, d = q.d && seen(q, q.d), D = (x: number) => seen(q, dist(on, q.p, x));
      if (e !== undefined) {
        for (const [a, b] of [[c, e], [e, c]]) { const same = new Set(cand[b].map(D)); keep(a, x => same.has(D(x))); }
        if (!cand[c].length || !cand[e].length) return null;
        for (let o = 0; o < k; o++) if (o !== c && o !== e) {
          const far = Math.max(...cand[o].map(D)); for (const a of [c, e]) keep(a, x => D(x) < far);
          const near = Math.max(...[c, e].map(a => Math.min(...cand[a].map(D)))); keep(o, x => D(x) > near);
        }
      } else if (c >= 0 && d) range(k).forEach(o => keep(o, x => o === c ? D(x) === d : D(x) > d));
      else if (c >= 0) {
        for (let o = 0; o < k; o++) if (o !== c) {
          const far = Math.max(...cand[o].map(D)); keep(c, x => D(x) < far);
          const near = Math.min(...cand[c].map(D)); keep(o, x => D(x) > near);
        }
      } else {
        range(k).forEach(o => keep(o, x => D(x) >= d));
        const can = range(k).filter(o => cand[o].some(x => D(x) === d));
        if (can.length === 1) keep(can[0], x => D(x) === d);
        if (!can.length) return null;
      }
      if (cand.some(z => !z.length)) return null;
    }
    for (let c = 0; c < k; c++) if (cand[c].length === 1 && !done.has(c)) { done.add(c); order.push(c); const x = cand[c][0]; range(k).forEach(o => o !== c && keep(o, y => y !== x)); }
    if (cand.some(z => !z.length)) return null;
  }
  return { solved: done.size === k, order, cand };
}

/** Rows of hedge that leave every other square within reach. */
function plantHedges(n: number, rows: number, r: Rng): number[] {
  for (;;) {
    const walls = new Set<number>();
    for (let i = 0; i < rows; i++) { const long = 2 + (r() * 2 | 0), a = r() * n | 0, b = r() * (n - long + 1) | 0, down = r() < .5; for (let j = 0; j < long; j++) walls.add(down ? (b + j) * n + a : a * n + b + j); }
    const out = [...walls].sort((a, b) => a - b), from = range(n * n).find(x => !walls.has(x))!;
    if (walk(n, out)[from].filter(d => d < 99).length === n * n - walls.size) return out;
  }
}

export function make(cfg: Config, r: Rng, level: number): BeeLevel {
  const { n, k, mix, extra, hedges = 0, torn = 0, moths = 0 } = cfg;
  for (;;) {
    const walls = hedges ? plantHedges(n, hedges, r) : undefined, on = { n, k, walls }, open = walls ? range(n * n).filter(x => !walls.includes(x)) : range(n * n);
    const sol = shuffle([...open], r).slice(0, k), pool: Bee[] = [], two: Bee[] = [], back: Bee[] = [];
    for (const p of open) {
      if (sol.includes(p)) continue;
      const ds = sol.map(s => dist(on, p, s)), d = Math.min(...ds), c = ds.indexOf(d), ties = ds.filter(x => x === d).length;
      const t = r(); if (t < mix[0] + mix[1]) { if (ties === 1) pool.push({ p, c, d: t < mix[0] ? d : 0 }); } else pool.push({ p, c: -1, d });
      if (torn && ties === 2) two.push({ p, c, d: 0, e: ds.lastIndexOf(d) });
      if (moths) {
        const d = Math.max(...ds), c = ds.indexOf(d), t = r();
        // a number that only a couple of squares can match is a giveaway
        if (t < .5 ? ds.lastIndexOf(d) === c : open.filter(x => dist(on, p, x) === d).length > 3) back.push(t < .5 ? { p, c, d: 0, far: true } : t < .6 && ds.lastIndexOf(d) === c ? { p, c, d, far: true } : { p, c: -1, d, far: true });
      }
    }
    shuffle(pool, r);
    // a bee that touches its own flower and gives a number is nearly a giveaway
    let clues = pool.filter(q => !(q.d === 1 && level > 1));
    if (torn || moths) {
      const special = [...shuffle(two, r).slice(0, torn), ...shuffle(back, r).slice(0, moths)], at = new Set(special.map(q => q.p));
      if (at.size < special.length) continue;
      // the special ones are tried last, so they're the ones that stay
      clues = [...clues.filter(q => !at.has(q.p)), ...shuffle(special, r)];
    }
    if (!solve(on, clues)?.solved) continue;
    const cut: Bee[] = [];
    for (const q of [...clues]) { const t = clues.filter(x => x !== q); if (solve(on, t)?.solved) { clues = t; cut.push(q); } }
    clues.push(...cut.slice(0, extra));
    if (clues.length > n + 4 || torn && !clues.some(q => q.e !== undefined) || moths && !clues.some(q => q.far)) continue;
    return { n, k, clues, sol, order: solve(on, clues)!.order, walls };
  }
}

export const gen = (level: number, pick = PICKS.bee[level] ?? 0): BeeLevel => make(climb(CLIMB, level), rngFor(level * 3 + 1 + pick * APART), level);

export const blank = (p: BeeLevel) => Array<number>(p.n * p.n).fill(EMPTY);
export const beeAt = (p: BeeLevel, x: number) => p.clues.find(q => q.p === x);
export const hedge = (p: BeeLevel, x: number) => !!p.walls?.includes(x);
export const fits = (p: BeeLevel, b: number[]) => b.length === p.n * p.n && b.every((v, x) => v === EMPTY || !beeAt(p, x) && !hedge(p, x) && (v === CROSS || v >= 0 && v < p.k && b.indexOf(v) === x));

/** Whose ground each square is: the color of the closest planted flower, or -1 on a tie. */
export function ground(p: BeeLevel, b: number[]): number[] {
  const on = range(p.k).filter(c => b.includes(c)).map(c => ({ c, x: b.indexOf(c) }));
  return range(p.n * p.n).map(x => {
    if (hedge(p, x)) return -1;
    const D = on.map(o => dist(p, x, o.x)), m = Math.min(...D), near = on.filter((_, i) => D[i] === m);
    return near.length === 1 ? near[0].c : -1;
  });
}
/** 1 the bee agrees with the board, -1 it cannot be right, 0 too early to say. */
export function mood(p: BeeLevel, b: number[], q: Bee): number {
  const D = range(p.k).map(c => b.includes(c) ? seen(q, dist(p, q.p, b.indexOf(c))) : 99.5), m = Math.min(...D), all = !D.includes(99.5), want = q.d && seen(q, q.d);
  if (q.e !== undefined) {
    const a = Math.min(D[q.c], D[q.e]), z = Math.max(D[q.c], D[q.e]);
    if (z < 99.5 && a !== z || D.some((x, i) => i !== q.c && i !== q.e && x < 99.5 && x <= a && a < 99.5)) return -1;
    return z < 99.5 && all ? 1 : 0;
  }
  if (q.c >= 0) {
    const d = D[q.c];
    if (want && d < 99.5 && d !== want || D.some((x, i) => i !== q.c && x < 99.5 && (want && x <= want || d < 99.5 && x <= d))) return -1;
    return d < 99.5 && (all || want) ? 1 : 0;
  }
  return m < want ? -1 : m === want ? 1 : all ? -1 : 0;
}
export const solved = (p: BeeLevel, b: number[]) => range(p.k).every(c => b.includes(c)) && p.clues.every(q => mood(p, b, q) > 0);
export const full = (p: BeeLevel, b: number[]) => range(p.k).every(c => b.includes(c));

export const steps = (d: number) => `${d} ${d === 1 ? 'step' : 'steps'}`;
/** What one bee or moth says, in words. */
export const says = (q: Bee) => {
  const name = (c: number) => COLORS[c][0].toUpperCase() + COLORS[c].slice(1);
  if (q.e !== undefined) return `${name(q.c)} and ${COLORS[q.e]} are equally close to this bee. All the others are farther.`;
  const Cap = q.c >= 0 ? name(q.c) : '', [end, rest] = q.far ? ['farthest', 'closer'] : ['closest', 'farther'];
  return q.c < 0 ? `Some flower is exactly ${steps(q.d)} away. None are ${q.far ? 'farther' : 'closer'}.` : q.d ? `${Cap} is exactly ${steps(q.d)} away. All the others are ${rest}.` : `${Cap} is this ${q.far ? 'moth' : 'bee'}'s ${end} flower. It doesn't know how far.`;
};

/** How much work a level is: the fewest bees it takes to find each flower, added up. */
export function effort(p: BeeLevel): number { let sum = 0; for (let b = blank(p), h; !solved(p, b) && (h = hint(p, b)); b[h.move.x] = h.move.v) sum += h.clues.length; return sum; }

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
    const pins = (q: Bee[]) => solve(p, q, known, p.clues)?.cand[c].length === 1;
    if (!pins(need)) continue;
    for (const q of p.clues) { const t = need.filter(x => x !== q); if (pins(t)) need = t; }
    if (!best || need.length < best.need.length) best = { c, need };
  }
  if (!best) return null;
  const { c, need } = best, m = need.length, moths = need.filter(q => q.far).length, name = !moths ? 'bee' : moths === m ? 'moth' : 'bug';
  return { text: m ? `You can find ${COLORS[c]} now. ${m === 1 ? `This ${name} is` : `These ${m} ${name}s are`} all you need.` : `There's only one square left for ${COLORS[c]}.`, button: 'Show me', wrong: false, cells: [], clues: need.map(q => q.p), move: { x: p.sol[c], v: c } };
}
