import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

// Draws the home screen icons again: npm run icons. Needed only after changing the flower in src/art.ts.
const server = await createServer({ logLevel: 'error', server: { port: 5199 } }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage();
await page.goto('http://localhost:5199/');
for (const [name, size, scale] of [['icon-180', 180, 1.02], ['icon-192', 192, 1.02], ['icon-512', 512, 1.02], ['icon-mask-512', 512, .8]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.evaluate(async scale => {
    const { flower, bee } = await import('/src/art.ts');
    document.body.innerHTML = `<svg viewBox="0 0 100 100" style="position:fixed;inset:0;width:100%;height:100%;background:#ffc83d"><g transform="translate(50 50) scale(${scale}) translate(-50 -50)">${flower(0, 46, 55, 1.02)}<svg x="54" y="3" width="42" height="42" viewBox="0 0 100 100" overflow="visible">${bee({ p: 0, c: -1, d: 0 }, 1)}</svg></g></svg>`;
  }, scale);
  writeFileSync(`public/${name}.png`, await page.screenshot());
}
await browser.close(); await server.close();
