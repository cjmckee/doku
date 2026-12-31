import { range } from './games/common.ts';
import type { Bee } from './games/bee.ts';

// Everything is drawn here, as SVG text on a 100 by 100 square.
const INK = '#1c2333', RED = '#d6202f', GREEN = '#b5f0bb', LEAF = '#1d5c38';
/** Behind a number in Overlap: white, red when it can't be right, and soft green with a ring when it is. */
const disc = (x: number, y: number, r: number, mood: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${mood < 0 ? RED : mood > 0 ? GREEN : '#fff'}"${mood > 0 ? ' stroke="#5cb878" stroke-width="4"' : ''}/>`;
export const svg = (s: string, box = '0 0 100 100') => `<svg viewBox="${box}" aria-hidden="true">${s}</svg>`;
const num = (x: number, y: number, size: number, fill: string, t: string | number) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="600" font-size="${size}" fill="${fill}">${t}</text>`;

// ---- flowers and bees
const FLOWER = [['#ff5d8f', '#c42a5e'], ['#ffb800', '#c47a00'], ['#4a7dff', '#234fc4'], ['#a45cff', '#6c2bc4'], ['#ff6b2c', '#bf3f08'], ['#12b8a6', '#07766a']], PETALS = [5, 8, 4, 6, 3, 12], WIDTH = [17, 10, 20, 14, 22, 6];
export const GROUND = ['#ffc4d6', '#ffe59a', '#bfd2ff', '#dfc7ff', '#ffcfb5', '#a5eadf'];
/** Every color also has its own number of petals. */
export const flower = (c: number, x = 50, y = 50, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${range(PETALS[c]).map(i => `<ellipse cx="0" cy="-22" rx="${WIDTH[c]}" ry="20" fill="${FLOWER[c][0]}" stroke="${FLOWER[c][1]}" stroke-width="2.5" transform="rotate(${i * 360 / PETALS[c]})"/>`).join('')}<circle r="12" fill="#fff3b0" stroke="${FLOWER[c][1]}" stroke-width="2.5"/><circle cx="-4" cy="-1" r="1.8" fill="${INK}"/><circle cx="4" cy="-1" r="1.8" fill="${INK}"/><path d="M-4 4q4 4 8 0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/></g>`;
export const bee = (q: Bee, mood: number) => {
  if (q.far) return moth(q, mood);
  const line = `stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"`;
  const eyes = mood < 0 ? `<path d="M30 45l8 4M56 45l-8 4" ${line}/>` : mood > 0 ? `<path d="M29 50q4-6 8 0M49 50q4-6 8 0" ${line}/>` : `<circle cx="33" cy="49" r="3.4" fill="${INK}"/><circle cx="53" cy="49" r="3.4" fill="${INK}"/>`;
  return `<ellipse cx="33" cy="24" rx="13" ry="18" fill="#fff" stroke="#8aa6b8" stroke-width="2" transform="rotate(-24 33 24)"/><ellipse cx="55" cy="24" rx="13" ry="18" fill="#fff" stroke="#8aa6b8" stroke-width="2" transform="rotate(24 55 24)"/><rect x="12" y="32" width="66" height="50" rx="25" fill="${q.c < 0 ? '#fff' : FLOWER[q.c][0]}"/>${q.e === undefined ? '' : `<path d="M45 32h8a25 25 0 0 1 0 50h-8z" fill="${FLOWER[q.e][0]}"/>`}<path d="M14 62h62q-2 6-5 9H19q-3-3-5-9zM25 76h40q-8 6-15 6H40q-7 0-15-6z" fill="${INK}" opacity=".82"/><rect x="12" y="32" width="66" height="50" rx="25" fill="none" stroke="${INK}" stroke-width="3"/>${eyes}<path d="${mood < 0 ? 'M39 58q4-4 8 0' : 'M39 55q4 4 8 0'}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>${badge(q, mood)}${q.c >= 0 ? flower(q.c, 82, 22, .36) : ''}${q.e === undefined ? '' : flower(q.e, 16, 22, .36)}`;
};
const badge = (q: Bee, mood: number) => q.d || mood < 0 ? `<circle cx="76" cy="76" r="20" fill="${mood < 0 ? RED : INK}"/>${num(76, 86, 29, '#fff', q.d || '!')}` : '';
/** A moth has wide wings in its color and a dark body, so it never looks like a bee. */
const moth = (q: Bee, mood: number) => {
  const [fill, edge] = q.c < 0 ? ['#fff', '#8aa6b8'] : FLOWER[q.c], side = `<path d="M46 50C34 20 8 14 4 26c-3 12 8 30 40 32z M45 56C22 54 10 66 14 78c5 12 26 8 32-14z" fill="${fill}" stroke="${edge}" stroke-width="3" stroke-linejoin="round"/><circle cx="20" cy="36" r="6" fill="${edge}"/><path d="M45 34Q38 20 30 16M39 24l-7 1M36 20l1-7" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
  const eyes = mood < 0 ? '<path d="M40 41l5 3M56 41l-5 3"' : mood > 0 ? '<path d="M39 44q3-5 6 0M51 44q3-5 6 0"' : '<path d="M43 42v2M53 42v2"';
  return `${side}<g transform="matrix(-1 0 0 1 96 0)">${side}</g><rect x="39" y="50" width="18" height="38" rx="9" fill="${INK}"/><circle cx="48" cy="43" r="14" fill="${INK}"/><g fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round">${eyes}/></g>${badge(q, mood)}${q.c >= 0 ? flower(q.c, 82, 16, .34) : ''}`;
};
export const hedge = '<rect x="3" y="3" width="94" height="94" rx="20" fill="#1d6b41"/><g fill="#3c9a50"><circle cx="28" cy="30" r="19"/><circle cx="70" cy="28" r="20"/><circle cx="50" cy="52" r="21"/><circle cx="26" cy="70" r="19"/><circle cx="73" cy="70" r="20"/></g><g fill="none" stroke="#8bd450" stroke-width="5" stroke-linecap="round"><path d="M22 26q6-7 12-1M64 24q6-7 12-1M44 48q6-7 12-1M20 67q6-7 12-1M67 66q6-7 12-1"/></g>';
export const cross = (strong = false) => `<path d="${strong ? 'M32 32l36 36M68 32L32 68' : 'M38 38l24 24M62 38L38 62'}" stroke="currentColor" stroke-opacity="${strong ? 1 : .45}" stroke-width="${strong ? 10 : 8}" stroke-linecap="round"/>`;

// ---- fruit
const face = (a: string) => `<circle cx="42" cy="58" r="3" fill="${a}"/><circle cx="58" cy="58" r="3" fill="${a}"/><path d="M45 64q5 5 10 0" stroke="${a}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
const FRUITS = [
  '<path d="M50 90C22 74 14 50 22 36c8-10 48-10 56 0 8 14 0 38-28 54z" fill="#f0344b" stroke="#a8122a" stroke-width="3"/><path d="M50 30L30 22l12-2 8-12 8 12 12 2z" fill="#3fa34d" stroke="#23702f" stroke-width="3" stroke-linejoin="round"/><g fill="#ffd9a0"><circle cx="37" cy="46" r="2.6"/><circle cx="63" cy="46" r="2.6"/><circle cx="50" cy="42" r="2.6"/><circle cx="42" cy="76" r="2.6"/><circle cx="58" cy="76" r="2.6"/></g>',
  '<path d="M8 52q8-4 12-10c14-22 46-22 60 0q4 6 12 10-8 4-12 10c-14 22-46 22-60 0q-4-6-12-10z" fill="#ffd52e" stroke="#c99700" stroke-width="3"/><path d="M28 40q8-10 20-11" stroke="#fff6c2" stroke-width="5" fill="none" stroke-linecap="round"/>',
  '<circle cx="50" cy="55" r="33" fill="#4668e8" stroke="#2338a0" stroke-width="3"/><path d="M50 36l-6-10-9 3 3-9 12-2 12 2 3 9-9-3z" fill="#2338a0"/><path d="M27 52q3-12 12-17" stroke="#a9bcff" stroke-width="5" fill="none" stroke-linecap="round"/>',
  '<path d="M50 18c12 0 13 14 17 24 5 10 13 16 13 27 0 14-14 22-30 22S20 83 20 69c0-11 8-17 13-27 4-10 5-24 17-24z" fill="#8bd450" stroke="#4b8a1e" stroke-width="3"/><path d="M50 20q0-8 6-13" stroke="#6b4423" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M56 13q12-8 20 0-10 8-20 0z" fill="#3fa34d"/>',
  `<circle cx="50" cy="52" r="37" fill="#ff8a1f" stroke="#b85500" stroke-width="3"/><circle cx="50" cy="52" r="29" fill="#ffe3bd"/>${range(6).map(i => `<path d="M50 48L40 29q10-5 20 0z" fill="#ff8a1f" stroke="#ff8a1f" stroke-width="3" stroke-linejoin="round" transform="rotate(${i * 60} 50 52)"/>`).join('')}`,
  '<path d="M52 24C82 16 92 44 82 68 74 88 56 92 44 86 18 74 14 34 52 24z" fill="#bb55dd" stroke="#6d1f8c" stroke-width="3"/><path d="M52 26q-4-10 2-18" stroke="#6b4423" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M55 14q14-10 24-2-10 11-24 2z" fill="#3fa34d"/><path d="M30 44q5-9 14-11" stroke="#dcb0f5" stroke-width="5" fill="none" stroke-linecap="round"/>',
];
/** In a basket: any fruit at all. */
const mystery = `<circle cx="50" cy="54" r="36" fill="${INK}"/><path d="M50 20q0-8 6-13" stroke="#6b4423" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M56 13q12-8 20 0-10 8-20 0z" fill="#3fa34d"/>${num(50, 73, 54, '#fff', '?')}`;
export const fruit = (f: number, faces = true) => f >= FRUITS.length ? mystery : FRUITS[f] + (faces ? f === 2 || f === 5 ? face('#fff') : f === 4 ? '<circle cx="50" cy="56" r="15" fill="#ffe3bd"/>' + face(INK) : face(INK) : '');
/** Ways to pile up fruit: x and y of every piece, back ones first. Neighbors in the list get different ones, so that no pile looks like a pattern to copy. */
const PILES: Record<number, number[][][]> = {
  1: [[[0, 34]]], 2: [[[-14, 35], [14, 32]], [[-9, 19], [11, 37]], [[-14, 31], [13, 36]]],
  3: [[[3, 16], [-16, 36], [15, 38]], [[-16, 19], [14, 17], [-1, 38]], [[17, 18], [-15, 25], [9, 40]], [[-17, 18], [15, 25], [-8, 40]]],
  4: [[[-13, 16], [16, 18], [-17, 38], [12, 40]], [[2, 15], [-22, 31], [23, 30], [0, 40]], [[-17, 18], [12, 15], [-11, 40], [18, 37]]],
  5: [[[-15, 16], [15, 18], [-29, 37], [1, 40], [29, 37]], [[-29, 21], [1, 16], [29, 20], [-15, 40], [15, 39]], [[14, 16], [-15, 17], [29, 38], [-30, 36], [0, 40]]],
  6: [[[-28, 19], [1, 16], [29, 20], [-30, 39], [-1, 40], [28, 41]], [[-15, 16], [14, 17], [-32, 32], [32, 31], [-13, 40], [14, 41]]],
};
/** A basket from the list in Potluck. room: the most fruit one holds in this level, so that they're all as wide. i: which one it is. */
export const basket = (fruits: number[], room: number, i: number) => {
  const w = room > 4 ? 50 : 40, piles = PILES[fruits.length], pile = piles[i % piles.length], CANE = '#a8652a', DARK = '#6f3d14';
  const weave = range(room > 4 ? 6 : 5).map(j => { const n = room > 4 ? 6 : 5, x = (j - n / 2) * (2 * w - 14) / n; return `<path d="M${x + 1.5} ${j % 2 ? 57 : 62}h${(2 * w - 14) / n - 3}" />`; }).join('');
  return svg(`<path d="M${-w + 5} 52V28Q${-w + 5} 3 ${-w + 30} 3H${w - 30}Q${w - 5} 3 ${w - 5} 28V52z" fill="#fff6e6" stroke="${DARK}" stroke-width="6"/><path d="M${-w + 5} 52V28Q${-w + 5} 3 ${-w + 30} 3H${w - 30}Q${w - 5} 3 ${w - 5} 28V52" fill="none" stroke="#d99a55" stroke-width="3"/>
${pile.map(([x, y], j) => `<g transform="translate(${x} ${y > 30 ? y - 2 : y}) rotate(${[-12, 9, 14, -8, 6, -14][(i + j) % 6]}) scale(.37) translate(-50 -52)">${fruit(fruits[j], false)}</g>`).join('')}
<path d="M${-w + 4} 50H${w - 4}L${w - 9} 66q-1 4-5 4H${-w + 14}q-4 0-5-4z" fill="${CANE}" stroke="${DARK}" stroke-width="2"/><g stroke="#e0a866" stroke-width="3" stroke-linecap="round">${weave}</g><rect x="${-w + 1}" y="47" width="${2 * w - 2}" height="6" rx="3" fill="#d99a55" stroke="${DARK}" stroke-width="1.5"/>`, `${-w} -1 ${2 * w} 72`);
};
export const eraser = '<g transform="rotate(-35 50 50)"><rect x="18" y="32" width="64" height="36" rx="9" fill="#ff9db8" stroke="#1c2333" stroke-width="4"/><path d="M50 32h23q9 0 9 9v18q0 9-9 9H50z" fill="#fff" stroke="#1c2333" stroke-width="4"/></g>';

// ---- ribbons. Every color also has its own pattern
const RIBBON = [['#ff5d8f', '#d93a6d', '#ffc3d5'], ['#ffc21a', '#dd9c00', '#ffe9a8'], ['#23b5a5', '#12897c', '#b4e8e1'], ['#5a8dff', '#2f63dd', '#c6d7ff'], ['#a45cff', '#7431cf', '#dfc9ff']];
const PATTERN = ['<circle cx="25" cy="38" r="5.5"/><circle cx="75" cy="62" r="5.5"/><circle cx="25" cy="66" r="3"/><circle cx="75" cy="34" r="3"/>', '<path d="M-2 33h104v7H-2zM-2 60h104v7H-2z"/>', '<path d="M-2 51l27-15 25 15 25-15 27 15v9L75 45 50 60 25 45-2 60z"/>', '<path d="M25 38l9 12-9 12-9-12zM75 38l9 12-9 12-9-12z"/>', '<path d="M21 38h8v8h8v8h-8v8h-8v-8h-8v-8h8zM71 38h8v8h8v8h-8v8h-8v-8h-8v-8h8z"/>'];
const strip = (c: number, faded: boolean) => `<path d="M-2 10h104v80H-2z" fill="${RIBBON[c][faded ? 2 : 0]}"/>${faded ? '' : `<g fill="#fff" opacity=".34">${PATTERN[c]}</g>`}<path d="M-2 15h104M-2 85h104" stroke="${RIBBON[c][1]}" stroke-opacity="${faded ? .5 : 1}" stroke-width="3" stroke-dasharray="9 6"/>`;
const upright = (s: string) => `<g transform="matrix(0 1 1 0 0 0)">${s}</g>`;
const BUTTON = ['<path d="M50 70C22 52 32 32 43 34q5 1 7 7 2-6 7-7c11-2 21 18-7 36z"/>', '<path d="M50 29l6 14 15 1-11 10 3 15-13-8-13 8 3-15-11-10 15-1z"/>', '<path d="M58 31a21 21 0 1 0 11 30 17 17 0 0 1-11-30z"/>'];
/** st: 0 not chosen, 1 the row is on top, 2 the column. v is a number to show, or a button when it's under zero: -1 heart, -2 star, -3 moon. mood is about that. */
export const crossing = (r: number, c: number, st: number, v: number | undefined, mood: number, more = false) => {
  const row = strip(r, !st), col = upright(strip(c, !st)), shade = `<path d="M10 90h80v6H10z" fill="${INK}" opacity=".22"/>`;
  const a = st === 1 ? col + shade + row : st === 2 ? row + upright(shade) + col
    : `${col}<path d="M-2 10H92L10 90H-2z" fill="${RIBBON[r][2]}"/><path d="M-2 15h88M-2 85h16" stroke="${RIBBON[r][1]}" stroke-opacity=".5" stroke-width="3" stroke-dasharray="9 6"/><path d="M12 88L88 12" stroke="#272b80" stroke-opacity=".55" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 9"/>`;
  return a + (v ? `${disc(50, 50, 27, mood)}${v < 0 ? `<g fill="${mood < 0 ? '#fff' : mood > 0 ? LEAF : '#d6206a'}">${BUTTON[-1 - v]}</g>` : num(50, more ? 61 : 63, more ? 31 : 38, mood < 0 ? '#fff' : mood > 0 ? LEAF : INK, v + (more ? '+' : ''))}` : '');
};
export const hole = `<rect x="8" y="8" width="84" height="84" rx="20" fill="#1a1d5c"/><rect x="14" y="14" width="72" height="72" rx="15" fill="none" stroke="#8d92e8" stroke-width="3" stroke-dasharray="8 7"/>`;
/** The end of a ribbon that has a total on it. */
export const total = (c: number, row: boolean, v: number, mood: number) => { const at = row ? [35, 50] : [50, 35]; return svg(`<path d="${row ? 'M60 10H20q-24 40 0 80h40z' : 'M10 60V20q40-24 80 0v40z'}" fill="${RIBBON[c][0]}"/>${v < 0 ? '' : `${disc(at[0], at[1], 25, mood)}${num(at[0], at[1] + 13, 38, mood < 0 ? '#fff' : mood > 0 ? LEAF : INK, v)}`}`, row ? '0 0 60 100' : '0 0 100 60'); };
export const ribbonEnd = (c: number, row: boolean) => row ? svg(`<path d="M40 10H18q-24 40 0 80h22z" fill="${RIBBON[c][0]}"/>`, '0 0 40 100') : svg(`<path d="M10 40V18q40-24 80 0v22z" fill="${RIBBON[c][0]}"/>`, '0 0 100 40');
/** Six colors of paper for the end of a level. */
export const PAPER = ['#ff5d8f', '#ffc21a', '#23b5a5', '#5a8dff', '#fff', '#ff8a1f'];

// ---- buttons
const icon = (d: string) => svg(`<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`, '0 0 24 24');
export const ICON = {
  back: icon('M15 5l-7 7 7 7'), help: icon('M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18v.01'), undo: icon('M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-3'),
  hint: icon('M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.5.4.8.9.8 1.6h5.4c0-.7.3-1.2.8-1.6A6 6 0 0 0 12 3z'), again: icon('M19 12a7 7 0 1 1-2-5l2 2M19 4v5h-5'),
  gear: icon('M4 7h10M18 7h2M4 17h2M10 17h10M16 4.8v4.4M8 14.8v4.4'), grid: icon('M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z'), close: icon('M6 6l12 12M18 6L6 18'), lock: icon('M7 11h10v8H7zM9 11V8a3 3 0 0 1 6 0v3'),
};
export const hand = svg('<path d="M40 88C28 76 20 64 16 56c-4-8 6-13 12-6l8 9V20c0-11 15-11 15 0v24c2-7 14-6 14 2 3-5 13-4 13 4 3-4 12-2 12 6v14c0 8-4 13-6 18z" fill="#fff" stroke="#1c2333" stroke-width="4" stroke-linejoin="round"/>');
