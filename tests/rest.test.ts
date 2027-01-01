import { expect, test } from 'vitest';
import * as bee from '../src/games/bee.ts';
import { RULES } from '../src/games/index.ts';
import * as pot from '../src/games/pot.ts';
import * as wv from '../src/games/wv.ts';
import { LESSONS } from '../src/lessons.ts';
import { finish, fresh, fromCode, merge, read, toCode, unlocked } from '../src/save.ts';

const last = (id: string) => { const t = LESSONS.find(x => x.id === id)!; return { t, b: t.frames.at(-1)!.b }; };
test('lessons show boards that follow the rules, and end on a happy one', () => {
  for (const t of LESSONS) for (const f of t.frames) { expect(RULES[t.game].fits(t.p, f.b), t.id).toBe(true); if (t.game === 'wv') f.b.forEach((v, x) => expect(v && wv.same(t.p as wv.WvLevel, x), t.id).toBeFalsy()); }
  for (const id of ['bee-steps', 'bee-closest', 'bee-plain', 'bee-white', 'bee-hedge', 'bee-torn', 'bee-moth']) { const { t, b } = last(id), p = t.p as bee.BeeLevel; expect(bee.solved(p, b), id).toBe(true); }
  for (const id of ['pot-lines', 'pot-spare', 'pot-gap', 'pot-twins', 'pot-any']) { const { t, b } = last(id); expect(pot.solved(t.p as pot.PotLevel, b)).toBe(true); }
  for (const id of ['wv-patch', 'wv-same', 'wv-ends', 'wv-holes', 'wv-pairs', 'wv-more']) { const { t, b } = last(id), p = t.p as wv.WvLevel; expect(p.clues.map(q => wv.mood(p, b, q)), id).toEqual(p.clues.map(() => 1)); expect(wv.unhappy(p, b), id).toBe(0); }
  // each of these shows what goes wrong before it shows what's right
  for (const id of ['bee-torn', 'bee-moth']) { const { t } = last(id), p = t.p as bee.BeeLevel; expect(t.frames.some(f => bee.mood(p, f.b, p.clues[0]) < 0), id).toBe(true); }
  for (const id of ['wv-ends', 'wv-pairs']) { const { t } = last(id); expect(t.frames.some(f => wv.unhappy(t.p as wv.WvLevel, f.b) > 0), id).toBe(true); }
});
test('Overlap: a number is right as soon as its patch has that many squares, even with open squares beside it', () => {
  const p: wv.WvLevel = { n: 3, k: 3, R: [0, 1, 0], C: [2, 0, 1], clues: [{ p: 4, v: 2 }], ends: [-1, 2, -1, -1, -1, -1], sol: [], order: [] }, b = wv.blank(p), look = () => [wv.mood(p, b, p.clues[0]), wv.endMood(p, b, 1)];
  expect(look()).toEqual([0, 0]); b[4] = wv.ROW; b[3] = wv.COL; expect(look()).toEqual([1, 1]);
  b[3] = wv.ROW; expect(look()).toEqual([-1, -1]);
});
test('the lesson about numberless bees shows an unhappy bee first', () => {
  const t = LESSONS.find(x => x.id === 'bee-plain')!, p = t.p as bee.BeeLevel; expect(bee.mood(p, t.frames[1].b, p.clues[0])).toBe(-1);
});
test('saves: progress moves on, and never goes backward', () => {
  const s = fresh(), g = s.games.bee; finish(g, 1, true); finish(g, 1, false); expect(g).toMatchObject({ at: 2, done: [2] }); finish(g, 2, false); expect(unlocked(g)).toBe(3);
  expect(read(JSON.stringify(s))).toEqual(s);
});
test('saves: progress can be carried as text, and a broken text is refused', () => {
  const s = fresh(); finish(s.games.bee, 0, true); finish(s.games.bee, 1, true); s.games.pot.open[1] = { b: [1, -1], h: true }; s.games.pot.at = 1; const code = toCode(s);
  expect(fromCode(code)).toEqual(s); expect(fromCode(` ${code.slice(0, 40)}\n${code.slice(40)} `)).toEqual(s);
  for (const bad of ['', 'hello', 'DOKU.', 'DOKU.e30=', code.slice(0, -20), code.slice(5)]) expect(fromCode(bad), bad).toBeUndefined();
});
test('saves: bringing progress along never loses any', () => {
  const a = fresh(), b = fresh(); a.music = false; a.seen = ['x']; b.seen = ['x', 'y'];
  for (const l of [0, 1, 2, 3]) finish(a.games.bee, l, l === 2); for (const l of [0, 1]) finish(b.games.bee, l, true); finish(b.games.wv, 0, true); a.games.bee.open[4] = { b: [1] }; b.games.bee.open[4] = { b: [2] }; b.games.bee.open[2] = { b: [3] };
  const s = merge(a, b); expect(s.games.bee).toEqual({ at: 4, done: [2, 2, 1], intro: true, open: { 2: { b: [3] }, 4: { b: [1] } } }); expect(s.games.wv).toEqual(b.games.wv); expect(s.games.pot).toEqual(fresh().games.pot);
  expect(s).toMatchObject({ music: false, seen: ['x', 'y'] }); expect(merge(b, a).games.bee.done).toEqual([2, 2, 1]); expect(merge(b, a).games.bee.at).toBe(4);
});
test('saves: broken ones are repaired', () => {
  for (const bad of [null, '', '{', '3', '[]', '{"games":{"bee":{"at":"x","done":[7,null],"open":{"1":{"b":"no"}}}}}']) expect(() => read(bad)).not.toThrow();
  expect(read('{"games":{"pot":{"at":99,"done":[1]}}}').games.pot.at).toBe(2);
});
test('saves: boards from before the levels were made again are let go, and progress stays', () => {
  const old = { v: 1, seen: [], games: { bee: { at: 20, done: Array(19).fill(1), open: { 12: { b: [1] }, 20: { b: [1] } } } } };
  const g = read(JSON.stringify(old)).games.bee; expect(Object.keys(g.open)).toEqual(['12']); expect(g).toMatchObject({ at: 20, done: old.games.bee.done });
  expect(Object.keys(read(JSON.stringify({ ...old, made: 2 })).games.bee.open)).toEqual(['12', '20']);
});
test('Potluck: a mystery fruit never makes a finished line take the wrong basket', () => {
  const p: pot.PotLevel = { n: 2, f: 3, baskets: [[0, 1], [0, 9], [1, 2], [0, 0]], given: [-1, -1, -1, -1], sol: [0, 1, 0, 2], order: [] };
  // the top row could be either basket, so neither is used up yet
  expect(pot.usedBaskets(p, [0, 1, -1, -1])).toEqual([]); expect(pot.basketsFor(p, [0, 1, -1, -1], 1)).toEqual([0, 1, 2, 3]);
  expect(pot.lineState(p, [0, 1, 0, 2]).every(x => x > 0)).toBe(true);
});
