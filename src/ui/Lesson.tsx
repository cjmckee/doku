import { useEffect, useState } from 'preact/hooks';
import { hand } from '../art.ts';
import type { Lesson } from '../lessons.ts';
import type { PotLevel } from '../games/pot.ts';
import { Art, Sheet } from './bits.tsx';
import { Baskets, Board } from './Board.tsx';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** One or more lessons in a row, each with its little board playing by itself. */
export function Lessons({ all, close, cta, walk }: { all: Lesson[]; close: () => void; cta: string; /** Opens level 0. */ walk?: () => void }) {
  const [i, set] = useState(0), t = all[i], last = i === all.length - 1;
  return <Sheet label={t.title} close={close} class="lesson">
    <Demo key={t.id} t={t} />
    <div class="words" aria-live="polite"><h2>{t.title}</h2><p>{t.text}</p></div>
    {all.length > 1 && <div class="dots" aria-label={`${i + 1} of ${all.length}`}>{all.map((_, j) => <i key={j} class={j === i ? 'on' : ''} />)}</div>}
    <div class="pair">{i > 0 && <button class="quiet" onClick={() => set(i - 1)}>Back</button>}<button class="big" onClick={() => last ? close() : set(i + 1)}>{last ? cta : 'Next'}</button></div>
    {walk && <button class="quiet" onClick={walk}>Solve one together</button>}
  </Sheet>;
}

function Demo({ t }: { t: Lesson }) {
  const [at, set] = useState(still() ? t.frames.length - 1 : 0), f = t.frames[at], { n } = t.p;
  useEffect(() => { if (still()) return; const w = setTimeout(() => set((at + 1) % t.frames.length), f.ms ?? 1400); return () => clearTimeout(w); }, [at]);
  // where the finger is, in squares from the corner of the board
  const edge = t.game === 'pot' ? .5 : t.game === 'wv' ? .4 : 0, x = f.finger, l = x !== undefined && x < 0 ? -1 - x : -1;
  const [col, row] = x === undefined ? [n * .75, n + .3] : l >= n ? [edge + l - n + .5, edge / 2] : l >= 0 ? [edge / 2, edge + l + .5] : [edge + x % n + .5, edge + (x / n | 0) + .5];
  return <div class={'demo ' + t.game} aria-hidden="true">
    <div class="mini"><Board id={t.game} p={t.p} b={f.b} focus={f.focus} line={f.line} demo />
      <span key={at} class={'finger' + (x === undefined ? ' away' : '')} style={`left:${col / (n + edge) * 100}%;top:${row / (n + edge) * 100}%`}><Art s={hand} /></span></div>
    {t.game === 'pot' && <Baskets p={t.p as PotLevel} b={f.b} line={f.line} />}
  </div>;
}
