import { readFileSync, writeFileSync } from 'node:fs';
import * as bee from '../src/games/bee.ts';
import * as pot from '../src/games/pot.ts';
import * as wv from '../src/games/wv.ts';

// Tries a dozen boards or more for every level from FROM to 100 and picks the one whose difficulty is closest to an even climb.
// Run it after changing how levels are made: npm run tune, which takes a few minutes, or with one game: npm run tune bee. It writes src/games/picks.ts. Levels before FROM keep their first board.
const FROM = 15, TO = 100, TRIES = (l: number) => l < 90 ? 12 : 30, G = { bee, pot, wv }, END = { bee: [15, 31], pot: [8, 16], wv: [8.5, 16.5] };
const only = process.argv[2] as keyof typeof G | undefined, file = new URL('../src/games/picks.ts', import.meta.url), out: Record<string, Record<number, number>> = {};
for (const id of only ? [only] : Object.keys(G) as (keyof typeof G)[]) {
  const g = G[id] as any, [a, z] = END[id]; out[id] = {}; const got: number[] = [];
  for (let l = FROM; l <= TO; l++) {
    // the first level with something new is a little easier
    const want = (a + (z - a) * (l - FROM) / (TO - FROM)) * (g.CLIMB.some(([f]: [number]) => f === l) ? .85 : 1);
    let best = { i: 0, off: Infinity, e: 0 };
    for (let i = 0; i < TRIES(l); i++) { const t = performance.now(), p = g.gen(l, i), ms = performance.now() - t, e = g.effort(p), off = Math.abs(e - want) + Math.max(0, ms - 150) / 100; if (off < best.off) best = { i, off, e }; }
    out[id][l] = best.i; got.push(best.e);
  }
  for (let i = 0; i < got.length; i += 10) { const s = got.slice(i, i + 10); console.log(id, `levels ${FROM + i} to ${FROM + i + s.length - 1}: difficulty ${(s.reduce((x, y) => x + y) / s.length).toFixed(1)}, ${Math.min(...s).toFixed(1)} to ${Math.max(...s).toFixed(1)}`); }
}
let text = readFileSync(file, 'utf8');
for (const [id, picks] of Object.entries(out)) text = text.replace(new RegExp(`(\\b${id}: )\\{[^}]*\\}`), `$1${JSON.stringify(picks).replaceAll('"', '')}`);
writeFileSync(file, text);
