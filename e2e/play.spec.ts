import { expect, test, type Page } from '@playwright/test';
import * as bee from '../src/games/bee.ts';
import * as pot from '../src/games/pot.ts';
import * as wv from '../src/games/wv.ts';
import { LESSONS } from '../src/lessons.ts';
import { WALKS } from '../src/walkthrough.ts';

const ALL = LESSONS.map(t => t.id), KEY = 'doku-save';
/** What pulses never holds still, and Playwright would wait for that. */
const NOW = { force: true };
const cell = (page: Page, x: number) => page.locator(`.stage [data-x="${x}"]`);
const tool = (page: Page, t: number) => page.locator(`.tray [data-t="${t}"]`);
const saved = (page: Page) => page.evaluate(k => JSON.parse(localStorage.getItem(k)!), KEY);
/** Opens a game at a level, with every lesson seen unless told otherwise. */
async function open(page: Page, id: string, level = 1, seen = ALL) {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [KEY, JSON.stringify({ v: 1, seen, games: { [id]: { at: level, done: Array(level - 1).fill(1), intro: true } } })] as const);
  await page.goto('./#' + id); await expect(page.locator('.stage .board')).toBeVisible(); return errors;
}
async function drag(page: Page, cells: import('@playwright/test').Locator[]) {
  const spots = await Promise.all(cells.map(async c => { const b = (await c.boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; }));
  await page.mouse.move(...spots[0]); await page.mouse.down(); for (const s of spots.slice(1)) await page.mouse.move(...s, { steps: 6 }); await page.mouse.up();
}

test('Beeline: solve by tapping, then the next level opens and progress is kept', async ({ page }) => {
  const errors = await open(page, 'bee'), p = bee.gen(1);
  for (const c of p.sol.keys()) { await tool(page, c).click(); await cell(page, p.sol[c]).click(); }
  await expect(page.getByRole('dialog', { name: 'Level 1 solved' })).toContainText('without a single hint');
  expect((await saved(page)).games.bee).toMatchObject({ at: 2, done: [2], open: {} });
  await page.getByRole('button', { name: 'Next level' }).click(); await expect(page.locator('.lv')).toContainText('Level 2');
  await page.reload(); await expect(page.locator('.lv')).toContainText('Level 2');
  await page.goto('./#'); await expect(page.locator('a.bee')).toContainText('1 solved, 1 without hints'); expect(errors).toEqual([]);
});
test('Beeline: drag a flower from the tray, move it, take it off, and swipe to cross out', async ({ page }) => {
  await open(page, 'bee', 3); const p = bee.gen(3), free = bee.blank(p).map((_, x) => x).filter(x => !bee.beeAt(p, x)), [a, b] = free;
  await drag(page, [tool(page, 0), cell(page, a)]); await expect(cell(page, a)).toHaveAttribute('aria-label', 'pink flower');
  await drag(page, [cell(page, a), cell(page, b)]); await expect(cell(page, b)).toHaveAttribute('aria-label', 'pink flower'); await expect(cell(page, a)).toHaveAttribute('aria-label', 'empty');
  await page.getByRole('button', { name: 'Undo' }).click(); await expect(cell(page, a)).toHaveAttribute('aria-label', 'pink flower');
  await drag(page, [cell(page, a), page.locator('.tools')]); await expect(cell(page, a)).toHaveAttribute('aria-label', 'empty');
  const x = free.find(y => y % p.n < p.n - 1 && free.includes(y + 1))!;
  await drag(page, [cell(page, x), cell(page, x + 1)]); for (const y of [x, x + 1]) await expect(cell(page, y)).toHaveAttribute('aria-label', 'crossed out');
  await page.getByRole('button', { name: 'Undo' }).click(); for (const y of [x, x + 1]) await expect(cell(page, y)).toHaveAttribute('aria-label', 'empty');
});
test('Beeline: the color stays picked, so the next tap removes or moves the flower', async ({ page }) => {
  await open(page, 'bee'); const p = bee.gen(1), [a, b] = bee.blank(p).map((_, x) => x).filter(x => !bee.beeAt(p, x) && !p.sol.includes(x)), is = (x: number, l: string) => expect(cell(page, x)).toHaveAttribute('aria-label', l);
  await tool(page, 1).click(); await cell(page, a).click(); await is(a, 'yellow flower'); await expect(tool(page, 1)).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('.say')).toContainText('Tap yellow again');
  await cell(page, a).click(); await is(a, 'empty'); await cell(page, a).click(); await cell(page, b).click(); await is(b, 'yellow flower'); await is(a, 'empty');
});
test('Beeline: tapping a bee says what it knows', async ({ page }) => {
  await open(page, 'bee'); const q = bee.gen(1).clues[0];
  await cell(page, q.p).click(); await expect(page.locator('.say')).toHaveText(bee.says(q)); await expect(page.locator('.stage .reach').first()).toBeVisible();
});
test('Potluck: solve by tapping, and arrows light up baskets', async ({ page }) => {
  const errors = await open(page, 'pot'), p = pot.gen(1);
  await page.locator('[data-l="0"]').click(); await expect(page.locator('.say')).toContainText('row 1'); await expect(page.locator('.basket.fit').first()).toBeVisible(); await page.locator('[data-l="0"]').click();
  for (const x of p.sol.keys()) if (p.given[x] < 0) { await tool(page, p.sol[x]).click(); await cell(page, x).click(); }
  await expect(page.getByRole('dialog', { name: 'Level 1 solved' })).toBeVisible(); expect(errors).toEqual([]);
});
test('Overlap: solve by swiping and tapping', async ({ page }) => {
  const errors = await open(page, 'wv'), p = wv.gen(1), at = async (x: number) => cell(page, x).getAttribute('aria-label');
  await drag(page, [cell(page, 0), cell(page, 1), cell(page, 2)]); for (const x of [0, 1, 2]) expect(await at(x)).toMatch(/row on top|both ribbons/);
  await page.getByRole('button', { name: 'Restart' }).click();
  for (const x of p.sol.keys()) if (!wv.same(p, x)) for (let i = 0; i < p.sol[x]; i++) await cell(page, x).click();
  await expect(page.getByRole('dialog', { name: 'Level 1 solved' })).toBeVisible(); expect(errors).toEqual([]);
});
for (const id of ['bee', 'pot', 'wv']) for (const l of [16, 97]) test(`${id}: hints finish level ${l}, and it counts as solved with hints`, async ({ page }) => {
  const errors = await open(page, id, l);
  for (let i = 0; i < 160 && !await page.locator('.won').count(); i++) await page.locator('.tools button').nth(2).click();
  await expect(page.getByRole('dialog', { name: `Level ${l} solved` })).not.toContainText('without a single hint'); expect((await saved(page)).games[id].done[l - 1]).toBe(1); expect(errors).toEqual([]);
});
test('lessons show once, when a level first needs them', async ({ page }) => {
  await open(page, 'bee', 1, []); const box = page.getByRole('dialog');
  await expect(box).toContainText('Bees count steps'); await page.getByRole('button', { name: 'Next' }).click(); await expect(box).toContainText('Only the closest counts');
  await page.getByRole('button', { name: "Let's play" }).click(); await expect(box).toHaveCount(0);
  await page.reload(); await expect(page.locator('.stage .board')).toBeVisible(); await expect(box).toHaveCount(0);
  await page.getByRole('button', { name: 'How to play' }).click(); await expect(box).toContainText('Bees count steps');
});
for (const id of ['bee', 'pot', 'wv'] as const) test(`${id}: a new player is walked through level 0, then starts level 1`, async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); await page.goto('./'); await page.locator('a.' + id).click(); const { p, steps } = WALKS[id], box = page.getByRole('dialog');
  await expect(box).toBeVisible(); for (let i = 0; i < 5 && await box.count(); i++) await page.locator('.sheet .big').click(); await expect(page.locator('.lv')).toContainText('Level 0');
  for (const s of steps) {
    await expect(page.locator('.say')).toHaveText(s.say); expect(await page.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.querySelector('.tools')!.getBoundingClientRect().bottom <= innerHeight, document.querySelector('.board')!.getBoundingClientRect().width > 180])).toEqual([0, true, true]);
    if (s.look !== undefined) await cell(page, s.look).click(NOW); else if (s.arrow !== undefined) await page.locator(`[data-l="${s.arrow}"]`).click(NOW); else if (!s.put) await page.getByRole('button', { name: 'Continue' }).click();
    else {
      const { x, v } = s.put, before = await cell(page, x).getAttribute('aria-label'), other = Array.from(p.sol.keys()).find(y => y !== x && !(id === 'bee' && bee.beeAt(p as bee.BeeLevel, y)))!;
      await cell(page, other).click(); await expect(page.locator('.say')).toHaveText('Try the glowing square.'); expect(await cell(page, x).getAttribute('aria-label')).toBe(before);
      if (id !== 'wv') await tool(page, v).click(NOW); for (let i = 0; i < (id === 'wv' ? v : 1); i++) await cell(page, x).click(NOW);
    }
  }
  await expect(box).toContainText('You solved it!'); await page.getByRole('button', { name: 'Start level 1' }).click(); await expect(page.locator('.lv')).toContainText('Level 1'); await expect(box).toHaveCount(0);
  await page.locator('.lv').click(); await page.locator('.zero').click(); await expect(page.locator('.lv')).toContainText('Level 0'); await page.getByRole('button', { name: 'Skip' }).click(); await expect(page.locator('.lv')).toContainText('Level 1'); expect(errors).toEqual([]);
});
test('a half-finished board is still there later, and back goes home', async ({ page }) => {
  await open(page, 'wv'); await page.goto('./?home'); await page.locator('a.wv').click();
  const p = wv.gen(1), x = p.sol.findIndex((_, i) => !wv.same(p, i)); await cell(page, x).click(); await page.goBack(); await expect(page.locator('.home')).toBeVisible();
  await page.reload(); await page.locator('a.wv').click(); await expect(cell(page, x)).toHaveAttribute('aria-label', /row on top/);
  await page.locator('.lv').click(); await expect(page.locator('.levels')).toBeVisible(); await page.getByRole('button', { name: 'Level 1', exact: false }).first().click(); await expect(page.locator('.play')).toBeVisible();
  await page.getByRole('button', { name: 'All games' }).click(); await expect(page.locator('.home')).toBeVisible();
});
test('every lesson and board fits the screen', async ({ page }) => {
  for (const id of ['bee', 'pot', 'wv']) {
    await open(page, id, 16, []); await page.goto(`./?${id}#${id}`);
    await page.evaluate(([k, id]) => { const s = JSON.parse(localStorage.getItem(k)!); s.games[id] = { at: 16, done: Array(15).fill(1), open: {} }; s.seen = []; localStorage.setItem(k, JSON.stringify(s)); }, [KEY, id]); await page.reload();
    for (let i = 0; i < 6 && await page.getByRole('dialog').count(); i++) { expect(await page.locator('.sheet').evaluate(e => e.scrollHeight - e.clientHeight), id).toBeLessThanOrEqual(1); await page.locator('.sheet .big').click(); }
    expect(await page.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth])).toEqual([0, 0]);
    expect((await page.locator('.stage .board').boundingBox())!.width).toBeGreaterThan(225); expect((await page.locator('.tools').boundingBox())!.y).toBeLessThan(page.viewportSize()!.height - 40);
  }
});
test('late boards fit the screen, and each new thing has a lesson of its own', async ({ page }) => {
  await open(page, 'bee'); const box = page.getByRole('dialog');
  const at = async (id: string, l: number, seen: string[]) => { await page.evaluate(([k, id, l, seen]) => localStorage.setItem(k as string, JSON.stringify({ v: 1, made: 2, seen, games: { [id as string]: { at: l, done: Array((l as number) - 1).fill(1), intro: true } } })), [KEY, id, l, seen] as const); await page.goto(`./?${id}${l}#${id}`); await expect(page.locator('.stage .board')).toBeVisible(); };
  for (const [id, l, lesson] of [['bee', 18, 'bee-hedge'], ['bee', 36, 'bee-torn'], ['bee', 58, 'bee-moth'], ['pot', 18, 'pot-spare'], ['pot', 38, 'pot-gap'], ['pot', 58, 'pot-twins'], ['pot', 70, 'pot-any'], ['wv', 18, 'wv-ends'], ['wv', 36, 'wv-holes'], ['wv', 54, 'wv-pairs'], ['wv', 66, 'wv-more']] as const) {
    // everything before it has been seen, so only the new lesson comes up
    await at(id, l, ALL.filter(t => t !== lesson)); await expect(box).toContainText(LESSONS.find(t => t.id === lesson)!.title); await expect(page.locator('.sheet .dots')).toHaveCount(0);
    expect(await page.locator('.sheet').evaluate(e => e.scrollHeight - e.clientHeight), lesson).toBeLessThanOrEqual(1);
  }
  for (const [id, l] of [['bee', 100], ['pot', 18], ['pot', 33], ['pot', 85], ['pot', 100], ['wv', 100]] as const) {
    await at(id, l, ALL); expect(await page.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth]), id + l).toEqual([0, 0]);
    expect((await page.locator('.stage .board').boundingBox())!.width, id + l).toBeGreaterThan(220); expect(await page.locator('.tools').evaluate(e => e.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
  }
});
test('Overlap and Beeline: holes and hedges stay empty', async ({ page }) => {
  await open(page, 'wv', 36); const p = wv.gen(36), h = p.holes![0]; await cell(page, h).click(); await expect(page.locator('.say')).toContainText('A hole'); await expect(cell(page, h)).toHaveAttribute('aria-label', 'hole');
  await page.goto('./?b#bee'); await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ v: 1, made: 2, seen: [], games: { bee: { at: 18, done: Array(17).fill(1), intro: true } } })), KEY); await page.reload();
  for (let i = 0; i < 9 && await page.getByRole('dialog').count(); i++) await page.locator('.sheet .big').click();
  const w = bee.gen(18).walls![0]; await cell(page, w).click(); await expect(page.locator('.say')).toContainText('A hedge'); expect((await saved(page)).games.bee.open).toEqual({});
});
test('opens without a connection once it has been opened before', async ({ page, context }) => {
  await page.goto('./'); await page.evaluate(async () => { await navigator.serviceWorker.ready; }); await context.setOffline(true);
  await page.reload(); await expect(page.locator('a.pot')).toBeVisible(); await page.locator('a.pot').click(); await expect(page.getByRole('dialog')).toContainText('One basket per line');
});
