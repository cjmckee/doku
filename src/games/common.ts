/** Which game: Beeline, Potluck or Overlap. These ids are in people's saves, so they never change. */
export type GameId = 'bee' | 'pot' | 'wv';

/** What Hint shows. `cells` glow, `clues` are the squares or lines to look at, and `move` is what "Show me" does. */
export interface Hint { text: string; button: string; wrong: boolean; cells: number[]; clues: number[]; line?: number; move: { x: number; v: number } }

/** The same seed always gives the same numbers, so level 12 is the same level for everyone. */
export const rngFor = (seed: number) => {
  let a = seed * 2654435761 >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
};
export type Rng = () => number;
export const range = (n: number) => [...Array(n).keys()];
export function shuffle<T>(a: T[], r: Rng): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
