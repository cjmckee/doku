import { save } from './save.ts';

// Small sounds and taps, so that every move is felt. The sounds are made here and need no files.
type Note = [hz: number, at: number, long: number, loud?: number, shape?: OscillatorType];
const SOUNDS = {
  plant: [[392, 0, .09], [587, .06, .14]], lift: [[440, 0, .07], [330, .05, .09]], tick: [[760, 0, .035, .5]], flip: [[330, 0, .05], [494, .035, .09]],
  look: [[523, 0, .06, .5]], line: [[587, 0, .1], [784, .08, .18]], wrong: [[196, 0, .12, .8], [165, .09, .16, .8]],
  win: [[523, 0, .16], [659, .1, .16], [784, .2, .18], [1047, .32, .45]],
} satisfies Record<string, Note[]>;
const BUZZ: Partial<Record<keyof typeof SOUNDS, number | number[]>> = { plant: 12, lift: 8, tick: 5, flip: 10, line: [10, 40, 14], wrong: [20, 50, 20], win: [14, 60, 14, 60, 30] };
let ctx: AudioContext | undefined;
/** The one place that sound comes from, for the music too. Browsers keep it asleep until a tap. */
export function wake() { ctx ??= new AudioContext(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); return ctx; }

export function feel(name: keyof typeof SOUNDS) {
  if (save.buzz) try { navigator.vibrate?.(BUZZ[name] ?? 0); } catch { /* not on this phone */ }
  if (!save.sound) return;
  try {
    const ctx = wake(), now = ctx.currentTime + .005;
    for (const [hz, at, long, loud = 1, shape = 'triangle'] of SOUNDS[name] as Note[]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = shape; o.frequency.value = hz;
      g.gain.setValueAtTime(0, now + at); g.gain.linearRampToValueAtTime(.13 * loud, now + at + .008); g.gain.exponentialRampToValueAtTime(.0001, now + at + long);
      o.connect(g).connect(ctx.destination); o.start(now + at); o.stop(now + at + long + .02);
    }
  } catch { /* no sound here */ }
}
