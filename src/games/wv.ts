import { climb, neighbors, range, rngFor, shuffle, type Climb, type Hint, type Rng } from './common.ts';
import { APART, PICKS } from './picks.ts';

// Overlap: every row and every column is a ribbon, and one of the two is on top where they cross.
// A number is the size of the patch of one color that its square is in.
// Later levels add totals at the ends of ribbons, holes in the cloth, pairs of buttons that share a patch, and numbers that only say "or more".

/** more: the patch has v squares or more. */
export interface Patch { p: number; v: number; more?: boolean }
/** R and C: the colors of the rows and the columns. sol: ROW or COL for every square. holes: squares with no cloth.
 *  ends: for every row, then every column, how many of its squares show its own color, or -1. pairs: two squares that are in the same patch. */
export interface WvLevel { n: number; k: number; R: number[]; C: number[]; clues: Patch[]; sol: number[]; order: number[]; holes?: number[]; ends?: number[]; pairs?: [number, number][] }
type Cloth = Omit<WvLevel, 'k' | 'sol' | 'order'>;
/** On the board: which ribbon is on top. */
export const OPEN = 0, ROW = 1, COL = 2;
export const RIBBONS = ['pink', 'yellow', 'teal', 'blue', 'purple'];
export const BUTTONS = ['heart', 'star', 'moon'];

/** extra: numbers more than needed. ends, holes, pairs and more: how many of each. big: the largest patch. */
interface Config { n: number; k: number; extra: number; ends?: number; holes?: number; pairs?: number; more?: number; big?: number }
const E = { ends: 4 }, O = { holes: 4 }, P = { pairs: 2 }, M = { more: 4 };
const w6 = { n: 6, k: 4, extra: 0 }, w7 = { n: 7, k: 4, extra: 1 }, w75 = { ...w7, k: 5, extra: 0 }, w8 = { n: 8, k: 5, extra: 0, big: 11 };
export const CLIMB: Climb<Config> = [
  [1, [{ n: 4, k: 3, extra: 2 }]], [2, [{ n: 5, k: 3, extra: 2 }]], [4, [{ n: 5, k: 4, extra: 1 }]], [8, [{ n: 6, k: 4, extra: 1 }]], [14, [w6]],
  [18, [{ ...w6, ...E, extra: 1 }]], [22, [{ ...w6, ...E }, w6]],
  [28, [w7, { ...w7, ...E }]], [36, [{ ...w7, ...O }]], [40, [{ ...w7, extra: 0 }, { ...w7, ...O, extra: 0 }, { ...w7, ...E, extra: 0 }]],
  [46, [w75, { ...w75, ...E }, { ...w75, ...O }]],
  [54, [{ ...w75, ...P, extra: 1 }]], [58, [{ ...w75, ...P }, { ...w75, ...E, ...O }, { ...w75, ...P, ...E }]],
  [66, [{ ...w75, ...M, extra: 1 }]], [70, [{ ...w75, ...M }, { ...w75, ...M, ...P }, { ...w75, ...M, ...E }]],
  [76, [w8, { ...w8, ...E }, { ...w8, ...O }, { ...w8, ...P }]], [86, [{ ...w8, ...E, ...P }, { ...w8, ...M, ...O }, { ...w8, ...E, ...M }]],
  [95, [{ ...w8, ...E, ...P, ...M }, { ...w8, ...O, ...P, ...M }, { ...w8, ...E, ...O, ...P }]],
];

const near = new Map<number, number[][]>();
const touching = (n: number) => { let t = near.get(n); if (!t) near.set(n, t = range(n * n).map(x => neighbors(n, x))); return t; };
/** The squares joined to x through squares that pass, x included. */
function flood(n: number, x: number, ok: (z: number) => boolean): number[] {
  const out = [x], seen = new Uint8Array(n * n), T = touching(n); seen[x] = 1;
  for (const y of out) for (const z of T[y]) if (!seen[z]) { seen[z] = 1; if (ok(z)) out.push(z); }
  return out;
}
const isHole = (p: Pick<WvLevel, 'holes'>, x: number) => !!p.holes?.includes(x);
/** The colors a square can still show, as bits. A hole shows none. */
const shows = (p: Cloth, st: number[]) => range(p.n * p.n).map(x => { const a = 1 << p.R[x / p.n | 0], b = 1 << p.C[x % p.n]; return isHole(p, x) ? 0 : st[x] === ROW || a === b ? a : st[x] === COL ? b : a | b; });
const lineOf = (n: number, l: number) => range(n).map(i => l < n ? l * n + i : i * n + l - n);

/** One thing that has to be right in the end. `area` is every square that matters to it, as long as the board only fills up. */
type Rule = { q?: Patch; end?: number; pair?: number; area: Uint8Array };
function breaks(p: Cloth, at: Patch[], o: number[], t: Rule): boolean {
  const { n } = p;
  if (t.end !== undefined) {
    const c = 1 << (t.end < n ? p.R[t.end] : p.C[t.end - n]), v = p.ends![t.end]; let sure = 0, most = 0;
    for (const x of lineOf(n, t.end)) if (o[x] & c) { most++; if (o[x] === c) sure++; }
    return sure > v || most < v;
  }
  if (t.pair !== undefined) { const [a, b] = p.pairs![t.pair]; for (let c = 1; c < 64; c <<= 1) if (o[a] & o[b] & c && flood(n, a, z => !!(o[z] & c)).includes(b)) return false; return true; }
  const { p: x, v, more } = t.q!;
  for (let c = 1; c < 64; c <<= 1) if (o[x] & c) {
    const sure = flood(n, x, z => o[z] === c);
    if (!more && sure.length > v || sure.some(z => at[z] && !agree(at[z], t.q!))) continue;
    if (flood(n, x, z => !!(o[z] & c)).length >= v) return false;
  }
  return true;
}
/** Two numbers that could be about the same patch. */
const agree = (a: Patch, b: Patch) => a.more ? b.more || b.v >= a.v : b.more ? a.v >= b.v : a.v === b.v;
function rules(p: Cloth, o: number[]): Rule[] {
  const { n } = p, T = touching(n), area = (from: number) => { const a = new Uint8Array(n * n); a[from] = 1; for (let c = 1; c < 64; c <<= 1) if (o[from] & c) for (const y of flood(n, from, z => !!(o[z] & c))) { a[y] = 1; for (const z of T[y]) a[z] = 1; } return a; };
  return [...p.clues.map(q => ({ q, area: area(q.p) })), ...(p.ends ?? []).flatMap((v, end) => { const a = new Uint8Array(n * n); for (const x of lineOf(n, end)) a[x] = 1; return v < 0 ? [] : [{ end, area: a }]; }), ...(p.pairs ?? []).map(([a], pair) => ({ pair, area: area(a) }))];
}
const spots = (p: Cloth) => { const at: Patch[] = []; for (const q of p.clues) at[q.p] = q; return at; };
const isOpen = (p: Cloth, st: number[], x: number) => !st[x] && p.R[x / p.n | 0] !== p.C[x % p.n] && !isHole(p, x);

/** Works the level out step by step and never guesses. null: it can't be finished from here. rounds: how many times it had to go over the whole board. */
export function solve(p: Cloth, from?: number[]) {
  const { n } = p, st = from ? [...from] : Array<number>(n * n).fill(OPEN), order: number[] = [], open = () => range(n * n).filter(x => isOpen(p, st, x)), o = shows(p, st), at = spots(p);
  let ch = true, rounds = 0, all = rules(p, o); if (all.some(t => breaks(p, at, o, t))) return null;
  while (ch) {
    ch = false; rounds++;
    for (const x of open()) {
      const both = o[x], mine = all.filter(t => t.area[x]), bad = (c: number) => { o[x] = 1 << c; const out = mine.some(t => breaks(p, at, o, t)); o[x] = both; return out; };
      const row = bad(p.R[x / n | 0]), col = bad(p.C[x % n]);
      if (row && col) return null;
      if (row || col) { st[x] = row ? COL : ROW; o[x] = 1 << (row ? p.C[x % n] : p.R[x / n | 0]); order.push(x); ch = true; }
    }
    if (ch) all = rules(p, o);
  }
  return { solved: !open().length, order, st, rounds };
}

export function make(cfg: Config, r: Rng): WvLevel {
  const { n, k, extra, ends = 0, holes = 0, pairs = 0, more = 0, big = 9 } = cfg;
  const colors = () => { const a: number[] = []; while (a.length < n) { const c = r() * k | 0; if (c !== a.at(-1)) a.push(c); } return a; };
  for (;;) {
    const R = colors(), C = colors(), st = range(n * n).map(() => r() < .5 ? ROW : COL), gone = holes ? shuffle(range(n * n), r).slice(0, holes) : [];
    const col = range(n * n).map(x => gone.includes(x) ? -1 : st[x] === ROW ? R[x / n | 0] : C[x % n]);
    if (new Set([...R, ...C]).size < k || range(n * n).filter(x => R[x / n | 0] === C[x % n]).length > n * n * .4) continue;
    if (gone.some(x => touching(n)[x].some(y => gone.includes(y)))) continue;
    const area = range(n * n).map(p => col[p] < 0 ? [] : flood(n, p, z => col[z] === col[p]));
    const mixed = shuffle(range(n * n), r); if (Math.max(...area.map(a => a.length)) > big) continue;
    const p: Cloth = { n, R, C, clues: [], holes: holes ? gone : undefined };
    if (ends) {
      const L = shuffle(range(2 * n), r).slice(0, ends);
      p.ends = range(2 * n).map(l => L.includes(l) ? lineOf(n, l).filter(x => col[x] === (l < n ? R[l] : C[l - n])).length : -1);
    }
    const taken = new Set<number>(gone);
    if (pairs) {
      const got: [number, number][] = [];
      for (const a of shuffle(range(n * n), r)) {
        if (got.length === pairs) break; if (taken.has(a)) continue;
        // far enough apart that joining them takes some thought, and each pair has a patch of its own
        const b = shuffle([...area[a]], r).find(b => Math.abs((a / n | 0) - (b / n | 0)) + Math.abs(a % n - b % n) > 2); if (b === undefined || got.some(([c]) => area[a].includes(c))) continue;
        got.push([a, b]); taken.add(a).add(b);
      }
      if (got.length < pairs) continue; p.pairs = got;
    }
    const all: Patch[] = mixed.filter(x => !taken.has(x)).map(p => ({ p, v: area[p].length }));
    // "or more" goes on big patches, and says a little less than there is
    if (more) for (const q of all.filter(q => q.v > 3).slice(0, more * 3)) { q.v -= r() * 2 | 0; q.more = true; }
    let clues = all; if (!solve({ ...p, clues })?.solved) continue;
    const cut: Patch[] = [], last = more ? [...all.filter(q => !q.more), ...all.filter(q => q.more)] : all;
    for (const q of last) { const t = clues.filter(x => x !== q); if (solve({ ...p, clues: t })?.solved) { clues = t; cut.push(q); } }
    if (more && !clues.some(q => q.more)) continue;
    clues = [...clues, ...cut.slice(0, extra)];
    const s = solve({ ...p, clues })!; return { n, k, R, C, clues, sol: s.st, order: s.order, holes: p.holes, ends: p.ends, pairs: p.pairs };
  }
}
export const gen = (level: number, pick = PICKS.wv[level] ?? 0): WvLevel => make(climb(CLIMB, level), rngFor(level * 3 + 3 + pick * APART));
/** How much work a level is: how often the solver goes over the board, and a little for every square to choose. */
export const effort = (p: WvLevel) => { const s = solve(p)!; return s.rounds + s.order.length / 10; };

export const blank = (p: WvLevel) => Array<number>(p.n * p.n).fill(OPEN);
export const fits = (p: WvLevel, b: number[]) => b.length === p.n * p.n && b.every((v, x) => v === OPEN || (v === ROW || v === COL) && !isHole(p, x));
export const hole = (p: WvLevel, x: number) => isHole(p, x);
/** Both ribbons have the same color here, so there is nothing to choose. */
export const same = (p: WvLevel, x: number) => !isHole(p, x) && p.R[x / p.n | 0] === p.C[x % p.n];
/** There's nothing to choose here: a hole, or two ribbons of one color. */
export const fixed = (p: WvLevel, x: number) => isHole(p, x) || same(p, x);
export const colorAt = (p: WvLevel, b: number[], x: number) => isHole(p, x) ? -1 : same(p, x) || b[x] === ROW ? p.R[x / p.n | 0] : b[x] === COL ? p.C[x % p.n] : -1;
/** The squares of the patch that a square is in. Empty while its ribbon isn't chosen. */
export function patch(p: WvLevel, b: number[], x: number): number[] { const c = colorAt(p, b, x); return c < 0 ? [] : flood(p.n, x, z => colorAt(p, b, z) === c); }
/** 1 the patch has that many squares now, -1 it never can, 0 not yet. Squares still to choose beside a finished patch don't hold it back, because counting is easier to follow. */
export function mood(p: WvLevel, b: number[], q: Patch): number {
  const c = colorAt(p, b, q.p); if (c < 0) return 0;
  const o = shows(p, b), now = patch(p, b, q.p).length, most = flood(p.n, q.p, z => !!(o[z] >> c & 1)).length;
  if (most < q.v) return -1; if (q.more) return now >= q.v ? 1 : 0;
  return now > q.v ? -1 : now === q.v ? 1 : 0;
}
/** The same for the total at the end of a ribbon. */
export function endMood(p: WvLevel, b: number[], l: number): number {
  const v = p.ends?.[l] ?? -1; if (v < 0) return 0;
  const c = 1 << (l < p.n ? p.R[l] : p.C[l - p.n]), o = shows(p, b), L = lineOf(p.n, l), sure = L.filter(x => o[x] === c).length, most = L.filter(x => o[x] & c).length;
  return sure > v || most < v ? -1 : sure === v ? 1 : 0;
}
/** And for a pair of buttons. */
export function pairMood(p: WvLevel, b: number[], i: number): number {
  const [x, y] = p.pairs![i]; if (patch(p, b, x).includes(y)) return 1;
  return breaks(p, [], shows(p, b), { pair: i, area: new Uint8Array() }) ? -1 : 0;
}
/** How many clues of any kind can't be right. */
export const unhappy = (p: WvLevel, b: number[]) => p.clues.filter(q => mood(p, b, q) < 0).length + (p.ends ?? []).filter((_, l) => endMood(p, b, l) < 0).length + (p.pairs ?? []).filter((_, i) => pairMood(p, b, i) < 0).length;
export const full = (p: WvLevel, b: number[]) => range(p.n * p.n).every(x => isHole(p, x) || colorAt(p, b, x) >= 0);
export const solved = (p: WvLevel, b: number[]) => full(p, b) && p.clues.every(q => mood(p, b, q) > 0) && (p.ends ?? []).every((v, l) => v < 0 || endMood(p, b, l) > 0) && (p.pairs ?? []).every((_, i) => pairMood(p, b, i) > 0);

export function hint(p: WvLevel, b: number[]): Hint | null {
  const { n } = p, wrong = b.findIndex((v, x) => v && !fixed(p, x) && v !== p.sol[x]);
  if (wrong >= 0) return { text: 'The other ribbon should be on top here.', button: 'Flip it', wrong: true, cells: [wrong], clues: [], move: { x: wrong, v: p.sol[wrong] } };
  // a square where the wrong ribbon would spoil a clue straight away, nearest to that clue first
  let best: { x: number; t: Rule; far: number } | undefined;
  const o = shows(p, b), at = spots(p), all = rules(p, o), steps = (x: number, y: number) => Math.abs((x / n | 0) - (y / n | 0)) + Math.abs(x % n - y % n);
  for (const x of range(n * n)) {
    if (!isOpen(p, b, x)) continue;
    const both = o[x]; o[x] = 1 << (p.sol[x] === ROW ? p.C[x % n] : p.R[x / n | 0]);
    for (const t of all) {
      const far = t.q ? steps(x, t.q.p) : t.pair !== undefined ? Math.min(...p.pairs![t.pair].map(y => steps(x, y))) : 1;
      if (t.area[x] && (!best || far < best.far) && breaks(p, at, o, t)) best = { x, t, far };
    }
    o[x] = both;
  }
  if (!best) return null;
  const { x, t } = best, bad = RIBBONS[p.sol[x] === ROW ? p.C[x % n] : p.R[x / n | 0]], out = { button: 'Show me', wrong: false, cells: [x], move: { x, v: p.sol[x] } };
  if (t.end !== undefined) { const l = t.end; return { ...out, text: `Count the ${RIBBONS[l < n ? p.R[l] : p.C[l - n]]} squares in ${l < n ? `row ${l + 1}` : `column ${l - n + 1}`}. With ${bad} on top here there couldn't be ${p.ends![l]}.`, clues: [], line: l }; }
  if (t.pair !== undefined) return { ...out, text: x === p.pairs![t.pair][0] || x === p.pairs![t.pair][1] ? `With ${bad} on top, this ${BUTTONS[t.pair]} could never reach the other one.` : `If ${bad} were on top here, the two ${BUTTONS[t.pair]}s could never share a patch.`, clues: p.pairs![t.pair].filter(y => y !== x) };
  const q = t.q!, v = q.v + (q.more ? '+' : '');
  return { ...out, text: x === q.p ? `Look at this ${v}. With ${bad} on top it could never work.` : `If ${bad} were on top here, the glowing ${v} could never work.`, clues: [q.p] };
}
