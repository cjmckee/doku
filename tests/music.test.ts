import { existsSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
vi.mock('../src/feel.ts', () => ({ wake: () => {} }));
import { shuffled } from '../src/music.ts';
import { fresh, read } from '../src/save.ts';
import { MENU, SONGS } from '../src/songs.ts';

test('every song has its file', () => { for (const s of [...SONGS, MENU]) expect(existsSync(new URL('../public/music/' + s.file, import.meta.url)), s.file).toBe(true); });
test('songs play once each, and never twice in a row', () => {
  for (let i = 0; i < 200; i++) { const last = i % 5, a = shuffled(5, last); expect([...a].sort()).toEqual([0, 1, 2, 3, 4]); expect(a[0]).not.toBe(last); }
  expect(shuffled(1, 0)).toEqual([0]); expect(shuffled(0)).toEqual([]);
});
test('music is on until someone turns it off, also in saves from before there was any', () => {
  expect(fresh().music).toBe(true); expect(read('{"sound":false}')).toMatchObject({ sound: false, music: true }); expect(read('{"music":false}').music).toBe(false);
});
