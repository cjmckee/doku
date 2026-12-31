import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { LESSONS } from '../src/lessons.ts';

// Serves the built game, and then a newer version of it: the same game with another worker and a mark on the page.
let server: Server, url = '', version = 'one', broken = false;
const TYPES: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', png: 'image/png', webmanifest: 'application/manifest+json' };
test.beforeEach(async () => {
  version = 'one'; broken = false;
  server = createServer(async (q, a) => {
    const name = new URL(q.url!, 'http://x').pathname.slice(1) || 'index.html';
    try {
      if (broken) { a.writeHead(503).end(); return; }
      let body: Buffer | string = await readFile(new URL('../dist/' + name, import.meta.url));
      if (name === 'index.html') body = body.toString().replace('<head>', `<head><meta name="v" content="${version}">`);
      if (name === 'sw.js') body = body.toString().replace(/VERSION = '\w+'/, `VERSION = '${version}'`);
      a.writeHead(200, { 'content-type': TYPES[name.split('.').pop()!] ?? 'text/plain' }).end(body);
    } catch { a.writeHead(404).end(); }
  });
  await new Promise<void>(done => server.listen(0, 'localhost', done)); url = `http://localhost:${(server.address() as AddressInfo).port}/`;
});
test.afterEach(() => { server.closeAllConnections(); server.close(); });

const mark = (page: Page) => page.locator('meta[name=v]').getAttribute('content');
const SAVE = JSON.stringify({ v: 1, made: 2, seen: LESSONS.map(t => t.id), games: { wv: { at: 3, done: [2, 1], intro: true } } });
/** Opens the game with its worker ready. The first time, the page has no controller, like a tab that was never reloaded. */
async function visit(page: Page, first = false) {
  await page.addInitScript(s => { if (!localStorage.getItem('doku-save')) localStorage.setItem('doku-save', s); }, SAVE);
  await page.goto(url); await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  if (!first) await page.reload();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(!first); await expect(page.locator('.news')).toBeHidden();
}
/** Leaving the tab and coming back to it. */
const comeBack = (page: Page) => page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
const settings = async (page: Page) => { await page.getByRole('button', { name: 'Settings' }).click(); return page.getByRole('dialog', { name: 'Settings' }); };

for (const first of [false, true]) test(`the banner updates in the middle of a puzzle, and keeps the board${first ? ', in a tab from the first visit' : ''}`, async ({ page }) => {
  await visit(page, first); await page.locator('a.wv').click();
  const c = page.locator('.stage [data-x]').first(); await c.click();
  const board = () => page.evaluate(() => JSON.parse(localStorage.getItem('doku-save')!).games.wv), was = await board(), box = await page.locator('.stage .board').boundingBox();
  version = 'two'; await comeBack(page); const news = page.locator('.news'); await expect(news).toContainText('A new version is ready');
  expect(await page.locator('.stage .board').boundingBox()).toEqual(box); expect(await mark(page)).toBe('one');
  // it covers the top bar only
  const b = (await news.boundingBox())!; expect(b.y + b.height).toBeLessThanOrEqual(box!.y + 2);
  await news.getByRole('button', { name: 'Update' }).click(); await expect(page.locator('meta[name=v][content=two]')).toBeAttached();
  await expect(page.locator('.lv')).toContainText('Level 3'); await expect(news).toBeHidden(); expect(await board()).toEqual(was);
});
test('Later puts the banner away, and it comes back after a few hours', async ({ page }) => {
  await visit(page); version = 'two'; await comeBack(page); const news = page.locator('.news'); await expect(news).toBeVisible();
  await news.getByRole('button', { name: 'Later' }).click(); await expect(news).toBeHidden(); await comeBack(page); await expect(news).toBeHidden();
  await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 5 * 3600_000; }); await comeBack(page); await expect(news).toBeVisible();
});
test('a tab is told when another tab has updated', async ({ page, context }) => {
  await visit(page); const other = await context.newPage(); await other.goto(url); version = 'two'; await comeBack(other);
  await other.locator('.news').getByRole('button', { name: 'Update' }).click(); await expect(other.locator('meta[name=v][content=two]')).toBeAttached();
  await page.locator('.news').getByRole('button', { name: 'Update' }).click(); await expect(page.locator('meta[name=v][content=two]')).toBeAttached();
});
test('Settings: checks for updates, and updates', async ({ page }) => {
  await visit(page); const box = await settings(page), go = box.getByRole('button', { name: 'Check for updates' });
  await go.click(); await expect(box).toContainText('You have the newest version.');
  broken = true; await go.click(); await expect(box).toContainText("Couldn't check for updates"); broken = false;
  version = 'two'; await go.click(); await expect(page.locator('meta[name=v][content=two]')).toBeAttached();
  await expect(page.locator('a.wv')).toContainText('2 solved');
});
test.describe('without a worker', () => {
  test.use({ serviceWorkers: 'block' });
  test('Settings still says whether this is the newest version', async ({ page }) => {
    await page.goto(url); const box = await settings(page), go = box.getByRole('button', { name: 'Check for updates' });
    await go.click(); await expect(box).toContainText('You have the newest version.');
    await page.route(url, async r => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replace(/index-[\w-]+\.js/, 'index-newer.js') }); }, { times: 1 });
    await comeBack(page); await expect(page.locator('.news')).toBeVisible();
  });
});
