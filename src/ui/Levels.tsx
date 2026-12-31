import { useState } from 'preact/hooks';
import { ICON } from '../art.ts';
import { range, type GameId } from '../games/common.ts';
import { NAME } from '../games/index.ts';
import { count, keep, save, unlocked } from '../save.ts';
import { back } from './App.tsx';
import { Art } from './bits.tsx';

const PAGE = 50;
export function Levels({ id }: { id: GameId }) {
  const g = save.games[id], top = unlocked(g), [page, set] = useState(Math.max(0, g.at - 1) / PAGE | 0), { solved, clean } = count(g);
  const pick = (l: number) => { g.at = l; keep(); back(id); };
  return <main class="levels">
    <header class="bar"><button class="round" aria-label="Back" onClick={() => back(id)}><Art s={ICON.back} /></button><h1>{NAME[id]}</h1><span class="round" /></header>
    <p class="tally"><span><b>{solved}</b> solved</span><span class="gold"><b>{clean}</b> without hints</span></p>
    {!page && <button class={'zero' + (g.at ? '' : ' here')} onClick={() => pick(0)}><b>Level 0</b>{g.intro ? 'Solve one together again' : 'Solve one together, step by step'}</button>}
    <div class="grid">{range(PAGE).map(i => {
      const l = page * PAGE + i + 1, d = g.done[l - 1] ?? 0, locked = l > top;
      return <button key={l} disabled={locked} class={(d === 2 ? 'clean' : d ? 'done' : '') + (l === g.at ? ' here' : '')} aria-label={`Level ${l}${locked ? ', locked' : d === 2 ? ', solved without hints' : d ? ', solved' : g.open[l] ? ', started' : ''}`} onClick={() => pick(l)}>{l}</button>;
    })}</div>
    <div class="turn"><button class="round" aria-label="Earlier levels" disabled={!page} onClick={() => set(page - 1)}><Art s={ICON.back} /></button><span>Levels {page * PAGE + 1} to {(page + 1) * PAGE}</span><button class="round flip" aria-label="Later levels" onClick={() => set(page + 1)}><Art s={ICON.back} /></button></div>
  </main>;
}
