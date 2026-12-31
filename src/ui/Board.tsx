import * as art from '../art.ts';
import * as bee from '../games/bee.ts';
import { range, type GameId } from '../games/common.ts';
import type { AnyLevel } from '../games/index.ts';
import * as pot from '../games/pot.ts';
import * as wv from '../games/wv.ts';
import { Art } from './bits.tsx';

// Draws a board. The same drawing is used for play and for the lessons. Taps are handled in Play.tsx, by data-x and data-l.

export interface View {
  id: GameId; p: AnyLevel; b: number[];
  /** The bee that was tapped. */ focus?: number;
  /** The row or column that was tapped. */ line?: number;
  /** From a hint: squares that glow, and the bees or numbers to look at. */ cells?: number[]; clues?: number[];
  /** In level 0: squares that are ruled out, and the arrow to tap. */ gone?: number[]; arrow?: number;
  /** The square that just changed. */ last?: number;
  won?: boolean; /** Only to look at. */ demo?: boolean;
}
const wave = (n: number, x: number) => `--w:${((x / n | 0) + x % n) * 55}ms;`;

export function Board(v: View) {
  const { id, p } = v, side = id === 'pot' ? '.5fr ' : id === 'wv' ? '.4fr ' : '';
  return <div class={`board ${id}${v.won ? ' won' : ''}`} inert={v.demo} style={`--cols:${side}repeat(${p.n},minmax(0,1fr))`}>
    <div class="cells">{id === 'bee' ? <Bees {...v} p={p as bee.BeeLevel} /> : id === 'pot' ? <Fruit {...v} p={p as pot.PotLevel} /> : <Ribbons {...v} p={p as wv.WvLevel} />}</div>
  </div>;
}
const marks = (v: View, x: number) => (v.cells?.includes(x) ? ' glow' : '') + (v.clues?.includes(x) ? ' look' : '') + (v.last === x ? ' new' : '');

function Bees(v: View & { p: bee.BeeLevel }) {
  const { p, b, focus = -1 } = v, land = bee.ground(p, b), at = bee.beeAt(p, focus);
  return <>{range(p.n * p.n).map(x => {
    const q = bee.beeAt(p, x), d = at?.d ? bee.dist(p.n, x, focus) : 0, m = q ? bee.mood(p, b, q) : 0;
    const reach = !at || x === focus || !at.d ? '' : v.gone?.includes(x) ? ' near' : d === at.d ? q ? '' : ' reach' : d < at.d ? ' near' : '';
    return <button key={x} data-x={x} style={wave(p.n, x) + (land[x] >= 0 ? `background:${art.GROUND[land[x]]}` : '')} class={`c${q ? ' hive' : ''}${reach}${x === focus ? ' picked' : ''}${m < 0 ? ' sad' : ''}${marks(v, x)}`}
      aria-label={q ? `${q.c < 0 ? 'White' : bee.COLORS[q.c]} bee${q.d ? ', ' + bee.steps(q.d) : ''}${m < 0 ? ', unhappy' : ''}` : b[x] === bee.CROSS ? 'crossed out' : b[x] >= 0 ? bee.COLORS[b[x]] + ' flower' : 'empty'}>
      {q ? <Art s={art.svg(art.bee(q, m))} /> : v.gone?.includes(x) ? <Art s={art.svg(art.cross(true))} /> : b[x] === bee.CROSS ? <Art s={art.svg(art.cross())} /> : b[x] >= 0 ? <Art key={'f' + b[x]} s={art.svg(art.flower(b[x]))} /> : null}
    </button>;
  })}</>;
}

const TICK = '<path d="M28 52l16 16 30-34" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>', BANG = '<path d="M50 26v30M50 74v1" stroke="currentColor" stroke-width="13" stroke-linecap="round"/>';
function Fruit(v: View & { p: pot.PotLevel }) {
  const { p, b, line = -1 } = v, { n } = p, st = pot.lineState(p, b), L = pot.lines(n);
  const end = (l: number) => <button key={'l' + l} data-l={l} class={`end ${l < n ? 'row' : 'col'}${line === l ? ' on' : ''}${v.arrow === l ? ' look' : ''}${st[l] > 0 ? ' ok' : st[l] < 0 ? ' bad' : ''}`} aria-label={`${pot.lineName(n, l)}: show the baskets that fit`} aria-pressed={line === l}>
    <Art s={art.svg(st[l] > 0 ? TICK : st[l] < 0 ? BANG : l < n ? '<path d="M38 28l26 22-26 22z" fill="currentColor"/>' : '<path d="M28 38l22 26 22-26z" fill="currentColor"/>')} /></button>;
  return <><span key="corner" />{range(n).map(c => end(n + c))}{range(n).flatMap(r => [end(r), ...range(n).map(c => {
    const x = r * n + c, f = b[x], given = p.given[x] >= 0;
    return <button key={x} data-x={x} style={wave(n, x)} class={`c${given ? ' given' : ''}${line >= 0 ? L[line].includes(x) ? ' reach' : ' near' : ''}${marks(v, x)}`} aria-label={`${pot.lineName(n, r)}, ${pot.lineName(n, n + c)}: ${f < 0 ? 'empty' : pot.FRUIT[f]}`}>{f >= 0 && <Art key={'f' + f} s={art.svg(art.fruit(f))} />}</button>;
  })])}</>;
}
/** The list of baskets under the Potluck board. */
export function Baskets({ p, b, line = -1 }: { p: pot.PotLevel; b: number[]; line?: number }) {
  const st = pot.lineState(p, b), fit = line >= 0 ? pot.basketsFor(p, b, line) : [];
  return <div class={'baskets n' + p.n}>{p.baskets.map((t, i) => {
    const used = st.includes(i + 1), off = line >= 0 ? !fit.includes(i) : used;
    return <div key={i} role="img" class={`basket${off ? ' off' : ''}${used ? ' used' : ''}${line >= 0 && !off ? ' fit' : ''}`} aria-label={`Basket: ${t.map(f => pot.FRUIT[f]).join(', ')}${used ? ', used' : ''}`}>{t.map((f, j) => <Art key={j} s={art.svg(art.fruit(f, false))} />)}</div>;
  })}</div>;
}

function Ribbons(v: View & { p: wv.WvLevel }) {
  const { p, b } = v, { n } = p;
  return <><span key="corner" />{range(n).map(c => <Art key={'c' + c} class="rib col" s={art.ribbonEnd(p.C[c], false)} />)}{range(n).flatMap(r => [<Art key={'r' + r} class="rib row" s={art.ribbonEnd(p.R[r], true)} />, ...range(n).map(c => {
    const x = r * n + c, q = p.clues.find(t => t.p === x), fixed = wv.same(p, x), s = fixed ? wv.ROW : b[x], m = q ? wv.mood(p, b, q) : 0;
    return <button key={x} data-x={x} style={wave(n, x)} class={`c${m < 0 ? ' sad' : ''}${marks(v, x)}`} aria-label={`${fixed ? `both ribbons ${wv.RIBBONS[p.R[r]]}` : `${wv.RIBBONS[p.R[r]]} row, ${wv.RIBBONS[p.C[c]]} column: ${s ? (s === wv.ROW ? 'row' : 'column') + ' on top' : 'not chosen'}`}${q ? `, patch of ${q.v}` : ''}`}><Art key={'s' + s} s={art.svg(art.crossing(p.R[r], p.C[c], s, q?.v, m))} /></button>;
  })])}</>;
}
