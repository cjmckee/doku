import { expect, test } from 'vitest';
import * as bee from '../src/games/bee.ts';
import { range, rngFor } from '../src/games/common.ts';
import * as pot from '../src/games/pot.ts';
import * as wv from '../src/games/wv.ts';

// Counts every way to finish a level by trying them all, with the checks the player sees and none of the solver.
function count(b: number[], next: (b: number[]) => { x: number; v: number }[], bad: (b: number[]) => boolean, done: (b: number[]) => boolean): number {
  const all = next(b); if (!all.length) return +done(b); let n = 0;
  for (const { x, v } of all) { const was = b[x]; b[x] = v; if (!bad(b)) n += count(b, next, bad, done); b[x] = was; if (n > 1) break; }
  return n;
}
const SEEDS = range(12);

test('Beeline: hedges, torn bees and moths leave exactly one answer', () => {
  for (const s of SEEDS) for (const extra of [{ hedges: 2 }, { torn: 2 }, { moths: 2 }, { hedges: 2, torn: 2, moths: 2 }]) {
    const p = bee.make({ n: 6, k: 4, mix: [.12, .5, .38], extra: 0, ...extra }, rngFor(700 + s), 50), spots = range(36).filter(x => !bee.beeAt(p, x) && !bee.hedge(p, x));
    const next = (b: number[]) => { const v = range(4).find(c => !b.includes(c)); return v === undefined ? [] : spots.filter(x => b[x] < 0).map(x => ({ x, v })); };
    expect(count(bee.blank(p), next, b => p.clues.some(q => bee.mood(p, b, q) < 0), b => bee.solved(p, b)), JSON.stringify(p)).toBe(1);
  }
});
test('Potluck: spare baskets, gaps, twins and mystery fruit leave exactly one answer', () => {
  for (const s of SEEDS) for (const extra of [{ spare: 1 }, { gaps: 2 }, { twins: 2 }, { any: 2 }, { gaps: 2, twins: 1, spare: 1, any: 1 }]) {
    const p = pot.make({ n: 4, f: 4, min: 0, ...extra }, rngFor(800 + s));
    const next = (b: number[]) => { const x = b.indexOf(-1); return x < 0 ? [] : range(4).map(v => ({ x, v })); };
    expect(count(pot.blank(p), next, b => pot.quarrels(p, b).length > 0 || pot.lineState(p, b).includes(-1), b => pot.solved(p, b)), JSON.stringify(p)).toBe(1);
  }
});
test('Overlap: totals, holes, buttons and "or more" leave exactly one answer', () => {
  for (const s of SEEDS.slice(0, 8)) for (const extra of [{ ends: 3 }, { holes: 2 }, { pairs: 1 }, { more: 2 }, { ends: 2, holes: 1, pairs: 1, more: 2 }]) {
    const p = wv.make({ n: 5, k: 3, extra: 0, ...extra }, rngFor(900 + s));
    const next = (b: number[]) => { const x = b.findIndex((v, i) => !v && !wv.fixed(p, i)); return x < 0 ? [] : [wv.ROW, wv.COL].map(v => ({ x, v })); };
    expect(count(wv.blank(p), next, b => wv.unhappy(p, b) > 0, b => wv.solved(p, b)), JSON.stringify(p)).toBe(1);
  }
});
