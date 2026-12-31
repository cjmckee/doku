import { climb, neighbors, range, rngFor, shuffle, type Climb, type Hint, type Rng } from './common.ts';
import { APART, PICKS } from './picks.ts';

// Potluck: a crossword with fruit. Every row and every column holds one basket from the list, in any order.
// Later levels add spare baskets, gaps in the board, twin squares that hold the same fruit, and baskets with a mystery fruit.

/** given: the fruit that comes with the level, -1 for an empty square or GAP. Lines are the rows, then the columns.
 *  twins: pairs of touching squares with the same fruit. There can be more baskets than lines, and the spare ones aren't used. */
export interface PotLevel { n: number; f: number; baskets: number[][]; given: number[]; sol: number[]; order: number[]; twins?: [number, number][] }
export const FRUIT = ['strawberry', 'lemon', 'blueberry', 'pear', 'orange', 'plum'];
/** On the board: no square here. In a basket: could be any fruit. */
export const GAP = -2, ANY = 9;

/** min: how many fruits are given. gaps, twins, spare and any: how many of each. */
interface Config { n: number; f: number; min: number; gaps?: number; twins?: number; spare?: number; any?: number }
const p4 = { n: 4, f: 5, min: 0 }, p5 = { n: 5, f: 5, min: 8 }, p56 = { n: 5, f: 6, min: 8 }, g5 = { ...p56, min: 3, gaps: 3 }, p6 = { n: 6, f: 6, min: 4, gaps: 5 };
const S = { spare: 1 }, T = { twins: 2 }, Q = { any: 2 };
export const CLIMB: Climb<Config> = [
  [1, [{ n: 3, f: 4, min: 3 }]], [2, [{ n: 3, f: 4, min: 1 }]], [4, [{ n: 4, f: 5, min: 5 }]], [8, [{ n: 4, f: 5, min: 3 }]], [14, [p4]],
  [18, [{ ...p4, ...S }]], [22, [p4, { ...p4, ...S }]],
  [28, [{ ...p5, min: 11 }]], [32, [{ ...p5, min: 10 }, { ...p5, ...S, min: 10 }]],
  [38, [{ ...g5, f: 5, gaps: 2 }]], [42, [{ ...g5, f: 5, gaps: 2 }, p5, { ...p5, ...S }]],
  [50, [p56, { ...g5, gaps: 2 }, { ...p56, ...S }]],
  [58, [{ ...p56, ...T, min: 9 }]], [62, [{ ...p56, ...T }, { ...g5, ...T }, { ...g5, ...S }]],
  [70, [{ ...p56, ...Q, min: 9 }]], [74, [{ ...p56, ...Q }, { ...g5, ...T, ...S }, { ...g5, ...Q }]],
  [82, [p6, { ...p6, ...T }]], [88, [{ ...p6, ...Q }, p6, { ...p6, ...T }]],
  [95, [{ ...p6, twins: 3 }, { ...p6, any: 3 }, { ...p6, ...T, ...Q }]],
];

/** The squares of every line, without the gaps. */
export const lines = (n: number, board: number[] = []) => [...range(n).map(i => range(n).map(j => i * n + j)), ...range(n).map(j => range(n).map(i => i * n + j))].map(l => l.filter(x => board[x] !== GAP));

/** Which fruit each square of a line can have when the line holds this basket, as bits, or null when it can't. `dom` is what fits each square by itself. */
function share(basket: number[], dom: number[]): number[] | null {
  const m = basket.length; if (m !== dom.length) return null;
  // goes along the line, remembering which of the basket's fruit is used up
  const full = (1 << m) - 1, ahead = new Uint8Array(full + 1), back = new Uint8Array(full + 1); ahead[0] = 1; back[full] = 1;
  const size = (s: number) => { let i = 0; for (; s; s &= s - 1) i++; return i; };
  const fits = (s: number, j: number) => { const v = basket[j]; return s >> j & 1 || j && basket[j - 1] === v && !(s >> j - 1 & 1) ? 0 : v === ANY ? dom[size(s)] : dom[size(s)] & 1 << v; };
  for (let s = 0; s < full; s++) if (ahead[s]) for (let j = 0; j < m; j++) if (fits(s, j)) ahead[s | 1 << j] = 1;
  if (!ahead[full]) return null;
  const out = Array<number>(m).fill(0);
  for (let s = full - 1; s >= 0; s--) if (ahead[s]) for (let j = 0; j < m; j++) { const v = fits(s, j); if (v && back[s | 1 << j]) { back[s] = 1; out[size(s)] |= v; } }
  return out;
}

/** Works the level out step by step and never guesses. `why[i]` is the line that settled `order[i]`, or -1 when its twin did. null: it can't be finished from here. */
export function solve({ n, f, baskets, twins = [] }: Pick<PotLevel, 'n' | 'f' | 'baskets' | 'twins'>, given: number[]) {
  const L = lines(n, given), all = range(baskets.length), spare = all.length - L.length, order: number[] = [], why: number[] = [];
  const dom = range(n * n).map(i => given[i] >= 0 ? 1 << given[i] : given[i] === GAP ? 0 : (1 << f) - 1), can = L.map(() => new Set(all));
  const single = (x: number) => (x & x - 1) === 0;
  let ch = true, rounds = 0;
  const narrow = (x: number, to: number, l: number) => { const z = dom[x] & to; if (z !== dom[x]) { dom[x] = z; ch = true; if (z && single(z)) { order.push(x); why.push(l); } } };
  while (ch) {
    ch = false; rounds++;
    for (let l = 0; l < L.length; l++) {
      const sup = Array<number>(L[l].length).fill(0), have = L[l].map(x => dom[x]);
      for (const b of [...can[l]]) { const s = share(baskets[b], have); if (s) s.forEach((v, i) => sup[i] |= v); else { can[l].delete(b); ch = true; } }
      if (!can[l].size) return null;
      L[l].forEach((x, i) => narrow(x, sup[i], l));
    }
    for (const [a, b] of twins) { narrow(a, dom[b], -1); narrow(b, dom[a], -1); if (!dom[a]) return null; }
    for (let l = 0; l < L.length; l++) if (can[l].size === 1) { const [b] = can[l]; can.forEach((s, m) => { if (m !== l && s.delete(b)) ch = true; }); }
    const idle = all.filter(b => !can.some(s => s.has(b))).length; if (idle > spare) return null;
    // once the spare baskets are known, each of the others has to go somewhere
    if (idle === spare) for (const b of all) { const w = can.filter(s => s.has(b)); if (w.length === 1 && w[0].size > 1) { w[0].clear(); w[0].add(b); ch = true; } }
  }
  return { solved: dom.every(single), order, why, rounds };
}

const kinds = (b: number[]) => new Set(b).size;
export function make(cfg: Config, r: Rng): PotLevel {
  const { n, f, min, gaps = 0, twins = 0, spare = 0, any = 0 } = cfg;
  for (;;) {
    const gone = gaps ? shuffle(range(n * n), r).slice(0, gaps) : [], sol = range(n * n).map(() => r() * f | 0); for (const x of gone) sol[x] = GAP;
    const L = lines(n, sol); if (gaps && L.some(l => l.length < n - 2)) continue;
    let pairs: [number, number][] | undefined;
    if (twins) {
      pairs = []; const used = new Set(gone);
      for (const a of shuffle(range(n * n), r)) { if (pairs.length === twins) break; const b = shuffle(neighbors(n, a), r).find(b => !used.has(b)); if (used.has(a) || b === undefined) continue; used.add(a).add(b); sol[b] = sol[a]; pairs.push(a < b ? [a, b] : [b, a]); }
    }
    const b = L.map(l => l.map(x => sol[x]).sort());
    if (new Set(b.map(x => x.join())).size < 2 * n || b.some(x => kinds(x) < 2)) continue;
    // a spare basket looks a lot like a real one
    for (let i = 0; i < spare; i++) { const t = [...b[r() * b.length | 0]]; t[r() * t.length | 0] = r() * f | 0; b.push(t.sort()); }
    if (spare && (new Set(b.map(x => x.join())).size < b.length || b.some(x => kinds(x) < 2))) continue;
    for (const i of any ? shuffle(range(b.length), r).slice(0, any) : []) { b[i][r() * b[i].length | 0] = ANY; b[i].sort(); }
    const baskets = shuffle(b, r), p = { n, f, baskets, twins: pairs }, blank = sol.map(v => v === GAP ? GAP : -1), room = n * n - gaps;
    let given = [...sol], left = room; if (!solve(p, given)?.solved) continue;
    for (const x of shuffle(range(n * n), r)) { if (left <= min) break; if (blank[x] === GAP) continue; const t = [...given]; t[x] = -1; if (solve(p, t)?.solved) { given = t; left--; } }
    if (left > Math.max(min, n + 1)) continue;
    // given twins would be a waste of a twin
    if (pairs?.some(([a, b]) => given[a] >= 0 || given[b] >= 0)) continue;
    return { n, f, baskets, given, sol, order: solve(p, given)!.order, twins: pairs };
  }
}
export const gen = (level: number, pick = PICKS.pot[level] ?? 0): PotLevel => make(climb(CLIMB, level), rngFor(level * 3 + 2 + pick * APART));
/** How much work a level is: how often the solver goes over the board, and a little for every empty square. */
export const effort = (p: PotLevel) => solve(p, p.given)!.rounds + p.given.filter(v => v === -1).length / 5;

export const blank = (p: PotLevel) => [...p.given];
/** The square comes with the level, so it can't change. */
export const fixed = (p: PotLevel, x: number) => p.given[x] !== -1;
export const fits = (p: PotLevel, b: number[]) => b.length === p.n * p.n && b.every((v, x) => fixed(p, x) ? v === p.given[x] : v >= -1 && v < p.f);

const inside = (have: number[], basket: number[]) => { const rest = [...basket]; return have.length <= basket.length && have.every(v => { let j = rest.indexOf(v); if (j < 0) j = rest.indexOf(ANY); if (j < 0) return false; rest.splice(j, 1); return true; }); };
/** Gives as many of the finished lines as it can a basket of their own. */
function deal(p: PotLevel, full: { l: number; have: number[] }[], without = -1): Map<number, number> {
  const holds = new Map<number, number>(), of = new Map(full.map(t => [t.l, range(p.baskets.length).filter(i => i !== without && p.baskets[i].length === t.have.length && inside(t.have, p.baskets[i])).sort((a, b) => +p.baskets[a].includes(ANY) - +p.baskets[b].includes(ANY))]));
  const place = (l: number, tried: Set<number>): boolean => of.get(l)!.some(i => { if (tried.has(i)) return false; tried.add(i); const m = holds.get(i); if (m !== undefined && !place(m, tried)) return false; holds.set(i, l); return true; });
  for (const { l } of full) place(l, new Set());
  return holds;
}
const finished = (p: PotLevel, b: number[]) => lines(p.n, p.given).map((s, l) => ({ l, have: s.map(x => b[x]) })).filter(t => !t.have.includes(-1));
/** For every line: the basket it matches plus 1, 0 while it has gaps, -1 when it's full of the wrong fruit or repeats a basket. */
export function lineState(p: PotLevel, b: number[]): number[] {
  const full = finished(p, b), holds = deal(p, full), out = Array<number>(2 * p.n).fill(0);
  for (const { l } of full) out[l] = -1; for (const [i, l] of holds) out[l] = i + 1;
  // two lines that need the same basket are both marked
  if (holds.size < full.length) for (const t of full) if (out[t.l] > 0 && deal(p, full.filter(o => o !== t)).size === holds.size) out[t.l] = -1;
  return out;
}
/** Baskets that are surely used by the finished lines. With a mystery fruit about, a line can fit more than one. */
export function usedBaskets(p: PotLevel, b: number[], but = -1): number[] {
  const full = finished(p, b).filter(t => t.l !== but), most = deal(p, full).size;
  return range(p.baskets.length).filter(i => deal(p, full, i).size < most);
}
/** The baskets that could still go in a line, going by the fruit in it and the baskets already used. */
export function basketsFor(p: PotLevel, b: number[], line: number): number[] {
  const used = usedBaskets(p, b, line), L = lines(p.n, p.given)[line], have = L.map(x => b[x]).filter(v => v >= 0);
  return range(p.baskets.length).filter(i => !used.includes(i) && p.baskets[i].length === L.length && inside(have, p.baskets[i]));
}
/** Twins that hold different fruit. */
export const quarrels = (p: PotLevel, b: number[]) => (p.twins ?? []).filter(([x, y]) => b[x] >= 0 && b[y] >= 0 && b[x] !== b[y]);
export const solved = (p: PotLevel, b: number[]) => lineState(p, b).every(x => x > 0) && !quarrels(p, b).length;
export const full = (_: PotLevel, b: number[]) => !b.includes(-1);
export const lineName = (n: number, l: number) => l < n ? `row ${l + 1}` : `column ${l - n + 1}`;

export function hint(p: PotLevel, b: number[]): Hint | null {
  const wrong = b.findIndex((v, i) => v >= 0 && v !== p.sol[i]);
  if (wrong >= 0) return { text: `This ${FRUIT[b[wrong]]} doesn't belong here.`, button: 'Take it out', wrong: true, cells: [wrong], clues: [], move: { x: wrong, v: -1 } };
  const s = solve(p, b); if (!s?.order.length) return null;
  const x = s.order[0], line = s.why[0], move = { x, v: p.sol[x] };
  if (line < 0) { const [a, c] = p.twins!.find(t => t.includes(x))!; return { text: 'These two squares are twins, so they hold the same fruit.', button: 'Show me', wrong: false, cells: [x], clues: [a === x ? c : a], move }; }
  return { text: `Look at ${lineName(p.n, line)}. Only one fruit can go in the glowing square.`, button: 'Show me', wrong: false, cells: [x], clues: [], line, move };
}
