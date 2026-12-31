import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

// Draws the home screen icons and the picture for shared links again: npm run icons. Needed only after changing src/art.ts.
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
// The picture that shows when someone posts a link to the game: one tile for each puzzle, and the name.
await page.setViewportSize({ width: 1200, height: 630 });
await page.evaluate(async () => {
  const { flower, bee, fruit, crossing } = await import('/src/art.ts');
  const tile = (x, y, turn, color, art) => `<g transform="translate(${x} ${y}) rotate(${turn})"><rect x="-128" y="-120" width="256" height="256" rx="56" fill="#1c2333" opacity=".12"/><rect x="-128" y="-128" width="256" height="256" rx="56" fill="${color}"/>${art}</g>`;
  const piece = (x, y, size, art) => `<svg x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" viewBox="0 0 100 100" overflow="visible">${art}</svg>`;
  document.body.innerHTML = `<svg viewBox="0 0 1200 630" style="position:fixed;inset:0;width:100%;height:100%;background:#fff1c9">
    ${tile(318, 214, -6, '#c4ead0', piece(-10, 14, 206, flower(0)) + piece(66, -62, 92, bee({ p: 0, c: -1, d: 0 }, 1)))}
    ${tile(882, 214, 6, '#d3d9ff', `<clipPath id="r"><rect x="-128" y="-128" width="256" height="256" rx="56"/></clipPath><g clip-path="url(#r)">${[[3, 0, 1], [3, 1, 2], [2, 0, 2], [2, 1, 1]].map(([r, c, top], i) => piece(i % 2 * 128 - 64, (i >> 1) * 128 - 64, 129, crossing(r, c, top))).join('')}</g>`)}
    ${tile(600, 198, 0, '#ffd2c4', piece(-48, -40, 112, fruit(3)) + piece(50, -42, 108, fruit(4)) + piece(0, 42, 134, fruit(0)))}
    <text x="600" y="560" text-anchor="middle" font-family="Fredoka" font-weight="600" font-size="210" fill="#1c2333">Doku</text></svg>`;
  await document.fonts.load('600 210px Fredoka'); await document.fonts.ready;
});
writeFileSync('public/social.png', await page.screenshot());
await browser.close(); await server.close();
