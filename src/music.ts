import { wake } from './feel.ts';
import { distrust, reachable, source } from './offline/songs.ts';
import { MENU, SONGS } from './songs.ts';

// Background music: the main menu has its own song, and each level has one, which repeats until the level changes. They fade into each other.
// Two audio elements take turns. Fades use GainNodes, because iPhones ignore an element's own volume. After music-shop.

/** How loud the music is under the other sounds, 0 to 1, and the share of that left while the winning tune plays. */
const LEVEL = .25, HUSHED = .3;
/** Seconds: one song fading into the next, and the music stopping or coming back. */
const FADE = 1.2, QUICK = .35;
/** One silent sample. iPhones only let an element play later if it first played during a tap. */
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';

/** Every song once, in a random order that does not begin with the one that just played. */
export function shuffled(count: number, last = -1, random = Math.random): number[] {
  const a = Array.from({ length: count }, (_, i) => i), swap = (i: number, j: number) => { [a[i], a[j]] = [a[j], a[i]]; };
  for (let i = count - 1; i > 0; i--) swap(i, Math.floor(random() * (i + 1)));
  if (count > 1 && a[0] === last) swap(0, 1 + Math.floor(random() * (count - 1)));
  return a;
}

/** The songs of the levels, and after them the one of the menu. A song is a place in this list, and -1 is none. */
const ALL = [...SONGS, MENU], HOME = SONGS.length;

/** An audio element with its fade. song: -1 while it holds none. kept: it comes from the phone. free: the browser has let it play. leaving: the timer that stops it after fading out. */
interface Deck { el: HTMLAudioElement; gain: GainNode; song: number; kept: boolean; free: boolean; leaving: number; fadeIn: number; from: number; to: number; at: number; length: number }

let audio: AudioContext, out: GainNode, decks: Deck[] = [], on = true, broken = false;
/** cur: the deck being heard. now: the song that should be playing. due: it has not started yet. */
let cur = 0, now = -1, due = false;
/** The level that was opened last, its song, and the songs after it. */
let level = '', mine = -1, queue: number[] = [];
/** Songs that would not load lately. */
const failed = new Set<number>();
const active = () => on && !document.hidden;

/** Goes from however loud it is right now. Worked out here because browsers disagree about reading a gain during a fade. */
function fade(d: Deck, to: number, seconds: number) {
  const t = audio.currentTime, g = d.gain.gain; d.from += (d.to - d.from) * Math.min(1, (t - d.at) / d.length); d.to = to; d.at = t; d.length = Math.max(.01, seconds);
  g.cancelScheduledValues(0); g.setValueAtTime(d.from, t); g.linearRampToValueAtTime(to, t + d.length);
}
function halt(d: Deck) { clearTimeout(d.leaving); d.leaving = 0; d.el.pause(); d.from = d.to = 0; fade(d, 0, 0); }
function leave(d: Deck, seconds: number) { if (d.el.paused) return halt(d); fade(d, 0, seconds); clearTimeout(d.leaving); d.leaving = window.setTimeout(() => halt(d), seconds * 1000); }
/** A deck that still holds the song goes on where it was. */
function load(d: Deck, song: number) {
  if (d.song === song) return; halt(d); d.song = song; d.el.loop = true; const { url, kept } = source(ALL[song].file); d.kept = kept;
  // some browsers only tell the worker which piece they want with this on
  if (kept && !d.el.crossOrigin) d.el.crossOrigin = 'anonymous';
  d.el.src = url;
}
/** Fades in once it is really playing. A browser that refuses gets asked again at the next tap, and a bad file has its own event. */
function play(d: Deck) { clearTimeout(d.leaving); d.leaving = 0; d.el.play().then(() => { d.free = true; }, () => {}); if (!d.el.paused && d.el.readyState > 2) fade(d, 1, d.fadeIn); }

/** The song of the next level, or -1 when none of them will load. */
function upcoming(): number {
  const no = (i: number) => failed.has(i) || !reachable(SONGS[i].file); if (SONGS.every((_, i) => no(i))) return -1;
  for (;;) { if (!queue.length) queue = shuffled(SONGS.length, mine); if (!no(queue[0])) return queue[0]; queue.shift(); }
}
function choose() { mine = upcoming(); queue.shift(); }

/** Changes to this song, now or as soon as music may play. */
function turnTo(song: number) { if (song === now) return; now = song; due = song >= 0; if (due) ensure(); else decks.forEach(d => leave(d, QUICK)); }

/** Gets the right song playing, if there should be one. Does nothing when all is well. */
function ensure() {
  if (!decks.length || !active() || now < 0) return;
  wake();
  if (due) { due = false; if (decks[cur].song !== now) { leave(decks[cur], FADE); cur = 1 - cur; const d = decks[cur]; load(d, now); d.fadeIn = FADE; return play(d); } }
  const d = decks[cur]; if (d.el.paused || d.leaving) { d.fadeIn = QUICK; play(d); }
}

function newDeck(): Deck {
  const el = new Audio(), gain = audio.createGain(), d: Deck = { el, gain, song: -1, kept: false, free: false, leaving: 0, fadeIn: 0, from: 0, to: 0, at: 0, length: 1 };
  el.preload = 'auto'; gain.gain.value = 0; audio.createMediaElementSource(el).connect(gain).connect(out);
  el.addEventListener('playing', () => { if (d !== decks[cur] || d.song < 0 || d.leaving) return; if (!active()) return el.pause(); if (d.to !== 1) fade(d, 1, d.fadeIn); });
  el.addEventListener('error', () => {
    if (d.song < 0) return;
    // the copy on the phone is gone or won't play, so try the internet
    if (d.kept) { const { song } = d; distrust(ALL[song].file); d.song = -1; load(d, song); if (d === decks[cur] && !due && active() && now === song) { d.fadeIn = QUICK; play(d); } return; }
    failed.add(d.song); d.song = -1; halt(d); if (d !== decks[cur] || due) return; if (now === HOME) turnTo(-1); else { choose(); turnTo(mine); }
  });
  return d;
}

/** Call during a tap or key press: browsers allow no music before one. */
export function wakeMusic() {
  if (broken || !active()) return;
  if (!decks.length) try {
    audio = wake(); out = audio.createGain(); out.gain.value = LEVEL; out.connect(audio.destination); decks = [newDeck(), newDeck()];
    document.addEventListener('visibilitychange', () => { if (document.hidden) decks.forEach(halt); else ensure(); });
    // iPhones: keep to the silent switch, and leave the player's own music or podcast playing
    const session = (navigator as { audioSession?: { type: string } }).audioSession; if (session) session.type = 'ambient';
  } catch { broken = true; decks = []; return; }
  ensure();
  // the first tap is often the one that opens a game, and its song is only chosen once that has happened
  for (const d of decks) if (!d.free && !d.leaving && d.song < 0) { d.el.loop = false; d.el.src = SILENCE; d.el.play().then(() => { d.free = true; }, () => {}); }
}

/** Tries to start without a tap. Browsers allow that for games on the home screen, and otherwise the first tap starts the music. */
export function openMusic() { if (on) try { wake().resume().then(wakeMusic, () => {}); } catch { /* no sound here */ } }

/** The main menu opened. */
export function menuMusic() { failed.delete(HOME); turnTo(HOME); }
/** The list of levels keeps whatever is on. Only someone who starts there needs a song. */
export function listMusic() { if (now < 0) menuMusic(); }
/** A level opened. Coming back to the same one brings its song back, and any other one gets a new song. */
export function musicFor(l: string) { if (l !== level) { level = l; failed.clear(); choose(); } turnTo(mine); }
/** The level is won: makes room for the winning tune, and gets the next song ready. */
export function musicWon() {
  if (!decks.length || !active()) return;
  const t = audio.currentTime, g = out.gain; g.cancelScheduledValues(t); g.setTargetAtTime(LEVEL * HUSHED, t, .06); g.setTargetAtTime(LEVEL, t + 1, .4);
  const d = decks[1 - cur], next = upcoming(); if (!d.leaving && next >= 0 && d.song !== next) load(d, next);
}
/** Turns the music on or off. Turning it on needs a tap. */
export function setMusic(v: boolean) { on = v; if (!v) return decks.forEach(d => leave(d, QUICK)); failed.clear(); listMusic(); wakeMusic(); }
