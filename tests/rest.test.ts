import { expect, test } from 'vitest';
import * as bee from '../src/games/bee.ts';
import { RULES } from '../src/games/index.ts';
import * as pot from '../src/games/pot.ts';
import * as wv from '../src/games/wv.ts';
import { LESSONS } from '../src/lessons.ts';
import { finish, fresh, read, unlocked } from '../src/save.ts';

const last = (id: string) => { const t = LESSONS.find(x => x.id === id)!; return { t, b: t.frames.at(-1)!.b }; };
test('lessons show boards that follow the rules, and end on a happy one', () => {
  for (const t of LESSONS) for (const f of t.frames) { expect(RULES[t.game].fits(t.p, f.b), t.id).toBe(true); if (t.game === 'wv') f.b.forEach((v, x) => expect(v && wv.same(t.p as wv.WvLevel, x), t.id).toBeFalsy()); }
  for (const id of ['bee-steps', 'bee-closest', 'bee-plain', 'bee-white']) { const { t, b } = last(id), p = t.p as bee.BeeLevel; expect(bee.solved(p, b), id).toBe(true); }
  { const { t, b } = last('pot-lines'); expect(pot.solved(t.p as pot.PotLevel, b)).toBe(true); }
  for (const id of ['wv-patch', 'wv-same']) { const { t, b } = last(id), p = t.p as wv.WvLevel; expect(p.clues.map(q => wv.mood(p, b, q)), id).toEqual(p.clues.map(() => 1)); }
});
test('the lesson about numberless bees shows an unhappy bee first', () => {
  const t = LESSONS.find(x => x.id === 'bee-plain')!, p = t.p as bee.BeeLevel; expect(bee.mood(p, t.frames[1].b, p.clues[0])).toBe(-1);
});
test('saves: progress moves on, and never goes backward', () => {
  const s = fresh(), g = s.games.bee; finish(g, 1, true); finish(g, 1, false); expect(g).toMatchObject({ at: 2, done: [2] }); finish(g, 2, false); expect(unlocked(g)).toBe(3);
  expect(read(JSON.stringify(s))).toEqual(s);
});
test('saves: broken ones are repaired', () => {
  for (const bad of [null, '', '{', '3', '[]', '{"games":{"bee":{"at":"x","done":[7,null],"open":{"1":{"b":"no"}}}}}']) expect(() => read(bad)).not.toThrow();
  expect(read('{"games":{"pot":{"at":99,"done":[1]}}}').games.pot.at).toBe(2);
});
