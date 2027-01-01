import { useRef, useState } from 'preact/hooks';
import * as art from '../art.ts';
import { feel } from '../feel.ts';
import { setMusic } from '../music.ts';
import { bring, fromCode, save, settle, toCode } from '../save.ts';
import { Art, Sheet } from './bits.tsx';

// Adding the game to an iPhone's home screen. No browser there can ask for it, so these are the steps to do it by hand.
// The icon keeps its own save, apart from the browser's. Progress is copied here, and pasted when the icon first opens.

const Share = () => <svg viewBox="0 0 24 24" fill="none" stroke="#0a7aff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 9H6v12h12V9h-2.5M12 15V2.5M8.5 6 12 2.5 15.5 6" /></svg>;
const Plus = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M12 8v8M8 12h8" /></svg>;
const Copy = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="12" height="12" rx="3" /><path d="M15.5 8.5v-2a3 3 0 0 0-3-3h-6a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h2" /></svg>;
const Head = ({ title, close }: { title: string; close: () => void }) => <div class="head"><h2>{title}</h2><button class="round" aria-label="Close" onClick={close}><Art s={art.ICON.close} /></button></div>;

/** Copies a text, or shows it to copy by hand when the browser doesn't allow that. */
function CopyButton({ text, label }: { text: () => string; label: string }) {
  const [done, set] = useState(false), [shown, show] = useState(''), box = useRef<HTMLTextAreaElement>(null);
  const copy = async () => { const t = text(); try { await navigator.clipboard.writeText(t); set(true); feel('plant'); } catch { show(t); setTimeout(() => box.current?.select()); } };
  return <><button class="big" onClick={copy}><span aria-live="polite">{done ? 'Copied' : label}</span></button>{shown && <textarea class="code" ref={box} readOnly rows={3} value={shown} aria-label="Copy this text" />}</>;
}

/** Where Share is. Safari moved it in versions 26 and 27. Its number is in every Safari's user agent, and no other browser has it. */
function where() {
  const safari = +(/Version\/(\d+)/.exec(navigator.userAgent)?.[1] ?? 0);
  if (!/iPhone|iPod/.test(navigator.userAgent)) return 'At the top of the screen.';
  return !safari ? 'Beside the address, or in the menu.' : safari >= 27 ? 'Not there? Tap the three lines beside the address first.' : safari === 26 ? 'Not there? Tap the three dots beside the address first.' : 'At the bottom of the screen.';
}

export function AddHome({ close }: { close: () => void }) {
  // pages inside other apps can't do it, and those leave out Safari's name
  if (!/Safari\//.test(navigator.userAgent)) return <Sheet label="Add to home screen" close={close}>
    <Head title="Open Doku in Safari first" close={close} /><p>This app can't add to the home screen. Copy the link, paste it in Safari, then tap Add to home screen in Settings there.</p>
    <CopyButton label="Copy link" text={() => location.href.split('#')[0]} />
  </Sheet>;
  const played = Object.values(save.games).some(g => g.intro || g.done.length || Object.keys(g.open).length);
  return <Sheet label="Add to home screen" close={close}>
    <Head title="Add to home screen" close={close} />
    <ol class="steps">
      {played && <li><Copy /><div><b>Copy your progress</b>Doku on your home screen starts with no levels solved, so you will paste it there.<CopyButton label="Copy" text={() => toCode(save)} /></div></li>}
      <li><Share /><div><b>Tap Share</b>{where()}</div></li>
      <li><Plus /><div><b>Tap Add to Home Screen</b>Not there? Scroll down, or tap View More.</div></li>
      <li><img src="./icon-180.png" alt="" /><div><b>Open Doku from its icon</b>{played ? 'Then tap Paste my progress.' : 'It works without a connection.'}</div></li>
    </ol>
  </Sheet>;
}

/** In the icon's own copy of the game: the first time it opens, and from Settings. */
export function Bring({ first, close }: { first?: boolean; close: () => void }) {
  const [hand, byHand] = useState(false), [wrong, set] = useState(false);
  const take = (text: string) => { const s = fromCode(text); if (!s) { set(!!text.trim()); byHand(true); return; } bring(s); setMusic(save.music); feel('plant'); close(); };
  const paste = async () => { let t = ''; try { t = await navigator.clipboard.readText(); } catch { /* not allowed, so by hand */ } take(t); };
  const leave = () => { if (first) settle(); close(); };
  return <Sheet label="Paste your progress" close={leave}>
    <Head title={first ? 'Already playing in Safari?' : 'Paste your progress'} close={leave} />
    <p>In Safari, open Doku's Settings, tap Add to home screen, then Copy. Come back here to paste it.{!first && ' You keep the levels you solved here too.'}</p>
    <button class="big" onClick={paste}>Paste my progress</button>
    {hand && <textarea class="code" rows={3} placeholder="Or paste it here" aria-label="Paste your progress here" onInput={e => take(e.currentTarget.value)} />}
    <p class="small" role="status" hidden={!wrong}>{wrong && "That isn't progress from Doku. Copy it again in Safari."}</p>
    {first && <button class="quiet" onClick={leave}>Start new</button>}
  </Sheet>;
}
