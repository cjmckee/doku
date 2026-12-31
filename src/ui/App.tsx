import { useEffect, useState } from 'preact/hooks';
import type { GameId } from '../games/common.ts';
import { IDS } from '../games/index.ts';
import { Home } from './Home.tsx';
import { Levels } from './Levels.tsx';
import { Play } from './Play.tsx';

// The address says where you are, so the phone's back button works: nothing for home, #bee to play and #bee-levels.
const TINT: Record<GameId | '', string> = { '': '#ffc83d', bee: '#2f8f5b', pot: '#e8553f', wv: '#3a3fa8' };
let depth = 0;
export const go = (to: string) => { depth++; location.hash = to; };
export const back = (to = '') => { if (depth > 0) { depth--; history.back(); } else location.replace('#' + to); };

export function App() {
  const [at, set] = useState(location.hash.slice(1));
  useEffect(() => { const f = () => set(location.hash.slice(1)); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const [name, page] = at.split('-'), id = IDS.find(i => i === name);
  useEffect(() => { document.body.dataset.g = id ?? ''; document.querySelector('meta[name=theme-color]')?.setAttribute('content', TINT[id ?? '']); }, [id]);
  return !id ? <Home /> : page === 'levels' ? <Levels id={id} /> : <Play key={id} id={id} />;
}
