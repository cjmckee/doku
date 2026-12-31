import type { GameId } from './common.ts';
import { RULES } from './index.ts';

// Runs beside the page and makes the next level while the player is busy with this one.
self.onmessage = (e: MessageEvent<{ id: GameId; l: number }>) => { const { id, l } = e.data; self.postMessage({ key: id + l, p: RULES[id].gen(l) }); };
