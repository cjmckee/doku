import { expect, test } from 'vitest';
import * as bee from '../src/games/bee.ts';
import * as pot from '../src/games/pot.ts';
import * as wv from '../src/games/wv.ts';

const G = { bee, pot, wv } as const;
const LEVELS = Array.from({ length: 60 }, (_, i) => i + 1), CLIMB = Array.from({ length: 112 }, (_, i) => i + 1);
/** The new thing in each game, and the levels that first have it. */
const NEW: Record<string, [string, number, (p: any) => boolean][]> = {
  bee: [['hedges', 18, p => !!p.walls], ['torn bees', 36, p => p.clues.some((q: any) => q.e !== undefined)], ['a sixth flower', 48, p => p.k === 6], ['moths', 58, p => p.clues.some((q: any) => q.far)], ['a 9 by 9 board', 74, p => p.n === 9]],
  pot: [['a spare basket', 18, p => p.baskets.length > 2 * p.n], ['a 5 by 5 board', 28, p => p.n === 5], ['gaps', 38, p => p.given.includes(pot.GAP)], ['a sixth fruit', 50, p => p.f === 6], ['twins', 58, p => !!p.twins], ['mystery fruit', 70, p => p.baskets.flat().includes(pot.ANY)], ['a 6 by 6 board', 82, p => p.n === 6]],
  wv: [['totals', 18, p => !!p.ends], ['a 7 by 7 board', 28, p => p.n === 7], ['holes', 36, p => !!p.holes], ['a fifth ribbon', 46, p => p.k === 5], ['buttons', 54, p => !!p.pairs], ['or more', 66, p => p.clues.some((q: any) => q.more)], ['an 8 by 8 board', 76, p => p.n === 8]],
};

for (const [id, g] of Object.entries(G) as [keyof typeof G, any][]) {
  test(`${id}: hints alone finish every level, and never call a right move wrong`, () => {
    for (const l of CLIMB) {
      const p = g.gen(l), b = g.blank(p); let left = 90;
      while (!g.solved(p, b)) {
        const h = g.hint(p, b);
        expect(h, `level ${l}`).toBeTruthy(); expect(h.wrong).toBe(false); expect(left--).toBeGreaterThan(0);
        b[h.move.x] = h.move.v; expect(g.fits(p, b)).toBe(true);
      }
      expect(g.full(p, b)).toBe(true);
    }
  });
  test(`${id}: levels stay the same`, () => {
    // people have half-finished boards saved. If this changes, their level changes under them
    expect([1, 2, 5, 9, 14, 15, 40, 70, 100].map(l => JSON.stringify(g.gen(l)))).toMatchSnapshot();
  });
  test(`${id}: new things arrive when they should, and difficulty climbs to level 100`, () => {
    const all = CLIMB.map(l => g.gen(l)); for (const [name, from, has] of NEW[id]) expect(all.findIndex(has) + 1, name).toBe(from);
    const part = (a: number, z: number) => all.slice(a - 1, z).reduce((n, p) => n + g.effort(p), 0) / (z - a + 1), parts = [part(1, 14), part(15, 35), part(36, 57), part(58, 79), part(80, 100)];
    expect([...parts].sort((a, b) => a - b)).toEqual(parts);
  });
}

test('Potluck: a hint is about the line it names', () => {
  for (const l of CLIMB) {
    const p = pot.gen(l), b = pot.blank(p);
    while (!pot.solved(p, b)) { const h = pot.hint(p, b)!; if (h.line === undefined) expect(p.twins!.flat()).toEqual(expect.arrayContaining([h.move.x, ...h.clues])); else expect(pot.lines(p.n, p.given)[h.line]).toContain(h.move.x); b[h.move.x] = h.move.v; }
  }
});
test('Beeline: the bees in a hint are enough by themselves', () => {
  for (const l of [...LEVELS.slice(0, 20), 40, 60, 90, 100]) {
    const p = bee.gen(l), b = bee.blank(p), h = bee.hint(p, b)!;
    const s = bee.solve(p, p.clues.filter(q => h.clues.includes(q.p)), [], p.clues)!;
    expect(s.cand[h.move.v]).toEqual([h.move.x]);
  }
});
test('a wrong move is pointed out', () => {
  const p = bee.gen(1), b = bee.blank(p), x = b.findIndex((_, i) => !p.sol.includes(i) && !bee.beeAt(p, i)); b[x] = 0;
  expect(bee.hint(p, b)).toMatchObject({ wrong: true, cells: [x] });
  const w = wv.gen(1), wb = wv.blank(w), y = wb.findIndex((_, i) => !wv.same(w, i)); wb[y] = 3 - w.sol[y];
  expect(wv.hint(w, wb)).toMatchObject({ wrong: true, cells: [y] });
});
