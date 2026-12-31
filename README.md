# Doku

Three small logic puzzles for a phone, with endless levels:

- **Beeline**: hidden flowers, and bees that each know something about their closest one.
- **Potluck**: a crossword with fruit. Every row and column holds one basket from the list.
- **Overlap**: choose which ribbon is on top at every crossing, so the color patches match their numbers.

Every level is made on the phone from its number. A solver finishes each one step by step without guessing before anyone sees it, so there is always exactly one answer and a way to reach it.

| Command | What it does |
|---|---|
| `npm install` | Set up |
| `npm run dev` | Play locally, reloading as you edit |
| `npm test` | Tests of the rules, hints, lessons and saves |
| `npm run e2e` | Play the built game in Chrome at two phone sizes |
| `npm run build` | Type-check and build into `dist/` |
| `npm run icons` | Draw the home screen icons again |

Every push to `main` is tested, built and put on GitHub Pages at https://cjmckee.github.io/doku/. Raise the version in `package.json` when the game changes: Settings shows it.

## Where things are

- `src/games/`: the rules, level makers and hints. No browser code.
- `src/walkthrough.ts`: level 0 of each game, solved together step by step. New players start there.
- `src/lessons.ts`: the short lessons, and when each one first appears.
- `src/art.ts`: every drawing. `src/feel.ts`: sounds and vibration.
- `src/ui/`: the screens. `Play.tsx` turns taps, swipes and drags into moves.
- `src/save.ts`: progress, kept in the browser.
- `src/offline/`: keeping the game on the phone. A new version takes over the next time the game opens.

Changing how levels are made changes every level people have started. `tests/games.test.ts` fails when that happens.
