import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { LESSONS } from '../src/lessons.ts';
import { MENU, SONGS } from '../src/songs.ts';

// The built game with its real songs, from a server that sends them in pieces as GitHub Pages does, and that can go away.
const TYPES: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', mp3: 'audio/mpeg', woff2: 'font/woff2', png: 'image/png', webmanifest: 'application/manifest+json' };
const ALL = [MENU, ...SONGS].map(s => s.file);
let server: Server, url = '', version = 'one', down = false, missing: string[] = [], asked: string[] = [];
test.beforeEach(async () => {
  version = 'one'; down = false; missing = []; asked = [];
  server = createServer(async (q, a) => {
    if (down) return void q.socket.destroy();
    const name = new URL(q.url!, 'http://x').pathname.slice(1) || 'index.html'; if (name.startsWith('music/')) asked.push(name.slice(6));
    try {
      if (missing.includes(name.slice(6))) throw new Error();
      let body = await readFile(new URL('../dist/' + name, import.meta.url)); const size = body.length;
      if (name === 'index.html') body = Buffer.from(body.toString().replace('<head>', `<head><meta name="v" content="${version}">`));
      if (name === 'sw.js') body = Buffer.from(body.toString().replace(/VERSION = '\w+'/, `VERSION = '${version}'`));
      const part = /bytes=(\d+)-(\d*)/.exec(q.headers.range ?? ''), from = +(part?.[1] ?? 0), to = part?.[2] ? +part[2] : size - 1;
      if (part) a.writeHead(206, { 'content-type': TYPES[name.split('.').pop()!], 'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${to}/${size}` }).end(body.subarray(from, to + 1));
      else a.writeHead(200, { 'content-type': TYPES[name.split('.').pop()!], 'accept-ranges': 'bytes' }).end(body);
    } catch { a.writeHead(404).end(); }
  });
  await new Promise<void>(done => server.listen(0, 'localhost', done)); url = `http://localhost:${(server.address() as AddressInfo).port}/`;
});
test.afterEach(() => { server.closeAllConnections(); server.close(); });
test.beforeEach(({}, info) => { test.skip(info.project.name !== 'phone', 'the same at every size'); });

const SAVE = { v: 1, made: 2, seen: LESSONS.map(t => t.id), games: { bee: { at: 1, done: [1, 1], intro: true } } };
async function visit(page: Page, save: object = {}) {
  await page.addInitScript(s => {
    if (!localStorage.getItem('doku-save')) localStorage.setItem('doku-save', s);
    window.decks = []; const Real = window.Audio; window.Audio = function () { const a = new Real(); window.decks.push(a); return a; } as unknown as typeof Audio;
  }, JSON.stringify({ ...SAVE, ...save }));
  await page.goto(url); await page.evaluate(async () => { await navigator.serviceWorker.ready; });
}
const here = (page: Page) => page.evaluate(async () => await caches.has('doku-music') ? (await (await caches.open('doku-music')).keys()).map(r => new URL(r.url).pathname.split('/').at(-1)!) : []);
const has = (page: Page, files: string[]) => expect.poll(async () => (await here(page)).sort(), { timeout: 20_000 }).toEqual([...files].sort());
const song = async (page: Page) => { let was = { file: '', kept: false }; await expect(async () => { const p = await page.evaluate(() => window.decks.filter(d => !d.paused && d.src.includes('/music/') && d.currentTime > .1).map(d => d.src)); expect(p).toHaveLength(1); was = { file: p[0].split('/').at(-1)!.split('?')[0], kept: p[0].includes('?kept=') }; }).toPass({ timeout: 8000 }); return was; };
const settings = async (page: Page) => { await page.getByRole('button', { name: 'Settings' }).tap(); return page.getByRole('dialog', { name: 'Settings' }); };
/** No connection, and nothing in the browser's own cache either. */
async function unplug(page: Page) { down = true; server.closeAllConnections(); const cdp = await page.context().newCDPSession(page); await cdp.send('Network.clearBrowserCache'); await page.context().setOffline(true); }

test('songs are fetched once, and every one plays without a connection', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await visit(page); await has(page, ALL); expect(asked.sort()).toEqual([...ALL].sort());
  await unplug(page); await page.reload(); await page.locator('h1').tap(); expect(await song(page)).toEqual({ file: MENU.file, kept: true });
  const box = await settings(page); await expect(box).toContainText('All 7 songs are on this device (19 MB).'); await box.getByRole('button', { name: 'Close' }).tap();
  await page.locator('a.bee').tap(); await page.waitForTimeout(1500); const first = await song(page); expect(first.kept).toBe(true); expect(SONGS.map(s => s.file)).toContain(first.file);
  // every song loads whole, and can jump to near its end
  expect(await page.evaluate(async () => { const all = await (await caches.open('doku-music')).keys(); return Promise.all(all.map(r => new Promise<boolean>(done => { const a = document.createElement('audio'); a.onerror = () => done(false); a.onloadedmetadata = () => { a.currentTime = a.duration - 2; }; a.onseeked = () => done(a.duration > 60 && a.currentTime > 50); a.src = r.url; }))); })).toEqual(ALL.map(() => true));
  expect(errors).toEqual([]);
});
test('the worker sends the piece that was asked for', async ({ page }) => {
  await visit(page); await has(page, ALL); await page.reload(); const bytes = await readFile(new URL('../public/music/' + MENU.file, import.meta.url)), n = bytes.length;
  const ask = (range?: string) => page.evaluate(async ([file, range]) => { const key = (await (await caches.open('doku-music')).keys()).find(r => r.url.includes(file!))!.url, r = await fetch(key, range ? { headers: { range } } : {}), b = new Uint8Array(await r.arrayBuffer()); return { status: r.status, range: r.headers.get('content-range'), length: b.length, first: b[0], last: b.at(-1) }; }, [MENU.file, range]);
  const piece = (from: number, to: number) => ({ status: 206, range: `bytes ${from}-${to}/${n}`, length: to - from + 1, first: bytes[from], last: bytes[to] });
  expect(await ask('bytes=0-1')).toEqual(piece(0, 1)); expect(await ask('bytes=1000-1999')).toEqual(piece(1000, 1999)); expect(await ask('bytes=5000-')).toEqual(piece(5000, n - 1)); expect(await ask('bytes=-500')).toEqual(piece(n - 500, n - 1)); expect(await ask(`bytes=${n - 10}-${n + 10}`)).toEqual(piece(n - 10, n - 1));
  expect(await ask()).toEqual({ status: 200, range: null, length: n, first: bytes[0], last: bytes[n - 1] }); expect(await ask(`bytes=${n}-`)).toMatchObject({ status: 416, range: `bytes */${n}` });
});
test('with only some of the songs, those play, and the rest come later', async ({ page }) => {
  const some = [MENU.file, SONGS[0].file]; missing = ALL.filter(f => !some.includes(f));
  await visit(page); await has(page, some); await unplug(page); await page.reload();
  const box = await settings(page); await expect(box).toContainText("2 of 7 songs are on this device. The rest download when there's a connection."); await box.getByRole('button', { name: 'Close' }).tap();
  for (const level of ['#bee', '#', '#bee']) { await page.evaluate(h => { location.hash = h; }, level); await page.waitForTimeout(1500); expect(await song(page)).toEqual({ file: level === '#' ? MENU.file : SONGS[0].file, kept: true }); }
  down = false; missing = []; asked = []; await page.context().setOffline(false); await page.evaluate(() => { dispatchEvent(new Event('online')); }); await has(page, ALL); expect(asked).not.toContain(MENU.file);
});
test('a song that would not come is tried again after a while', async ({ page }) => {
  await page.clock.install(); missing = [SONGS[2].file]; await visit(page); await page.clock.runFor(5000); await has(page, ALL.filter(f => f !== SONGS[2].file));
  await expect.poll(() => asked.length).toBe(ALL.length); await page.waitForTimeout(500); missing = []; await page.clock.runFor(61_000); await has(page, ALL);
});
test('a song that the phone has cleared comes from the internet', async ({ page }) => {
  await visit(page); await has(page, ALL); await page.reload(); await expect(page.locator('.home')).toBeVisible();
  await page.evaluate(() => caches.delete('doku-music')); await page.locator('h1').tap(); expect(await song(page)).toEqual({ file: MENU.file, kept: false });
});
test('updates keep the songs, and other games are left alone', async ({ page }) => {
  await visit(page); await has(page, ALL); await page.reload(); await page.evaluate(() => Promise.all(['music-alley-music', 'doku-old'].map(n => caches.open(n))));
  asked = []; version = 'two'; await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await page.locator('.news').getByRole('button', { name: 'Update' }).tap(); await expect(page.locator('meta[name=v][content=two]')).toBeAttached();
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).sort())).toEqual(['doku-music', 'doku-two', 'music-alley-music']); await has(page, ALL);
  await page.waitForTimeout(5000); expect(asked).toEqual([]);
});
test('a song from an older version of the game is thrown away', async ({ page }) => {
  await visit(page); await page.evaluate(async () => { await (await caches.open('doku-music')).put('music/old.mp3?kept=1', new Response('x')); }); await has(page, ALL);
});
test('Settings: off clears the songs, and on fetches them again', async ({ page }) => {
  await visit(page); await has(page, ALL); const box = await settings(page), keep = box.getByRole('switch', { name: 'Keep music offline' });
  await expect(keep).toHaveAttribute('aria-checked', 'true'); await keep.tap(); await expect(box).toContainText('Songs need a connection. Keeping them here takes 19 MB.'); await has(page, []);
  asked = []; await page.reload(); await page.waitForTimeout(5000); expect(asked).toEqual([]);
  await settings(page); await expect(keep).toHaveAttribute('aria-checked', 'false'); await keep.tap(); await has(page, ALL); await expect(box).toContainText('All 7 songs are on this device');
  // off and on again in the middle
  await keep.tap(); await keep.tap(); await keep.tap(); await has(page, []); await keep.tap(); await has(page, ALL);
});
test('nothing is fetched while the phone saves data or music is off, until someone asks for it', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'connection', { value: { saveData: true } }); });
  await visit(page, { music: false }); await page.waitForTimeout(5000); expect(asked).toEqual([]);
  const box = await settings(page), keep = box.getByRole('switch', { name: 'Keep music offline' }); await expect(keep).toHaveCount(0);
  await box.getByRole('switch', { name: 'Music', exact: true }).tap(); await expect(keep).toHaveAttribute('aria-checked', 'false'); await page.waitForTimeout(1000); expect(await here(page)).toEqual([]);
  await keep.tap(); await has(page, ALL);
});
