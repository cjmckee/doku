// The page's side of the service worker. A new version is fetched while someone plays. It takes over the next time the
// game opens, before anything is drawn, or when someone presses Update. Never by itself in the middle of a puzzle.
const ON = import.meta.env.PROD && 'serviceWorker' in navigator;

async function swap(r: ServiceWorkerRegistration): Promise<boolean> {
  if (!r.waiting || !navigator.serviceWorker.controller) return false;
  const swapped = new Promise<boolean>(done => { navigator.serviceWorker.addEventListener('controllerchange', () => done(true), { once: true }); setTimeout(() => done(false), 3000); });
  r.waiting.postMessage('now'); return swapped;
}

/** What this page knows about a version newer than itself. */
let ours: ServiceWorkerRegistration | undefined, ready = false, quiet = 0;
const listeners = new Set<() => void>();
export const newer = {
  /** There is one, and updating is quick. */ get ready() { return ready; },
  /** It's time to say so. */ get shown() { return ready && Date.now() >= quiet; },
  /** Not now: says it again when someone comes back after a few hours. */ later() { quiet = Date.now() + 4 * 3600_000; tell(); },
  listen(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; },
};
const tell = () => listeners.forEach(f => f());
const found = () => { ready = true; tell(); };

/** Waits until a worker has fetched all its files. False when it couldn't. */
const fetched = (w: ServiceWorker) => new Promise<boolean>(done => {
  const f = () => { if (w.state != 'installing') { w.removeEventListener('statechange', f); done(w.state != 'redundant'); } };
  w.addEventListener('statechange', f); f();
});
function watch(r: ServiceWorkerRegistration) {
  ours = r; if (r.waiting && r.active) found();
  // the very first worker isn't news. A page that was open before it has no controller, so ask the registration instead
  r.addEventListener('updatefound', () => { const w = r.installing; if (w && r.active) void fetched(w).then(ok => { if (ok) found(); }); });
  // another tab has moved on to the newer version, so this one is old
  navigator.serviceWorker.addEventListener('controllerchange', found);
}

async function ask(): Promise<'new' | 'latest' | 'failed'> {
  if (ours) {
    await ours.update(); const w = ours.installing;
    if (ours.active && w && !await fetched(w)) return 'failed';
    if (ours.active && (w || ours.waiting)) found();
  } else {
    // no worker, as inside some other apps: the newest page names a script that isn't this one
    const r = await fetch('./', { cache: 'no-store' }), names = (await r.text()).match(/\bindex-[\w-]+\.js\b/g); if (!r.ok || !names) return 'failed';
    if (!names.some(n => import.meta.url.includes(n))) found();
  }
  return ready ? 'new' : 'latest';
}
/** Looks for a newer version, and fetches it if there is one. */
export async function check(): Promise<'new' | 'latest' | 'failed'> {
  if (ready) return 'new'; if (!import.meta.env.PROD) return 'latest';
  try { return await Promise.race([ask(), new Promise<'failed'>(done => setTimeout(() => done('failed'), 30_000))]); } catch { return 'failed'; }
}
/** Moves to the newer version. The save stays, and so does the address, so a puzzle opens again where it was. */
export async function update() {
  const w = ours?.waiting;
  if (w) await new Promise<void>(done => { w.addEventListener('statechange', () => { if (w.state == 'activated') done(); }); setTimeout(done, 3000); w.postMessage('now'); });
  location.reload();
}

/** Starts the game, or the newer version of it when there is one ready. */
export async function open(start: () => void) {
  let r: ServiceWorkerRegistration | undefined;
  try { r = ON ? await navigator.serviceWorker.getRegistration() : undefined; if (r && await swap(r)) return location.reload(); } catch { /* no worker here */ }
  start(); if (!import.meta.env.PROD) return;
  try { if (ON) watch(r ?? await navigator.serviceWorker.register('./sw.js')); } catch { /* the game works without it */ }
  // a tab on a phone can stay open for days, so look again whenever someone comes back to it, and now and then
  const look = () => { if (!document.hidden) { tell(); void check(); } };
  if (r) look();
  document.addEventListener('visibilitychange', look); setInterval(look, 3600_000);
}

/** Chrome's own install question, kept until someone presses our button. Other browsers have none. */
interface InstallEvent extends Event { prompt(): Promise<unknown> }
export const install: { ask?: InstallEvent; changed?: () => void } = {};
addEventListener('beforeinstallprompt', e => { e.preventDefault(); install.ask = e as InstallEvent; install.changed?.(); });
/** iPhones and iPads have no such question, in any browser, so the player adds the icon by hand. */
export const apple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
export const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
