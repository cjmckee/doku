// The page's side of the service worker. A new version is fetched while someone plays, and takes over the next time the
// game opens, before anything is drawn. Never in the middle of a puzzle.
const ON = import.meta.env.PROD && 'serviceWorker' in navigator;

async function swap(r: ServiceWorkerRegistration): Promise<boolean> {
  if (!r.waiting || !navigator.serviceWorker.controller) return false;
  const swapped = new Promise<boolean>(done => { navigator.serviceWorker.addEventListener('controllerchange', () => done(true), { once: true }); setTimeout(() => done(false), 3000); });
  r.waiting.postMessage('now'); return swapped;
}

/** Starts the game, or the newer version of it when there is one ready. */
export async function open(start: () => void) {
  let r: ServiceWorkerRegistration | undefined;
  try { r = ON ? await navigator.serviceWorker.getRegistration() : undefined; if (r && await swap(r)) return location.reload(); } catch { /* no worker here */ }
  start(); if (!ON) return;
  try {
    const now = r ?? await navigator.serviceWorker.register('./sw.js'), look = () => { now.update().catch(() => {}); };
    if (r) look();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
  } catch { /* the game works without it */ }
}

/** Chrome's own install question, kept until someone presses our button. Other browsers have none. */
interface InstallEvent extends Event { prompt(): Promise<unknown> }
export const install: { ask?: InstallEvent; changed?: () => void } = {};
addEventListener('beforeinstallprompt', e => { e.preventDefault(); install.ask = e as InstallEvent; install.changed?.(); });
export const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
