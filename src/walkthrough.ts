import type { BeeLevel } from './games/bee.ts';
import type { GameId } from './games/common.ts';
import type { AnyLevel } from './games/index.ts';
import type { PotLevel } from './games/pot.ts';
import { COL, ROW, type WvLevel } from './games/wv.ts';

// Level 0 of every game: one small puzzle, solved together. Every step says why, and only the move it asks for counts.
// tests/walkthrough.test.ts checks that each step really follows from the clues it names.

export interface Step {
  say: string;
  /** What the step waits for: a move, a tap on a bee, or a tap on an arrow. Without any, a Continue button. */
  put?: { x: number; v: number }; look?: number; arrow?: number;
  /** What to show meanwhile. gone: outlined squares that are ruled out. */
  focus?: number; line?: number; gone?: number[]; cells?: number[]; clues?: number[];
}
export interface Walk { p: AnyLevel; steps: Step[]; done: string }

const bee: BeeLevel = { n: 4, k: 3, clues: [{ p: 6, c: 0, d: 2 }, { p: 9, c: 1, d: 2 }, { p: 4, c: 2, d: 1 }], sol: [3, 12, 0], order: [0, 1, 2] };
const pot: PotLevel = { n: 3, f: 4, baskets: [[0, 3, 3], [0, 0, 1], [1, 1, 2], [0, 1, 2], [1, 1, 3], [2, 2, 3]], given: [0, 0, -1, 3, -1, -1, -1, -1, 2], sol: [0, 0, 1, 3, 1, 1, 3, 2, 2], order: [2, 6, 7, 4, 5] };
const wv: WvLevel = { n: 3, k: 3, R: [2, 0, 2], C: [2, 1, 0], clues: [{ p: 1, v: 3 }, { p: 3, v: 3 }, { p: 2, v: 1 }, { p: 5, v: 2 }], sol: [0, COL, ROW, COL, COL, 0, 0, COL, COL], order: [2, 1, 4, 3, 8, 7] };

export const WALKS: Record<GameId, Walk> = {
  bee: { p: bee, done: 'Every bee found its flower. Real levels work just like this.', steps: [
    { look: 6, say: 'Three flowers are hidden here, and the bees know where. Tap the pink bee.' },
    { look: 9, focus: 6, say: "Pink is exactly 2 steps away, so it's in one of the outlined squares. Tap the yellow bee to narrow it down." },
    { put: { x: 3, v: 0 }, focus: 6, gone: [1, 11, 14], clues: [9], say: "The yellow bee's closest flower is 2 steps away, so pink has to be farther from it. That rules out three squares. Plant pink in the last one." },
    { put: { x: 12, v: 1 }, focus: 9, gone: [1, 11, 14], clues: [6], say: 'Now pick yellow from the tray. It\'s 2 steps from its own bee, and three squares are too close to the pink bee. Plant it in the one that\'s left.' },
    { look: 4, say: 'Each square takes the color of its closest flower, so a happy bee sits on its own color. One to go: tap the blue bee.' },
    { put: { x: 0, v: 2 }, focus: 4, gone: [5, 8], clues: [9], say: 'Blue is 1 step away. Two of those squares are too close to the yellow bee. Pick blue. You know where it goes!' },
  ] },
  pot: { p: pot, done: 'Six baskets, six lines. Real levels work just like this.', steps: [
    { arrow: 0, say: 'Every row and column holds one basket from the list below. Tap the arrow beside the top row.' },
    { put: { x: 2, v: 1 }, line: 0, say: 'Only one basket has two strawberries, and its other fruit is a lemon. Pick the lemon, then tap the glowing square.' },
    { arrow: 3, say: 'The top row is done, and its basket is used up. Columns work the same way. Tap the arrow above the first one.' },
    { put: { x: 6, v: 3 }, line: 3, say: 'Only one basket left has a strawberry and a pear. It needs a second pear, so add that.' },
    { put: { x: 7, v: 2 }, line: 2, say: 'Now the bottom row has a pear and a blueberry. One basket fits. What does it still need?' },
    { put: { x: 4, v: 1 }, line: 4, say: 'Your turn. The middle column has a strawberry and a blueberry. Which fruit is missing?' },
    { put: { x: 5, v: 1 }, line: 1, say: 'One square left! It has to work for its row and its column.' },
  ] },
  wv: { p: wv, done: 'Every number matches its patch. Real levels work just like this.', steps: [
    { cells: [0, 5, 6], say: 'Two ribbons cross at every square, and the top one gives it its color. These three are already settled: both ribbons match.' },
    { put: { x: 2, v: ROW }, clues: [5], say: "A 1 has to stand alone, and the square below it is pink. So it can't be pink. Tap it until teal is on top." },
    { put: { x: 1, v: COL }, clues: [2], say: "This one touches that lonely 1, so it can't be teal too. Tap until yellow is on top." },
    { put: { x: 4, v: COL }, clues: [1], say: 'The yellow 3 needs a patch of 3 squares. Down is the only way it can grow, so make this one yellow.' },
    { put: { x: 3, v: COL }, clues: [3], say: 'This 3 sits between two teal squares. Make it teal and all three join up.' },
    { put: { x: 8, v: COL }, clues: [5], say: 'The pink 2 needs one more pink square. This is the only one it can still reach.' },
    { put: { x: 7, v: COL }, clues: [1], say: "Last one! The yellow 3 only has 2 squares so far. You know what to do." },
  ] },
};
