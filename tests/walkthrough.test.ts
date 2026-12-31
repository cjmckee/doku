import { expect, test } from 'vitest';
import * as bee from '../src/games/bee.ts';
import { range, type GameId } from '../src/games/common.ts';
import { RULES } from '../src/games/index.ts';
import * as pot from '../src/games/pot.ts';
import * as wv from '../src/games/wv.ts';
import { fresh, finish, read } from '../src/save.ts';
import { WALKS } from '../src/walkthrough.ts';

test('every walkthrough ends on a solved board, and only on its last step', () => {
  for (const [id, w] of Object.entries(WALKS)) {
    const R = RULES[id as GameId], b = R.blank(w.p); expect(R.fits(w.p, b)).toBe(true);
    for (const s of w.steps) { expect(R.solved(w.p, b), id).toBe(false); if (s.put) b[s.put.x] = s.put.v; }
    expect(R.solved(w.p, b), id).toBe(true);
  }
});
test('Beeline: the squares called ruled out are, and one is left', () => {
  const p = WALKS.bee.p as bee.BeeLevel; expect(bee.solve(p.n, p.k, p.clues)).toMatchObject({ solved: true, cand: p.sol.map(x => [x]) });
  for (const s of WALKS.bee.steps) if (s.put) {
    const from = bee.beeAt(p, s.focus!)!, by = bee.beeAt(p, s.clues![0])!; expect(from.c).toBe(s.put.v);
    const ring = range(16).filter(x => !bee.beeAt(p, x) && bee.dist(4, x, from.p) === from.d);
    expect(ring.filter(x => bee.dist(4, x, by.p) <= by.d)).toEqual(s.gone); expect(ring.filter(x => !s.gone!.includes(x))).toEqual([s.put.x]);
  }
});
test('Potluck: exactly one basket fits each line that is shown, and it needs that fruit', () => {
  const p = WALKS.pot.p as pot.PotLevel, b = pot.blank(p); expect(pot.solve(p.n, p.f, p.baskets, p.given)!.solved).toBe(true);
  for (const s of WALKS.pot.steps) if (s.put) {
    const line = pot.lines(3)[s.line!]; expect(line.filter(x => b[x] < 0)).toEqual([s.put.x]);
    const f = pot.basketsFor(p, b, s.line!); expect(f).toHaveLength(1);
    b[s.put.x] = s.put.v; expect(line.map(x => b[x]).sort()).toEqual(p.baskets[f[0]]);
  }
});
test('Overlap: the other ribbon would fail at every step', () => {
  const p = WALKS.wv.p as wv.WvLevel, b = wv.blank(p); expect(wv.solve(p.n, p.R, p.C, p.clues)!.solved).toBe(true);
  expect(WALKS.wv.steps[0].cells).toEqual(range(9).filter(x => wv.same(p, x)));
  for (const s of WALKS.wv.steps) if (s.put) { const t = [...b]; t[s.put.x] = 3 - s.put.v; const r = wv.solve(p.n, p.R, p.C, p.clues, t); expect(r === null || r.solved && !wv.solved(p, r.st), s.say).toBe(true); b[s.put.x] = s.put.v; }
});
test('saves: new players start at level 0, and others are left where they are', () => {
  expect(fresh().games.bee.at).toBe(0);
  const old = { v: 1, seen: [], games: { bee: { at: 1, done: [], open: {} }, pot: { at: 1, done: [], open: { 1: { b: [1] } } }, wv: { at: 4, done: [1, 1, 1] } } }, s = read(JSON.stringify(old));
  expect([s.games.bee.at, s.games.pot.at, s.games.wv.at]).toEqual([0, 1, 4]);
  const g = s.games.wv; g.at = 0; finish(g, 0, true); expect(g).toMatchObject({ at: 4, intro: true, done: [1, 1, 1] });
  finish(s.games.bee, 0, true); expect(read(JSON.stringify(s)).games.bee).toMatchObject({ at: 1, done: [], intro: true });
});
