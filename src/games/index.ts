import * as bee from './bee.ts';
import type { GameId, Hint } from './common.ts';
import * as pot from './pot.ts';
import * as wv from './wv.ts';

export type AnyLevel = bee.BeeLevel | pot.PotLevel | wv.WvLevel;
interface Rules { gen(level: number): AnyLevel; blank(p: AnyLevel): number[]; fits(p: AnyLevel, b: number[]): boolean; solved(p: AnyLevel, b: number[]): boolean; full(p: AnyLevel, b: number[]): boolean; hint(p: AnyLevel, b: number[]): Hint | null }
/** What all three games can do. Each one is only ever given its own levels. */
export const RULES = { bee, pot, wv } as unknown as Record<GameId, Rules>;
export const IDS: GameId[] = ['bee', 'pot', 'wv'];
export const NAME: Record<GameId, string> = { bee: 'Beeline', pot: 'Potluck', wv: 'Overlap' };
export const PITCH: Record<GameId, string> = { bee: 'Follow the bees to hidden flowers', pot: 'A crossword made of fruit', wv: 'Weave ribbons into color patches' };

const made = new Map<string, AnyLevel>();
export function level(id: GameId, l: number): AnyLevel {
  const key = id + l; let p = made.get(key);
  if (!p) { p = RULES[id].gen(l); made.set(key, p); if (made.size > 12) made.delete(made.keys().next().value!); }
  return p;
}
