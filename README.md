# Doku

Three small logic puzzles for a phone, with endless levels:

- **Beeline**: hidden flowers, and bees that each know something about their closest one.
- **Potluck**: a crossword with fruit. Every row and column holds one basket from the list.
- **Overlap**: choose which ribbon is on top at every crossing, so the color patches match their numbers.

Every level is made on the phone from its number. A solver finishes each one step by step without guessing before anyone sees it, so there is always exactly one answer and a way to reach it.

The levels get harder until level 100, a little at a time, and go on after that. New things arrive on the way:

| | Beeline | Potluck | Overlap |
|---|---|---|---|
| 18 | hedges to fly around | a spare basket | totals at the ends of ribbons |
| 26 to 28 | 8 by 8 boards | 5 by 5 boards | 7 by 7 boards |
| 36 to 38 | bees torn between two flowers | gaps in the board | holes in the cloth |
| 46 to 50 | a sixth flower | a sixth fruit | a fifth ribbon |
| 54 to 58 | moths, which know the farthest flower | twin squares | pairs of buttons that share a patch |
| 66 to 70 | | baskets with a mystery fruit | numbers that say "or more" |
| 74 to 82 | 9 by 9 boards | 6 by 6 boards | 8 by 8 boards |

| Command | What it does |
|---|---|
| `npm install` | Set up |
| `npm run dev` | Play locally, reloading as you edit |
| `npm test` | Tests of the rules, hints, lessons and saves |
| `npm run e2e` | Play the built game in Chrome at two phone sizes |
| `npm run build` | Type-check and build into `dist/` |
| `npm run tune` | Choose the boards for levels 15 to 100 again, so that the climb is even |
| `npm run icons` | Draw the home screen icons again |

Every push to `main` is tested, built and put on GitHub Pages at https://cjmckee.github.io/doku/. Raise the version in `package.json` when the game changes: Settings shows it.

## Where things are

- `src/games/`: the rules, level makers and hints. No browser code.
- `src/walkthrough.ts`: level 0 of each game, solved together step by step. New players start there.
- `src/lessons.ts`: the short lessons, and when each one first appears.
- `src/art.ts`: every drawing. `src/feel.ts`: sounds and vibration.
- `src/songs.ts`: the background songs and their credit. The files are in `public/music/`. `src/music.ts` plays one for each level and another after a win, and the menu has a song of its own.
- `src/ui/`: the screens. `Play.tsx` turns taps, swipes and drags into moves.
- `src/save.ts`: progress, kept in the browser.
- `src/ui/Install.tsx`: the steps for adding the game to an iPhone's home screen, where no browser can ask by itself. The icon there has its own save, so progress is copied in the browser and pasted the first time the icon opens.
- `src/offline/`: keeping the game on the phone. A new version is fetched in the background. It takes over the next time the game opens, or when the player presses Update on the banner or in Settings. `songs.ts` keeps the songs there too, in a cache that updates leave alone, unless the phone saves data or the player turns off "Keep music offline".

The `CLIMB` list at the top of each game says what every level is made of. `src/games/picks.ts` says which of a level's possible boards to use, and `npm run tune` writes it.

Changing how levels are made changes every level people have started. `tests/games.test.ts` fails when that happens. `made` in `src/save.ts` is how old boards are let go when it's on purpose.

To try any level without unlocking it, build with `VITE_OPEN=1 npm run build`.
