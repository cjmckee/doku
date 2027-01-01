import type { GameId } from './games/common.ts';

// Everything a player has done, kept in the browser's own storage. The levels themselves are made again from their number.

export interface Unfinished { b: number[]; /** A hint was used. */ h?: boolean }
export interface Progress {
  /** The level that opens next. 0 is the walkthrough. */ at: number; /** The walkthrough is finished. */ intro?: boolean;
  /** By level, from 1: 0 not solved, 1 solved, 2 solved without a hint. */ done: number[];
  /** Boards that were started, by level. */ open: Record<number, Unfinished>;
}
/** made: 2 since version 0.3, when the levels from 15 on were made again. */
export interface Save { v: 1; made: number; seen: string[]; sound: boolean; music: boolean; buzz: boolean; /** Keep the songs on the phone. Missing until someone chooses, see src/offline/songs.ts. */ offline?: boolean; games: Record<GameId, Progress> }

const KEY = 'doku-save';
const progress = (): Progress => ({ at: 0, done: [], open: {} });
export const fresh = (): Save => ({ v: 1, made: 2, seen: [], sound: true, music: true, buzz: true, games: { bee: progress(), pot: progress(), wv: progress() } });

/** Reads a save, and fills in anything missing or broken, so that an odd one never stops the game. */
export function read(text: string | null): Save {
  const s = fresh(); let o: any; try { o = JSON.parse(text ?? ''); } catch { return s; }
  if (!o || typeof o !== 'object') return s;
  if (Array.isArray(o.seen)) s.seen = o.seen.filter((x: unknown) => typeof x === 'string');
  s.sound = o.sound !== false; s.music = o.music !== false; s.buzz = o.buzz !== false; if (typeof o.offline === 'boolean') s.offline = o.offline;
  for (const id of ['bee', 'pot', 'wv'] as GameId[]) {
    const g = o.games?.[id], to = s.games[id]; if (!g) continue;
    if (Array.isArray(g.done)) to.done = Array.from(g.done as unknown[], x => x === 1 || x === 2 ? x : 0);
    if (g.open && typeof g.open === 'object') for (const [l, u] of Object.entries<any>(g.open)) if (+l >= 1 && (o.made === 2 || +l < 15) && Array.isArray(u?.b) && u.b.every(Number.isInteger)) to.open[+l] = { b: u.b, h: !!u.h };
    if (g.intro === true) to.intro = true;
    // someone who has already played isn't sent back to the walkthrough
    const began = to.intro || to.done.length > 0 || Object.keys(to.open).length > 0;
    if (Number.isInteger(g.at) && began) to.at = Math.min(Math.max(0, g.at), unlocked(to));
  }
  return s;
}
/** The highest level that can be played: the one after the last solved. */
export const unlocked = (g: Progress) => import.meta.env?.VITE_OPEN ? 9999 : g.done.length + 1;
export const count = (g: Progress) => ({ solved: g.done.filter(Boolean).length, clean: g.done.filter(x => x === 2).length });
export function finish(g: Progress, level: number, clean: boolean) {
  if (!level) { g.intro = true; g.at = unlocked(g); return; }
  while (g.done.length < level) g.done.push(0);
  g.done[level - 1] = Math.max(g.done[level - 1], clean ? 2 : 1); delete g.open[level]; g.at = level + 1;
}

/** Progress as text, to carry it from one browser to another. An iPhone's home screen icon keeps its own save, apart from Safari's. */
export const toCode = (s: Save) => 'DOKU.' + btoa(JSON.stringify(s));
/** The save in a code, or nothing when it isn't one or a part is missing. */
export function fromCode(text: string): Save | undefined {
  try { const t = atob(/DOKU\.([\w+/=]+)/.exec(text.replace(/\s/g, ''))![1]); return JSON.parse(t).games ? read(t) : undefined; } catch { return undefined; }
}
/** Both together, so that bringing progress along never loses any. Settings are the first one's. */
export function merge(a: Save, b: Save): Save {
  const s: Save = { ...a, seen: [...new Set([...a.seen, ...b.seen])], games: { ...a.games } };
  for (const id of Object.keys(a.games) as GameId[]) {
    const x = a.games[id], y = b.games[id], far = y.done.length > x.done.length || y.at > x.at ? y : x;
    s.games[id] = { at: far.at, done: Array.from({ length: Math.max(x.done.length, y.done.length) }, (_, i) => Math.max(x.done[i] ?? 0, y.done[i] ?? 0)), open: { ...y.open, ...x.open }, ...((x.intro || y.intro) && { intro: true }) };
  }
  return s;
}

export let save: Save = fresh();
/** Nothing was saved here before this visit. */
export let first = false;
export function load() { try { const t = localStorage.getItem(KEY); first = !t; save = read(t); } catch { /* private windows may refuse */ } }
export function keep() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* the game works, it just won't be remembered */ } }
/** Adds progress from another browser. */
export function bring(from: Save) { save = first ? merge(from, save) : merge(save, from); first = false; keep(); }
/** Someone starts here without bringing anything. */
export function settle() { first = false; keep(); }
export function reset() { save = { ...fresh(), sound: save.sound, music: save.music, buzz: save.buzz, offline: save.offline }; keep(); }
