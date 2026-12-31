import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import * as art from '../art.ts';
import { feel } from '../feel.ts';
import * as bee from '../games/bee.ts';
import { range, type GameId, type Hint } from '../games/common.ts';
import { level, NAME, prepare, RULES, type AnyLevel } from '../games/index.ts';
import * as pot from '../games/pot.ts';
import * as wv from '../games/wv.ts';
import { lessonsFor, type Lesson } from '../lessons.ts';
import { musicFor, musicWon } from '../music.ts';
import { finish, keep, save, unlocked } from '../save.ts';
import { WALKS, type Step } from '../walkthrough.ts';
import { back, go } from './App.tsx';
import { Art, Sheet } from './bits.tsx';
import { Baskets, Board } from './Board.tsx';
import { Lessons } from './Lesson.tsx';

const GOAL: Record<GameId, string> = { bee: 'Plant one flower of each color. Tap a bee to hear what it knows.', pot: 'Fill every row and column with its own basket of fruit.', wv: 'Tap a square to change the ribbon on top. Match every number.' };
const ALMOST: Record<GameId, string> = { bee: "Some bees aren't happy yet. Tap one to hear why.", pot: "The lines marked ! don't match a basket.", wv: "What's marked in red doesn't work yet." };
const CHEERS = ['Lovely!', 'Nicely done!', "That's it!", 'Beautiful!'];

/** One game being played. It changes in place and the page is drawn again after every move. */
interface Table { l: number; p: AnyLevel; b: number[]; undo: number[][]; tool: number; focus: number; line: number; last: number; hint: Hint | null; hinted: boolean; say: string; won: boolean; sheet: boolean; lessons: Lesson[]; help: boolean; /** Where the walkthrough is, in level 0. */ step: number; nudge: number }
interface Drag { from: 'tray' | 'board'; x: number; v: number; sx: number; sy: number; moved: boolean; kept: boolean; along?: 'row' | 'col' }

function deal(id: GameId, l: number): Table {
  const p = l ? level(id, l) : WALKS[id].p, kept = save.games[id].open[l], b = kept && RULES[id].fits(p, kept.b) ? [...kept.b] : RULES[id].blank(p);
  return { l, p, b, undo: [], tool: 0, focus: -1, line: -1, last: -1, hint: null, hinted: !!kept?.h, say: '', won: false, sheet: false, lessons: lessonsFor(id, p, l).filter(t => !save.seen.includes(t.id)), help: false, step: 0, nudge: 0 };
}

export function Play({ id }: { id: GameId }) {
  const ref = useRef<Table>(null as unknown as Table), [, tick] = useState(0), drag = useRef<Drag | null>(null), ghost = useRef<HTMLDivElement>(null), timer = useRef(0);
  const [lift, setLift] = useState(-1);
  ref.current ??= deal(id, save.games[id].at);
  const s = ref.current, R = RULES[id], g = save.games[id], draw = () => tick(n => n + 1);

  /** The step of the walkthrough, in level 0. */
  const step: Step | undefined = s.l === 0 && !s.won ? WALKS[id].steps[s.step] : undefined;

  const begin = (l: number) => { g.at = l; keep(); clearTimeout(timer.current); ref.current = deal(id, l); draw(); };
  // makes the next level while nobody is waiting for it
  useEffect(() => { const w = setTimeout(() => prepare(id, s.l + 1), 900); return () => clearTimeout(w); }, [s.l]);
  useEffect(() => () => clearTimeout(timer.current), []);
  // before the tap that opened the level is over, because iPhones start no music after it
  useLayoutEffect(() => musicFor(`${id} ${s.l}`), [s.l]);

  const store = () => { g.open[s.l] = { b: [...s.b], h: s.hinted }; keep(); };
  /** Remembers the board for Undo. Call it before a move. */
  const mark = () => { s.undo.push([...s.b]); if (s.undo.length > 300) s.undo.shift(); };
  const put = (x: number, v: number) => {
    if (id === 'bee' && v >= 0 && v !== bee.CROSS) { const was = s.b.indexOf(v); if (was >= 0) s.b[was] = bee.EMPTY; }
    s.b[x] = v; s.last = x;
  };
  /** After a move: says what changed, and ends the level when it's solved. */
  const settle = (before: number[], sound: Parameters<typeof feel>[0]) => {
    s.hint = null; s.say = ''; if (id === 'wv') s.line = -1;
    if (R.solved(s.p, s.b)) {
      s.won = true; s.focus = s.line = -1; finish(g, s.l, !s.hinted); keep(); feel('win'); musicWon(); draw();
      timer.current = window.setTimeout(() => { s.sheet = true; draw(); }, 1300); return;
    }
    const sad = unhappy(before) < unhappy(s.b);
    if (id === 'pot') { const a = pot.lineState(s.p as pot.PotLevel, before), z = pot.lineState(s.p as pot.PotLevel, s.b); if (z.some((v, i) => v > 0 && a[i] <= 0)) sound = 'line'; }
    if (id === 'wv' && s.last >= 0) {
      const p = s.p as wv.WvLevel, area = wv.patch(p, s.b, s.last), q = p.clues.find(c => area.includes(c.p));
      if (q?.more) s.say = area.length < q.v ? `This patch has ${area.length} squares, and it needs ${q.v} or more.`.replace('1 squares', '1 square') : `This patch has ${area.length} squares. That's enough for the ${q.v}+.`;
      else if (q) s.say = area.length === q.v ? `This patch has all ${q.v} of its squares.`.replace('all 1 of its squares', 'its 1 square') : area.length > q.v ? `This patch has ${area.length} squares, but it should have ${q.v}.` : `This patch has ${area.length} of its ${q.v} squares.`;
    }
    // the color stays picked, so that a flower can be taken back or moved right after planting it
    if (id === 'bee' && sound === 'plant' && s.b[s.last] === s.tool) s.say = `Tap ${bee.COLORS[s.tool]} again to remove it, or tap another square to move it.`;
    if (R.full(s.p, s.b)) s.say = ALMOST[id];
    if (id === 'pot' && pot.quarrels(s.p as pot.PotLevel, s.b).length) s.say = 'Twin squares need the same fruit.';
    feel(sad ? 'wrong' : sound); store(); draw();
  };
  const unhappy = (b: number[]) => id === 'bee' ? (s.p as bee.BeeLevel).clues.filter(q => bee.mood(s.p as bee.BeeLevel, b, q) < 0).length : id === 'pot' ? pot.lineState(s.p as pot.PotLevel, b).filter(v => v < 0).length + pot.quarrels(s.p as pot.PotLevel, b).length : wv.unhappy(s.p as wv.WvLevel, b);

  // ---- level 0: only the move that the step asks for counts
  const onward = () => { s.step++; s.say = ''; draw(); };
  const nudge = (say = '') => { s.say = say; s.nudge++; feel('wrong'); draw(); };
  /** Makes the move if it's the right one. */
  const walk = (x: number, v: number) => {
    const w = step!.put;
    if (!w || x !== w.x) return nudge(w ? 'Try the glowing square.' : '');
    // a crossing may pass through the other ribbon on its way to the right one
    if (v !== w.v && id !== 'wv') return nudge(id === 'pot' ? 'That fruit isn\'t what the lit-up basket still needs.' : `Pick ${bee.COLORS[w.v]} from the tray first.`);
    put(x, v); if (v !== w.v) { feel('flip'); return draw(); }
    if (R.solved(s.p, s.b)) { s.won = true; finish(g, 0, true); keep(); feel('win'); musicWon(); draw(); timer.current = window.setTimeout(() => { s.sheet = true; draw(); }, 1300); return; }
    feel(id === 'pot' ? 'line' : id === 'wv' ? 'flip' : 'plant'); onward();
  };

  // ---- what a tap on a square does
  const tap = (x: number) => {
    if (s.won) return;
    if (step) { if (step.look === x) { feel('look'); return onward(); } return walk(x, id === 'wv' ? (s.b[x] + 1) % 3 : s.tool); }
    const before = [...s.b];
    if (id === 'bee') {
      const p = s.p as bee.BeeLevel, q = bee.beeAt(p, x), v = s.b[x];
      if (bee.hedge(p, x)) { s.hint = null; s.say = 'A hedge. Nothing grows here, and bees fly around it.'; feel('look'); return draw(); }
      if (q) { s.focus = s.focus === x ? -1 : x; s.hint = null; s.say = s.focus < 0 ? '' : bee.says(q); feel('look'); return draw(); }
      // tapping another flower picks its color, so the next tap moves it
      if (v >= 0 && v !== bee.CROSS && v !== s.tool && s.tool !== bee.CROSS) { s.tool = v; s.hint = null; s.say = `Tap a square to move ${bee.COLORS[v]}, or tap it again to remove it.`; feel('look'); return draw(); }
      mark();
      if (v === s.tool) { put(x, bee.EMPTY); return settle(before, 'lift'); }
      put(x, s.tool); return settle(before, s.tool === bee.CROSS ? 'tick' : 'plant');
    }
    if (id === 'pot') {
      if (pot.fixed(s.p as pot.PotLevel, x)) { s.say = 'This one comes with the puzzle, so it stays.'; feel('look'); return draw(); }
      const v = s.b[x] === s.tool ? -1 : s.tool; if (v === s.b[x]) return;
      mark(); put(x, v); return settle(before, v < 0 ? 'lift' : 'plant');
    }
    if (wv.hole(s.p as wv.WvLevel, x)) { s.say = "A hole. There's nothing to choose, and patches stop here."; feel('look'); return draw(); }
    if (wv.same(s.p as wv.WvLevel, x)) { s.say = 'Both ribbons are the same color here, so this one is settled.'; feel('look'); return draw(); }
    mark(); put(x, (s.b[x] + 1) % 3); settle(before, 'flip');
  };
  const lineTap = (l: number) => {
    if (s.won) return; if (step) { if (step.arrow !== l) return nudge(); feel('look'); return onward(); }
    s.line = s.line === l ? -1 : l; s.hint = null; feel('look');
    const p = s.p as pot.PotLevel, m = s.line < 0 ? 0 : pot.basketsFor(p, s.b, l).length, name = pot.lineName(p.n, l), Name = name[0].toUpperCase() + name.slice(1);
    s.say = s.line < 0 ? '' : pot.lineState(p, s.b)[l] > 0 ? `${Name} is finished.` : m ? `${m === 1 ? '1 basket still fits' : `${m} baskets still fit`} ${name}.` : `No basket fits ${name}, so something in it is wrong.`;
    draw();
  };

  // ---- fingers: tap, swipe across squares, or drag a piece onto one
  const cellAt = (e: PointerEvent) => { const c = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.stage [data-x]') as HTMLElement | null; return c ? +c.dataset.x! : -1; };
  /** A bee or a hedge: nothing can go there. */
  const isBee = (x: number) => id === 'bee' && (!!bee.beeAt(s.p as bee.BeeLevel, x) || bee.hedge(s.p as bee.BeeLevel, x));
  const down = (e: PointerEvent) => {
    if (e.button || !e.isPrimary || s.won) return;
    const t = (e.target as Element).closest<HTMLElement>('[data-x],[data-t]'); if (!t) return;
    // a finger holds on to what it first touches. Letting go of that keeps the squares under it findable
    t.releasePointerCapture?.(e.pointerId);
    const d: Drag = { from: 'board', x: -1, v: -1, sx: e.clientX, sy: e.clientY, moved: false, kept: false };
    if (t.dataset.t) { s.tool = +t.dataset.t; d.from = 'tray'; d.v = s.tool; feel('look'); draw(); }
    else { d.x = +t.dataset.x!; d.v = s.b[d.x]; if (id === 'pot') { tap(d.x); if (step) return; d.v = s.b[d.x]; d.moved = true; if (pot.fixed(s.p as pot.PotLevel, d.x)) return; } }
    drag.current = d;
  };
  // before the page is painted, so that a quick tap never meets the listeners of the step before
  useLayoutEffect(() => {
    const change = (d: Drag, x: number, v: number) => { if (step) { if (step.put?.x === x && step.put.v === v) walk(x, v); return; } if (!d.kept && id !== 'pot') { mark(); d.kept = true; } const before = [...s.b]; put(x, v); settle(before, id === 'wv' ? 'flip' : v === bee.CROSS || v < 0 ? 'tick' : 'plant'); };
    const move = (e: PointerEvent) => {
      const d = drag.current; if (!d || s.won) return;
      const piece = d.from === 'tray' ? d.v !== bee.CROSS && d.v >= 0 : id === 'bee' && d.v >= 0 && d.v !== bee.CROSS;
      if (piece) {
        if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 10) return;
        if (!d.moved) { d.moved = true; setLift(d.v); if (d.from === 'board') s.tool = d.v; }
        if (ghost.current) ghost.current.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
        const x = cellAt(e); document.querySelectorAll('.stage .over').forEach(o => o.classList.remove('over')); if (x >= 0 && !isBee(x)) document.querySelector(`.stage [data-x="${x}"]`)?.classList.add('over');
        return;
      }
      if (d.from === 'tray') return;
      const x = cellAt(e); if (x < 0 || x === d.x) return;
      const paint = (y: number) => {
        if (id === 'bee') { const to = d.v === bee.CROSS ? bee.EMPTY : bee.CROSS; if (!isBee(y) && (s.b[y] === bee.CROSS || s.b[y] === bee.EMPTY) && s.b[y] !== to) change(d, y, to); }
        else if (id === 'pot') { const p = s.p as pot.PotLevel; if (!pot.fixed(p, y) && (d.v < 0 ? s.b[y] >= 0 : s.b[y] < 0)) change(d, y, d.v); }
        else { const to = d.along === 'row' ? wv.ROW : wv.COL; if (!wv.fixed(s.p as wv.WvLevel, y) && s.b[y] !== to) change(d, y, to); }
      };
      if (id === 'wv') {
        const n = s.p.n, row = (x / n | 0) === (d.x / n | 0), col = x % n === d.x % n;
        if (!d.along && !row && !col) return; d.along ??= row ? 'row' : 'col';
        if (d.along === 'row' ? !row : !col) return;
      } else if (id === 'bee' && isBee(d.x)) return;
      if (!d.moved) { d.moved = true; paint(d.x); } if (!s.won) paint(x); if (id === 'wv') d.x = x;
    };
    const up = (e: PointerEvent) => {
      const d = drag.current; drag.current = null; if (!d) return; setLift(-1); document.querySelectorAll('.stage .over').forEach(o => o.classList.remove('over'));
      if (e.type === 'pointercancel' || s.won) return;
      if (!d.moved) { if (d.from === 'board' && cellAt(e) === d.x) tap(d.x); return; }
      const piece = d.v >= 0 && !(id === 'bee' && d.v === bee.CROSS) && (d.from === 'tray' || id === 'bee'); if (!piece) return;
      const x = cellAt(e), before = [...s.b];
      if (step) { if (x >= 0 && d.from === 'tray') walk(x, d.v); return; }
      // a flower dragged off the board goes back to the tray
      if (x < 0) { if (d.from === 'board' && !(e.target as Element).closest?.('.board')) { mark(); put(d.x, bee.EMPTY); settle(before, 'lift'); } return; }
      if (s.b[x] === d.v || isBee(x) || id === 'pot' && pot.fixed(s.p as pot.PotLevel, x)) return;
      mark(); put(x, d.v); settle(before, 'plant');
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  });
  // the keyboard and screen readers click without a finger. Arrows are plain buttons for everyone
  const click = (e: MouseEvent) => {
    const t = (e.target as Element).closest<HTMLElement>('[data-x],[data-t],[data-l]'); if (!t) return;
    if (t.dataset.l) return lineTap(+t.dataset.l); if (e.detail) return;
    if (t.dataset.t) { s.tool = +t.dataset.t; feel('look'); draw(); } else tap(+t.dataset.x!);
  };

  // ---- the buttons
  const undo = () => { const b = s.undo.pop(); if (!b) return; s.b = b; if (id === 'wv') s.line = -1; s.hint = null; s.say = ''; s.last = -1; feel('lift'); store(); draw(); };
  const again = () => { if (s.b.join() === R.blank(s.p).join()) return; mark(); s.b = R.blank(s.p); s.hint = null; s.say = 'Cleared. Undo brings it back.'; s.focus = s.line = s.last = -1; feel('lift'); store(); draw(); };
  const hint = () => {
    if (!s.hint) { s.hint = R.hint(s.p, s.b); if (!s.hint) return; s.say = s.hint.text; s.focus = -1; s.line = s.hint.line ?? -1; s.last = -1; if (!s.hint.wrong) s.hinted = true; feel('look'); store(); return draw(); }
    const { x, v } = s.hint.move, before = [...s.b]; s.hinted = true; mark(); put(x, v); if (id === 'pot' && v >= 0) s.line = -1; settle(before, v < 0 ? 'lift' : 'plant');
  };
  const learned = () => { if (!s.help) for (const t of s.lessons) if (!save.seen.includes(t.id)) save.seen.push(t.id); s.lessons = []; s.help = false; keep(); draw(); };

  const tray = id === 'bee' ? [...range((s.p as bee.BeeLevel).k), bee.CROSS] : id === 'pot' ? [...range((s.p as pot.PotLevel).f), -1] : [];
  const toolName = (t: number) => id === 'bee' ? t === bee.CROSS ? 'Cross out squares' : bee.COLORS[t] + ' flower' : t < 0 ? 'Eraser' : pot.FRUIT[t];
  const toolArt = (t: number) => art.svg(id === 'bee' ? t === bee.CROSS ? art.cross(true) : art.flower(t) : t < 0 ? art.eraser : art.fruit(t));
  return <main class={'play ' + id}>
    <header class="bar"><button class="round" aria-label="All games" onClick={() => back()}><Art s={art.ICON.back} /></button>
      <button class="lv" aria-label={`${NAME[id]}, level ${s.l}. See all levels`} onClick={() => go(id + '-levels')}><span>{NAME[id]}</span><b>Level {s.l}</b></button>
      <button class="round" aria-label="How to play" onClick={() => { s.lessons = lessonsFor(id, s.p, s.l || 1); s.help = true; draw(); }}><Art s={art.ICON.help} /></button></header>
    <div class="fingers" onPointerDown={down} onClick={click} onContextMenu={e => e.preventDefault()}>
      <div class="stage"><Board id={id} p={s.p} b={s.b} focus={step ? step.focus : s.focus} line={step ? step.line : s.line} cells={step ? step.cells ?? (step.put && [step.put.x]) : s.hint?.cells} clues={step ? step.look !== undefined ? [step.look] : step.clues : s.hint?.clues} gone={step?.gone} arrow={step?.arrow} last={s.last} won={s.won} /></div>
      <p key={step ? `${s.step}-${s.nudge}` : 'say'} class={'say' + (s.hint || step ? ' tip' : '') + (step ? s.say ? ' walk no' : ' walk' : '')} role="status">{step ? s.say || step.say : s.won ? CHEERS[s.l % CHEERS.length] : s.say || GOAL[id]}</p>
      {id === 'pot' && <Baskets p={s.p as pot.PotLevel} b={s.b} line={step ? step.line : s.line} />}
      {tray.length > 0 && <div class="tray">{tray.map(t => <button key={t} data-t={t} class={(id === 'bee' && t !== bee.CROSS && s.b.includes(t) ? 'used' : '') + (id === 'bee' && step?.put?.v === t && s.tool !== t ? ' look' : '')} aria-pressed={s.tool === t} aria-label={toolName(t)}><Art s={toolArt(t)} /></button>)}</div>}
    </div>
    {s.l === 0 ? <div class="tools guide"><button disabled={s.won} onClick={() => { finish(g, 0, true); begin(unlocked(g)); }}>Skip</button><span class="dots" aria-label={`Step ${s.step + 1} of ${WALKS[id].steps.length}`}>{WALKS[id].steps.map((_, i) => <i key={i} class={s.won || i < s.step ? 'past' : i === s.step ? 'on' : ''} />)}</span>
      {step && !step.put && step.look === undefined && step.arrow === undefined ? <button class="on" onClick={() => { feel('look'); onward(); }}>Continue</button> : <span />}</div>
    : <div class="tools"><button onClick={undo} disabled={s.won || !s.undo.length}><Art s={art.ICON.undo} />Undo</button><button onClick={again} disabled={s.won}><Art s={art.ICON.again} />Restart</button><button class={s.hint ? 'on' : ''} onClick={hint} disabled={s.won}><Art s={art.ICON.hint} />{s.hint?.button ?? 'Hint'}</button></div>}
    <div class="ghost" ref={ghost} hidden={lift < 0} aria-hidden="true">{lift >= 0 && <Art s={toolArt(lift)} />}</div>
    {s.won && <Confetti />}
    {s.sheet && <Win id={id} l={s.l} clean={!s.hinted} next={() => begin(s.l ? s.l + 1 : g.at)} at={g.at} />}
    {s.lessons.length > 0 && <Lessons all={s.lessons} close={learned} cta={s.help ? 'Back to the puzzle' : s.l ? "Let's play" : 'Solve one together'} walk={s.help && s.l ? () => { learned(); begin(0); } : undefined} />}
  </main>;
}

function Win({ id, l, clean, next, at }: { id: GameId; l: number; clean: boolean; next: () => void; at: number }) {
  const pic = id === 'bee' ? art.flower(l % (l < 48 ? 5 : 6)) : id === 'pot' ? art.fruit(l % (l < 50 ? 5 : 6)) : art.crossing(l % 4, (l + 1) % 4, 1, undefined, 0);
  if (!l) return <Sheet label="You solved it" class="win"><Art class="trophy" s={art.svg(pic)} /><h2>You solved it!</h2><p>{WALKS[id].done}</p>
    <button class="big" onClick={next}>{at > 1 ? `Back to level ${at}` : 'Start level 1'}</button><button class="quiet" onClick={() => back()}>All games</button></Sheet>;
  return <Sheet label={`Level ${l} solved`} class="win"><Art class="trophy" s={art.svg(pic)} /><h2>Level {l} solved</h2><p>{l === 100 ? 'You made it to 100! There are always more levels after this.' : clean ? 'And without a single hint.' : 'Try the next one without a hint.'}</p>
    <button class="big" onClick={next}>Next level</button><button class="quiet" onClick={() => back()}>All games</button></Sheet>;
}
function Confetti() {
  return <div class="paper" aria-hidden="true">{range(28).map(i => <i key={i} style={`left:${(i * 37 + 9) % 100}%;background:${art.PAPER[i % 6]};--d:${(i * 53) % 700}ms;--t:${1500 + (i * 97) % 900}ms;--x:${(i * 29) % 80 - 40}px`} />)}</div>;
}
