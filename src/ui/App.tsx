import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import type { GameId } from '../games/common.ts';
import { IDS } from '../games/index.ts';
import { listMusic, menuMusic } from '../music.ts';
import { newer, update } from '../offline/update.ts';
import { Home } from './Home.tsx';
import { ICON } from '../art.ts';
import { Art } from './bits.tsx';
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
  const list = page === 'levels';
  useLayoutEffect(() => { if (!id) menuMusic(); else if (list) listMusic(); }, [id, list]);
  return <><News />{!id ? <Home /> : list ? <Levels id={id} /> : <Play key={id} id={id} />}</>;
}

/** Says that a newer version is ready. It lies over the top bar, so that the board never moves under a finger. */
function News() {
  const [, tick] = useState(0), [busy, set] = useState(false);
  useEffect(() => { const f = () => tick(n => n + 1), stop = newer.listen(f); f(); return stop; }, []);
  return <div class="news" role="status" hidden={!newer.shown}>{newer.shown && <>
    <span>A new version is ready</span>
    <button class="go" disabled={busy} onClick={() => { set(true); void update(); }}>{busy ? 'Updating' : 'Update'}</button>
    <button class="round" aria-label="Later" onClick={newer.later}><Art s={ICON.close} /></button>
  </>}</div>;
}
