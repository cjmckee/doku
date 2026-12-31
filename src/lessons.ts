import type { BeeLevel } from './games/bee.ts';
import type { GameId } from './games/common.ts';
import type { AnyLevel } from './games/index.ts';
import type { PotLevel } from './games/pot.ts';
import { same, type WvLevel } from './games/wv.ts';

// The short lessons. One is shown the first time a level needs it, and all of them are under the ? button afterwards.
// Each plays a few frames on a tiny real board.

/** b: the board. finger: the square it taps, or a line as -1 minus its number. focus and line: as when a player taps a bee or an arrow. */
export interface Frame { b: number[]; finger?: number; focus?: number; line?: number; ms?: number }
export interface Lesson { id: string; game: GameId; title: string; text: string; when(p: AnyLevel, level: number): boolean; p: AnyLevel; frames: Frame[] }

const on = (size: number, blank: number, put: Record<number, number> = {}) => Array.from({ length: size }, (_, x) => put[x] ?? blank);
const F = (put: Record<number, number> = {}) => on(16, -1, put), W = (put: Record<number, number> = {}) => on(9, 0, put);
const bees = (clues: BeeLevel['clues'], k = 2): BeeLevel => ({ n: 4, k, clues, sol: [], order: [] });
const weave = (R: number[], C: number[], clues: WvLevel['clues']): WvLevel => ({ n: 3, k: 3, R, C, clues, sol: [], order: [] });
const fruit: PotLevel = { n: 2, f: 3, baskets: [[0, 1], [1, 2], [0, 2], [1, 1]], given: [-1, -1, -1, -1], sol: [0, 1, 2, 1], order: [] };
const weaves = weave([0, 1, 0], [2, 0, 1], [{ p: 4, v: 3 }]);

export const LESSONS: Lesson[] = [
  { id: 'bee-steps', game: 'bee', title: 'Bees count steps', text: 'This pink bee says 2, so the pink flower is exactly 2 steps away. Count up, down and sideways, never diagonally.', when: () => true,
    p: bees([{ p: 5, c: 0, d: 2 }], 1), frames: [{ b: F() }, { b: F(), finger: 5, focus: 5, ms: 2200 }, { b: F({ 7: 0 }), finger: 7, ms: 2400 }] },
  { id: 'bee-closest', game: 'bee', title: 'Only the closest counts', text: 'A bee talks about its closest flower. So every other color has to be farther away than that.', when: () => true,
    p: bees([{ p: 5, c: 0, d: 2 }]), frames: [{ b: F({ 7: 0 }), focus: 5 }, { b: F({ 7: 0, 9: 1 }), finger: 9, focus: 5, ms: 2200 }, { b: F({ 7: 0, 15: 1 }), finger: 15, focus: 5, ms: 2600 }] },
  { id: 'bee-plain', game: 'bee', title: 'No number? Check the ground', text: "This bee only knows that pink is its closest flower. Each square takes the color of the closest flower you've planted, so a pink bee has to end up on pink.", when: p => (p as BeeLevel).clues.some(q => q.c >= 0 && !q.d && !q.far && q.e === undefined),
    p: bees([{ p: 5, c: 0, d: 0 }]), frames: [{ b: F({ 13: 1 }) }, { b: F({ 13: 1, 3: 0 }), finger: 3, ms: 2600 }, { b: F({ 13: 1 }), finger: 3, ms: 700 }, { b: F({ 13: 1, 1: 0 }), finger: 1, ms: 3000 }] },
  { id: 'bee-swipe', game: 'bee', title: 'Swipe to cross out', text: "Drag across empty squares to mark where flowers can't be. Drag over the marks again to clear them.", when: (_, l) => l >= 3,
    p: bees([{ p: 5, c: 0, d: 2 }]), frames: [{ b: F(), finger: 0, ms: 900 }, { b: F({ 0: 9 }), finger: 0, ms: 300 }, { b: F({ 0: 9, 1: 9 }), finger: 1, ms: 300 }, { b: F({ 0: 9, 1: 9, 2: 9 }), finger: 2, ms: 1800 }] },
  { id: 'bee-white', game: 'bee', title: "White bees can't see color", text: 'Some flower is exactly this many steps away, and none are closer. You have to work out which one it is.', when: p => (p as BeeLevel).clues.some(q => q.c < 0 && !q.far),
    p: bees([{ p: 5, c: -1, d: 2 }]), frames: [{ b: F() }, { b: F(), finger: 5, focus: 5, ms: 2000 }, { b: F({ 7: 0 }), finger: 7, ms: 2000 }, { b: F({ 15: 0 }), finger: 15, ms: 1600 }, { b: F({ 15: 0, 8: 1 }), finger: 8, ms: 2600 }] },
  { id: 'bee-hedge', game: 'bee', title: 'Around the hedge', text: "Nothing grows in a hedge, and bees can't cross one. Count the steps the long way around.", when: p => !!(p as BeeLevel).walls,
    p: { ...bees([{ p: 5, c: 0, d: 4 }], 1), walls: [2, 6] }, frames: [{ b: F() }, { b: F(), finger: 5, focus: 5, ms: 2400 }, { b: F({ 7: 0 }), finger: 7, focus: 5, ms: 2800 }] },
  { id: 'bee-torn', game: 'bee', title: 'Torn between two', text: 'A bee with two colors is exactly as far from one as from the other. Every other flower is farther away.', when: p => (p as BeeLevel).clues.some(q => q.e !== undefined),
    p: bees([{ p: 5, c: 0, d: 0, e: 1 }]), frames: [{ b: F({ 7: 0 }) }, { b: F({ 7: 0, 15: 1 }), finger: 15, ms: 2400 }, { b: F({ 7: 0 }), finger: 15, ms: 700 }, { b: F({ 7: 0, 13: 1 }), finger: 13, ms: 2800 }] },
  { id: 'bee-moth', game: 'bee', title: 'Moths look far away', text: "A moth is the opposite of a bee: it talks about the farthest flower. This one says pink is farther away than all the others.", when: p => (p as BeeLevel).clues.some(q => q.far),
    p: bees([{ p: 0, c: 0, d: 0, far: true }]), frames: [{ b: F({ 6: 1 }) }, { b: F({ 6: 1, 1: 0 }), finger: 1, ms: 2400 }, { b: F({ 6: 1 }), finger: 1, ms: 700 }, { b: F({ 6: 1, 15: 0 }), finger: 15, ms: 2800 }] },

  { id: 'pot-lines', game: 'pot', title: 'One basket per line', text: 'Every row and every column holds the fruit from one basket. The fruit can go in any order.', when: () => true,
    p: fruit, frames: [{ b: [-1, -1, -1, -1] }, { b: [0, -1, -1, -1], finger: 0 }, { b: [0, 1, -1, -1], finger: 1, ms: 2000 }, { b: [0, 1, 2, -1], finger: 2, ms: 2000 }, { b: [0, 1, 2, 1], finger: 3, ms: 2800 }] },
  { id: 'pot-fit', game: 'pot', title: 'See what still fits', text: 'Each basket is used once. Tap an arrow to light up the baskets that could still go in that row or column.', when: () => true,
    p: fruit, frames: [{ b: [0, 1, -1, -1] }, { b: [0, 1, -1, -1], finger: -4, line: 3, ms: 2600 }, { b: [0, 1, 2, -1], finger: 2, ms: 1600 }, { b: [0, 1, 2, -1], finger: -2, line: 1, ms: 2600 }] },
  { id: 'pot-spare', game: 'pot', title: 'One basket too many', text: "There's a spare basket in the list that no row or column uses. Part of the puzzle is finding out which.", when: p => (p as PotLevel).baskets.length > 2 * p.n,
    p: { ...fruit, baskets: [[0, 1], [1, 2], [0, 0], [0, 2], [1, 1]] }, frames: [{ b: [0, -1, -1, -1] }, { b: [0, 1, -1, -1], finger: 1, ms: 1600 }, { b: [0, 1, 2, -1], finger: 2, ms: 1600 }, { b: [0, 1, 2, 1], finger: 3, ms: 3000 }] },
  { id: 'pot-gap', game: 'pot', title: 'Mind the gap', text: 'A row or column with a gap has fewer squares, so it needs a smaller basket.', when: p => (p as PotLevel).given.includes(-2),
    p: { n: 3, f: 3, baskets: [[0, 1], [0, 1, 2], [1, 1, 2], [2, 2], [0, 2, 2], [0, 1, 1]], given: [-2, -1, -1, 2, 1, 1, 2, 2, 0], sol: [-2, 0, 1, 2, 1, 1, 2, 2, 0], order: [] }, frames: [{ b: [-2, -1, -1, 2, 1, 1, 2, 2, 0] }, { b: [-2, -1, -1, 2, 1, 1, 2, 2, 0], finger: -1, line: 0, ms: 2200 }, { b: [-2, 0, -1, 2, 1, 1, 2, 2, 0], finger: 1 }, { b: [-2, 0, 1, 2, 1, 1, 2, 2, 0], finger: 2, ms: 2800 }] },
  { id: 'pot-twins', game: 'pot', title: 'Twin squares', text: 'Two squares on one stem always hold the same fruit. Find one and you have both.', when: p => !!(p as PotLevel).twins,
    p: { ...fruit, baskets: [[0, 1], [0, 2], [0, 0], [1, 2]], twins: [[0, 2]], sol: [0, 1, 0, 2] }, frames: [{ b: [-1, 1, -1, -1] }, { b: [0, 1, -1, -1], finger: 0, ms: 1600 }, { b: [0, 1, 0, -1], finger: 2, ms: 2200 }, { b: [0, 1, 0, 2], finger: 3, ms: 2400 }] },
  { id: 'pot-any', game: 'pot', title: 'Mystery fruit', text: 'The ? in a basket can be any fruit. The rest of the basket still has to match.', when: p => (p as PotLevel).baskets.some(b => b.includes(9)),
    p: { ...fruit, baskets: [[0, 1], [2, 9], [0, 2], [1, 1]] }, frames: [{ b: [0, 1, -1, -1] }, { b: [0, 1, 2, -1], finger: 2, ms: 1800 }, { b: [0, 1, 2, 1], finger: 3, ms: 3000 }] },

  { id: 'wv-top', game: 'wv', title: 'Pick the ribbon on top', text: 'Two ribbons cross at every square. Tap to choose which one is on top, and the square takes its color.', when: () => true,
    p: weave([0, 1, 0], [2, 0, 1], []), frames: [{ b: W() }, { b: W({ 0: 1 }), finger: 0, ms: 1500 }, { b: W({ 0: 2 }), finger: 0, ms: 1500 }, { b: W({ 0: 2, 3: 2 }), finger: 3, ms: 2000 }] },
  { id: 'wv-patch', game: 'wv', title: 'Match the patch size', text: 'Touching squares of one color make a patch. A 3 means its patch has exactly 3 squares. Corners don\'t count as touching.', when: () => true,
    p: weaves, frames: [{ b: W({ 0: 2, 2: 1, 8: 1 }) }, { b: W({ 0: 2, 2: 1, 8: 1, 4: 1 }), finger: 4, ms: 1800 }, { b: W({ 0: 2, 2: 1, 8: 1, 4: 1, 3: 1 }), finger: 3, ms: 2800 }] },
  { id: 'wv-same', game: 'wv', title: 'Already settled', text: 'When both ribbons are the same color, there\'s nothing to choose. These squares are good places to start.', when: (p, l) => l >= 2 && (p as WvLevel).sol.some((_, x) => same(p as WvLevel, x)),
    p: weave([0, 1, 2], [0, 2, 1], [{ p: 0, v: 2 }]), frames: [{ b: W({ 2: 2 }), ms: 1500 }, { b: W({ 2: 2, 1: 1 }), finger: 1, ms: 1800 }, { b: W({ 2: 2, 1: 1, 3: 1 }), finger: 3, ms: 2600 }] },
  { id: 'wv-swipe', game: 'wv', title: 'Swipe along a ribbon', text: 'Drag sideways to bring a row to the top, or up and down for a column. It works on several squares at once.', when: (_, l) => l >= 3,
    p: weave([0, 1, 0], [2, 0, 2], []), frames: [{ b: W(), finger: 3, ms: 900 }, { b: W({ 3: 1 }), finger: 3, ms: 250 }, { b: W({ 3: 1, 4: 1 }), finger: 4, ms: 250 }, { b: W({ 3: 1, 4: 1, 5: 1 }), finger: 5, ms: 1500 }, { b: W({ 3: 1, 4: 1, 5: 1 }), finger: 0, ms: 600 }, { b: W({ 0: 2, 3: 2, 4: 1, 5: 1 }), finger: 3, ms: 250 }, { b: W({ 0: 2, 3: 2, 6: 2, 4: 1, 5: 1 }), finger: 6, ms: 1800 }] },
  { id: 'wv-ends', game: 'wv', title: 'Ribbon totals', text: "A number at the end of a ribbon counts every square in that row or column that shows the ribbon's color.", when: p => !!(p as WvLevel).ends,
    p: { ...weave([0, 1, 0], [2, 0, 1], []), ends: [-1, 2, -1, -1, -1, -1] }, frames: [{ b: W() }, { b: W({ 4: 1 }), finger: 4, ms: 1800 }, { b: W({ 4: 1, 3: 1 }), finger: 3, ms: 1800 }, { b: W({ 4: 1, 3: 2 }), finger: 3, ms: 2800 }] },
  { id: 'wv-holes', game: 'wv', title: 'Holes in the cloth', text: "A hole has no color, and patches can't cross it. They have to go around.", when: p => !!(p as WvLevel).holes,
    p: { ...weave([0, 1, 0], [2, 0, 1], [{ p: 1, v: 3 }]), holes: [4] }, frames: [{ b: W() }, { b: W({ 0: 1 }), finger: 0, ms: 1600 }, { b: W({ 0: 1, 2: 1 }), finger: 2, ms: 2800 }] },
  { id: 'wv-pairs', game: 'wv', title: 'Two of a kind', text: 'Two matching buttons are always in the same patch, so their squares have to be joined by one color.', when: p => !!(p as WvLevel).pairs,
    p: { ...weave([0, 1, 0], [2, 0, 1], []), pairs: [[0, 2]] }, frames: [{ b: W({ 0: 1 }) }, { b: W({ 0: 1, 2: 2 }), finger: 2, ms: 2200 }, { b: W({ 0: 1, 2: 1 }), finger: 2, ms: 2800 }] },
  { id: 'wv-more', game: 'wv', title: 'This many or more', text: 'A 3+ means its patch has 3 squares or more. It can be any size from there up.', when: p => (p as WvLevel).clues.some(q => q.more),
    p: weave([0, 1, 0], [2, 0, 1], [{ p: 1, v: 3, more: true }]), frames: [{ b: W() }, { b: W({ 0: 1 }), finger: 0 }, { b: W({ 0: 1, 2: 1 }), finger: 2, ms: 2000 }, { b: W({ 0: 1, 2: 1, 4: 2 }), finger: 4, ms: 2800 }] },
];
export const lessonsFor = (game: GameId, p: AnyLevel, level: number) => LESSONS.filter(t => t.game === game && t.when(p, level));
