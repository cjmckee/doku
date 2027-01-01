import { expect, test, type Page } from '@playwright/test';
import { LESSONS } from '../src/lessons.ts';

// Chrome made to look like an iPhone. Safari's own menus can't be tested here.
const UA = (rest: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest}`;
const SAFARI = UA('Version/27.0 Mobile/15E148 Safari/604.1');
const SAVE = JSON.stringify({ v: 1, made: 2, seen: LESSONS.map(t => t.id), music: false, games: { wv: { at: 3, done: [2, 1], intro: true } } });
async function visit(page: Page, { icon = false, save = '' } = {}) {
  await page.addInitScript(([icon, save]) => {
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }); Object.defineProperty(navigator, 'standalone', { get: () => icon });
    if (save && !localStorage.getItem('doku-save')) localStorage.setItem('doku-save', save);
  }, [icon, save] as const);
  await page.goto('./');
}
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('doku-save')!));
const steps = async (page: Page) => { await page.getByRole('button', { name: 'Settings' }).click(); await page.getByRole('button', { name: 'Add to home screen' }).click(); return page.getByRole('dialog', { name: 'Add to home screen' }); };

test.describe('on an iPhone', () => {
  test.use({ userAgent: SAFARI, permissions: ['clipboard-read', 'clipboard-write'] });
  test('progress goes from Safari to the icon', async ({ page, browser }, info) => {
    await visit(page, { save: SAVE }); const box = await steps(page); await expect(box.locator('li')).toHaveCount(4); await expect(box).toContainText('three lines');
    await page.screenshot({ path: info.outputPath('steps.png'), animations: 'disabled' });
    await box.getByRole('button', { name: 'Copy my progress' }).click(); await expect(box).toContainText('Copied');
    const code = await page.evaluate(() => navigator.clipboard.readText());
    await page.keyboard.press('Escape'); await expect(box).toBeHidden(); await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    // the icon has storage of its own
    const own = await browser.newContext({ ...info.project.use, userAgent: SAFARI, permissions: ['clipboard-read', 'clipboard-write'] }), icon = await own.newPage(); await visit(icon, { icon: true });
    const hello = icon.getByRole('dialog', { name: 'Bring your progress' }); await expect(hello).toContainText('Already playing in Safari?'); await icon.screenshot({ path: info.outputPath('icon.png'), animations: 'disabled' });
    await icon.evaluate(() => navigator.clipboard.writeText('milk, eggs')); await hello.getByRole('button', { name: 'Paste my progress' }).click(); await expect(hello).toContainText("isn't progress");
    await icon.evaluate(c => navigator.clipboard.writeText(c), code); await hello.getByRole('button', { name: 'Paste my progress' }).click(); await expect(hello).toBeHidden();
    await expect(icon.locator('a.wv')).toContainText('2 solved'); expect(await saved(icon)).toMatchObject({ music: false, games: { wv: { at: 3, done: [2, 1] } } });
    await icon.reload(); await expect(icon.locator('a.wv')).toContainText('2 solved'); await expect(hello).toBeHidden(); await own.close();
  });
  test('a new player has nothing to take along', async ({ page }) => { await visit(page); await expect((await steps(page)).locator('li')).toHaveCount(3); });
  test('the icon asks once, and Settings there can still bring progress, without losing any', async ({ page }) => {
    await visit(page, { icon: true }); await page.getByRole('button', { name: 'Start new' }).click(); await page.reload(); await expect(page.locator('a.wv')).toBeVisible(); await expect(page.getByRole('dialog')).toBeHidden();
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('doku-save')!); s.games.bee = { at: 2, done: [2], open: {}, intro: true }; localStorage.setItem('doku-save', JSON.stringify(s)); }); await page.reload();
    await page.evaluate(() => { navigator.clipboard.readText = () => Promise.reject(new Error('no')); });
    await page.getByRole('button', { name: 'Settings' }).click(); await page.getByRole('button', { name: 'Bring progress from Safari' }).click();
    await page.getByRole('button', { name: 'Paste my progress' }).click(); await page.getByLabel('Paste your progress here').fill('DOKU.' + btoa(SAVE)); await expect(page.getByRole('dialog', { name: 'Bring your progress' })).toBeHidden();
    await expect(page.locator('a.wv')).toContainText('2 solved'); await expect(page.locator('a.bee')).toContainText('1 solved');
  });
});
test.describe('inside another app', () => {
  test.use({ userAgent: UA('Mobile/15E148 Instagram 400.0') });
  test('the button says to open Safari first', async ({ page }) => { await visit(page, { save: SAVE }); await expect(await steps(page)).toContainText('Open Doku in Safari first'); });
});
