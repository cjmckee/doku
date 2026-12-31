import { expect, test } from 'vitest';
import * as bee from '../src/games/bee.ts';
import * as pot from '../src/games/pot.ts';
import * as wv from '../src/games/wv.ts';

const G = { bee, pot, wv } as const;
const LEVELS = Array.from({ length: 60 }, (_, i) => i + 1);

for (const [id, g] of Object.entries(G) as [keyof typeof G, any][]) {
  test(`${id}: hints alone finish every level, and never call a right move wrong`, () => {
    for (const l of LEVELS) {
      const p = g.gen(l), b = g.blank(p); let left = 60;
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
    expect([1, 2, 5, 9, 15, 40].map(l => JSON.stringify(g.gen(l)))).toMatchSnapshot();
  });
}

test('Potluck: a hint is about the line it names', () => {
  for (const l of LEVELS) {
    const p = pot.gen(l), b = pot.blank(p);
    while (!pot.solved(p, b)) { const h = pot.hint(p, b)!; expect(pot.lines(p.n)[h.line!]).toContain(h.move.x); b[h.move.x] = h.move.v; }
  }
});
test('Beeline: the bees in a hint are enough by themselves', () => {
  for (const l of LEVELS.slice(0, 20)) {
    const p = bee.gen(l), b = bee.blank(p), h = bee.hint(p, b)!;
    const s = bee.solve(p.n, p.k, p.clues.filter(q => h.clues.includes(q.p)), [], p.clues)!;
    expect(s.cand[h.move.v]).toEqual([h.move.x]);
  }
});
test('a wrong move is pointed out', () => {
  const p = bee.gen(1), b = bee.blank(p), x = b.findIndex((_, i) => !p.sol.includes(i) && !bee.beeAt(p, i)); b[x] = 0;
  expect(bee.hint(p, b)).toMatchObject({ wrong: true, cells: [x] });
  const w = wv.gen(1), wb = wv.blank(w), y = wb.findIndex((_, i) => !wv.same(w, i)); wb[y] = 3 - w.sol[y];
  expect(wv.hint(w, wb)).toMatchObject({ wrong: true, cells: [y] });
});
