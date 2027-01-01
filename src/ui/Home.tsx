import { useEffect, useState } from 'preact/hooks';
import pack from '../../package.json';
import * as art from '../art.ts';
import type { GameId } from '../games/common.ts';
import { IDS, NAME, PITCH } from '../games/index.ts';
import { feel } from '../feel.ts';
import { setMusic } from '../music.ts';
import { getSongs, offline } from '../offline/songs.ts';
import { apple, check, install, installed, newer, update } from '../offline/update.ts';
import { count, first, keep, reset, save } from '../save.ts';
import { CREDIT, MENU, SONGS } from '../songs.ts';
import { go } from './App.tsx';
import { Art, Sheet } from './bits.tsx';
import { AddHome, Bring } from './Install.tsx';

const at = (s: string, x: number, y: number, size: number, turn = 0) => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 100 100" overflow="visible"><g transform="rotate(${turn} 50 50)">${s}</g></svg>`;
const SCENE: Record<GameId, string> = {
  bee: `<path d="M0 150Q70 95 150 122T320 92V200H0z" fill="#1d6b41"/><path d="M150 168v32M262 148v52M206 182v18" stroke="#8bd450" stroke-width="6" stroke-linecap="round"/>${at(art.flower(0), 88, 74, 124)}${at(art.flower(1), 212, 72, 96, 12)}${at(art.flower(2), 172, 138, 66, 20)}<path d="M96 66q18-22 34-10t24-10" fill="none" stroke="#fff" stroke-width="3.5" stroke-dasharray="1 10" stroke-linecap="round"/>${at(art.bee({ p: 0, c: 0, d: 2 }, 1), 150, -4, 82, 8)}`,
  pot: `<ellipse cx="190" cy="186" rx="150" ry="22" fill="#b83726"/>${at(art.fruit(3), 78, 62, 104, -10)}${at(art.fruit(4), 208, 52, 98, 8)}${at(art.fruit(0), 142, 26, 100, 4)}${at(art.fruit(1), 120, 104, 98, -8)}${at(art.fruit(2), 196, 112, 82)}`,
  wv: [0, 1, 2].flatMap(r => [0, 1, 2, 3].map(c => at(art.crossing([1, 0, 2][r], [3, 1, 0, 2][c], [1, 2, 2, 1, 2, 1, 2, 2, 1, 1, 1, 2][r * 4 + c], r === 1 && c === 1 ? 4 : r === 0 && c === 2 ? 2 : undefined, 0), 40 + c * 74, -16 + r * 74, 74.5))).join(''),
};

export function Home() {
  const [open, set] = useState(false), [empty, fill] = useState(first && apple && installed()), [, redraw] = useState(0);
  return <main class="home">
    <header><h1>Doku</h1><button class="round" aria-label="Settings" onClick={() => set(true)}><Art s={art.ICON.gear} /></button></header>
    {IDS.map(id => {
      const g = save.games[id], { solved, clean } = count(g);
      return <a key={id} class={'band ' + id} href={'#' + id} onClick={e => { e.preventDefault(); feel('look'); go(id); }}>
        <Art class="scene" s={art.svg(SCENE[id], '0 0 320 200')} />
        <span class="name">{NAME[id]}</span><span class="pitch">{PITCH[id]}</span>
        <span class="how"><b>{g.at && (solved || g.intro || g.open[1]) ? `Level ${g.at}` : 'Start'}</b>{solved > 0 && <span>{solved} solved{clean ? `, ${clean} without hints` : ''}</span>}</span>
      </a>;
    })}
    {empty && <Bring first close={() => fill(false)} />}
    {open && <Settings close={() => set(false)} changed={() => redraw(n => n + 1)} />}
  </main>;
}

function Settings({ close, changed }: { close: () => void; /** The progress is different now. */ changed: () => void }) {
  const [, tick] = useState(0), [sure, ask] = useState(false), again = () => tick(n => n + 1), [over, lay] = useState<'' | 'add' | 'bring'>('');
  const [look, setLook] = useState<'' | 'busy' | 'new' | 'latest' | 'failed'>('');
  useEffect(() => { install.changed = again; return () => { install.changed = undefined; }; }, []);
  useEffect(() => newer.listen(again), []);
  useEffect(() => offline.listen(again), []);
  const seek = async () => { setLook('busy'); const f = await check(); setLook(f); if (f === 'new') void update(); };
  const toggle = (key: 'sound' | 'music' | 'buzz') => { save[key] = !save[key]; keep(); if (key === 'music') { setMusic(save.music); getSongs(); } feel('plant'); again(); };
  return <><Sheet label="Settings" close={close}>
    <div class="head"><h2>Settings</h2><button class="round" aria-label="Close" onClick={close}><Art s={art.ICON.close} /></button></div>
    <button class="switch" role="switch" aria-checked={save.sound} onClick={() => toggle('sound')}>Sound<i /></button>
    <button class="switch" role="switch" aria-checked={save.music} onClick={() => toggle('music')}>Music<i /></button>
    {save.music && offline.able && <div class="keepsongs">
      <button class="switch" role="switch" aria-checked={offline.on} aria-describedby="songs-here" onClick={() => { offline.set(!offline.on); feel('plant'); again(); }}>Keep music offline<i /></button>
      <p class="small" id="songs-here" role="status">{offline.says}</p>
    </div>}
    {'vibrate' in navigator && <button class="switch" role="switch" aria-checked={save.buzz} onClick={() => toggle('buzz')}>Vibration<i /></button>}
    {!installed() && (install.ask ? <button class="big" onClick={() => { void install.ask!.prompt(); install.ask = undefined; again(); }}>Add to home screen</button>
      : apple ? <button class="big" onClick={() => lay('add')}>Add to home screen</button>
      : <p>To keep Doku on your home screen, open your browser's menu and choose Install app or Add to home screen. It works without a connection.</p>)}
    {installed() && apple && <button class="quiet" onClick={() => lay('bring')}>Bring progress from Safari</button>}
    {sure ? <div class="pair"><button class="quiet" onClick={() => ask(false)}>Keep it</button><button class="big danger" onClick={() => { reset(); close(); }}>Erase everything</button></div> : <button class="quiet" onClick={() => ask(true)}>Start all games over</button>}
    <button class="quiet" disabled={look === 'busy' || look === 'new'} onClick={seek}>{look === 'busy' ? 'Checking...' : look === 'new' ? 'Updating...' : newer.ready ? 'Update to the new version' : 'Check for updates'}</button>
    <p class="small" role="status" hidden={look !== 'latest' && look !== 'failed'}>{look === 'latest' ? 'You have the newest version.' : look === 'failed' ? "Couldn't check for updates. Try again in a few minutes, with a connection." : ''}</p>
    <p class="small">Music: {[MENU, ...SONGS].map(s => s.title).join(', ')}. By {CREDIT.artist} (<a href={CREDIT.siteUrl} target="_blank" rel="noopener noreferrer">{CREDIT.site}</a>), licensed under <a href={CREDIT.licenseUrl} target="_blank" rel="noopener noreferrer">{CREDIT.license}</a>. {CREDIT.changes}</p>
    <p class="small">Progress is saved on this device. Version {pack.version}</p>
  </Sheet>
  {over === 'add' && <AddHome close={() => lay('')} />}
  {over === 'bring' && <Bring close={() => { lay(''); changed(); }} />}</>;
}
