import { expect, test, type Page } from '@playwright/test';
import * as bee from '../src/games/bee.ts';
import { LESSONS } from '../src/lessons.ts';
import { CREDIT, MENU, SONGS } from '../src/songs.ts';

// Every song is swapped for a tone of two seconds, so nothing here depends on which songs there are or how long they last.
type Deck = HTMLAudioElement & { out?: GainNode };
declare global { interface Window { decks: Deck[] } }
const RATE = 8000, TONE = Buffer.alloc(44 + RATE * 2, 128);
TONE.write('RIFF', 0); TONE.writeUInt32LE(36 + RATE * 2, 4); TONE.write('WAVEfmt ', 8); TONE.writeUInt32LE(16, 16); TONE.writeUInt16LE(1, 20); TONE.writeUInt16LE(1, 22); TONE.writeUInt32LE(RATE, 24); TONE.writeUInt32LE(RATE, 28); TONE.writeUInt16LE(1, 32); TONE.writeUInt16LE(8, 34); TONE.write('data', 36); TONE.writeUInt32LE(RATE * 2, 40);
let asked: string[] = [];
test.beforeEach(({ page }) => prepare(page));
async function prepare(page: Page) {
  asked = []; await page.route('**/music/*', r => { asked.push(r.request().url().split('/').at(-1)!); return r.fulfill({ body: TONE, contentType: 'audio/wav' }); });
  await page.addInitScript(() => {
    window.decks = []; const Real = window.Audio; window.Audio = function () { const a = new Real(); window.decks.push(a); return a; } as unknown as typeof Audio;
    const connect = AudioNode.prototype.connect as (...a: unknown[]) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) { if (this instanceof MediaElementAudioSourceNode) (this.mediaElement as Deck).out = a[0] as GainNode; return connect.apply(this, a); } as typeof AudioNode.prototype.connect;
  });
  await page.addInitScript(s => { if (!localStorage.getItem('doku-save')) localStorage.setItem('doku-save', s); }, JSON.stringify({ v: 1, made: 2, seen: LESSONS.map(t => t.id), games: { bee: { at: 1, done: [], intro: true }, wv: { at: 1, done: [], intro: true } } }));
}
test.use({ serviceWorkers: 'block' });

const playing = (page: Page) => page.evaluate(() => window.decks.filter(d => !d.paused && d.src.includes('/music/')).map(d => ({ file: d.src.split('/').at(-1)!, loud: d.out!.gain.value })));
/** Waits for one song at full volume, and says which. */
async function song(page: Page): Promise<string> { let file = ''; await expect(async () => { const p = await playing(page); expect(p).toHaveLength(1); expect(p[0].loud).toBeCloseTo(1); file = p[0].file; }).toPass({ timeout: 8000 }); return file; }
const settings = async (page: Page) => { await page.getByRole('button', { name: 'Settings' }).tap(); return page.getByRole('dialog', { name: 'Settings' }); };
const hide = (page: Page, hidden: boolean) => page.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
async function win(page: Page) { const p = bee.gen(1); for (const c of p.sol.keys()) { await page.locator(`.tray [data-t="${c}"]`).tap(); await page.locator(`.stage [data-x="${p.sol[c]}"]`).tap(); } await expect(page.getByRole('dialog', { name: 'Level 1 solved' })).toBeVisible(); }

test('a level has one song that repeats, and winning brings another', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('./#bee'); expect(asked).toEqual([]);
  await page.locator('.say').tap(); const first = await song(page); expect(asked).toEqual([first]); expect(first).not.toBe(MENU.file);
  // longer than the song
  await page.waitForTimeout(2600); expect(await song(page)).toBe(first);
  await page.getByRole('button', { name: 'All games' }).tap(); await expect(page.locator('.home')).toBeVisible(); await page.waitForTimeout(100); expect(await song(page)).toBe(MENU.file); await page.locator('a.bee').tap(); await page.waitForTimeout(100); expect(await song(page)).toBe(first);
  await win(page); expect(await song(page)).toBe(first);
  await page.getByRole('button', { name: 'Next level' }).tap(); await expect(page.locator('.lv')).toContainText('Level 2'); await page.waitForTimeout(100); const second = await song(page); expect([first, MENU.file]).not.toContain(second); expect(errors).toEqual([]);
});
test('the menu has its own song, and it fades into the song of a level and back', async ({ page }) => {
  await page.goto('./'); await expect(page.locator('.home')).toBeVisible(); expect(asked).toEqual([]);
  await page.locator('h1').tap(); expect(await song(page)).toBe(MENU.file); await page.waitForTimeout(2600); expect(await song(page)).toBe(MENU.file);
  await page.locator('a.wv').tap(); await expect.poll(async () => (await playing(page)).length).toBe(2); const level = await song(page); expect(level).not.toBe(MENU.file);
  // the list of levels keeps the song, and quick steps in and out end with one song
  await page.locator('.lv').tap(); await page.waitForTimeout(300); expect(await song(page)).toBe(level); await page.locator('.grid .here').tap();
  for (let i = 0; i < 2; i++) { await page.getByRole('button', { name: 'All games' }).tap(); await expect(page.locator('.home')).toBeVisible(); await page.locator('a.wv').tap(); await expect(page.locator('.play')).toBeVisible(); }
  await page.waitForTimeout(1500); expect(await song(page)).toBe(level); await page.getByRole('button', { name: 'All games' }).tap(); await page.waitForTimeout(100); expect(await song(page)).toBe(MENU.file);
});
test('straight from the menu into a level: the first tap is enough', async ({ page }) => {
  await page.goto('./'); await page.locator('a.bee').tap(); await page.waitForTimeout(200); expect(await song(page)).not.toBe(MENU.file);
});
test('where music may start without a tap, the menu song starts by itself', async ({ playwright, baseURL }) => {
  const browser = await playwright.chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  try { const page = await browser.newPage({ serviceWorkers: 'block' }); await prepare(page); await page.goto(baseURL!); expect(await song(page)).toBe(MENU.file); } finally { await browser.close(); }
});
test('Settings: music goes off and on, is remembered, and is credited', async ({ page }) => {
  await page.goto('./'); let box = await settings(page); expect(await song(page)).toBe(MENU.file); const music = box.getByRole('switch', { name: 'Music' });
  for (const s of [MENU, ...SONGS]) await expect(box).toContainText(s.title);
  for (const [name, url] of [[CREDIT.site, CREDIT.siteUrl], [CREDIT.license, CREDIT.licenseUrl]]) await expect(box.getByRole('link', { name })).toHaveAttribute('href', url);
  expect(await box.evaluate(e => e.scrollWidth - e.clientWidth)).toBe(0);
  await music.tap(); await expect.poll(() => playing(page)).toEqual([]); await expect(box).toContainText('By Tim Kulig');
  await music.tap(); expect(await song(page)).toBe(MENU.file); await music.tap(); await expect.poll(() => playing(page)).toEqual([]);
  await page.reload(); asked = []; await page.locator('a.bee').tap(); await page.locator('.say').tap(); await page.waitForTimeout(500); expect(asked).toEqual([]);
  await page.getByRole('button', { name: 'All games' }).tap(); box = await settings(page); await expect(box.getByRole('switch', { name: 'Music' })).toHaveAttribute('aria-checked', 'false');
  await box.getByRole('switch', { name: 'Music' }).tap(); expect(await song(page)).toBe(MENU.file);
});
test('music stops while the game is out of sight', async ({ page }) => {
  await page.goto('./#bee'); await page.locator('.say').tap(); const first = await song(page);
  await hide(page, true); await expect.poll(() => playing(page)).toEqual([]); await hide(page, false); expect(await song(page)).toBe(first);
});
test('a song that will not load is passed over, and with none the game goes on', async ({ page }) => {
  const good = SONGS[0].file; await page.unroute('**/music/*'); let bad = false;
  await page.route('**/music/*', r => !bad && r.request().url().endsWith(good) ? r.fulfill({ body: TONE, contentType: 'audio/wav' }) : r.fulfill({ body: 'not a song', contentType: 'audio/mpeg' }));
  await page.goto('./#bee'); await page.locator('.say').tap(); expect(await song(page)).toBe(good);
  bad = true; await page.reload(); await page.locator('.say').tap(); await page.waitForTimeout(800); expect(await playing(page)).toEqual([]); await win(page);
});
