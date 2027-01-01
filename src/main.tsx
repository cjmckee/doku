import { render } from 'preact';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-800.css';
import './styles.css';
import { openMusic, setMusic, wakeMusic } from './music.ts';
import { findSongs, openSongs } from './offline/songs.ts';
import { open } from './offline/update.ts';
import { load, save } from './save.ts';
import { App } from './ui/App.tsx';

load();
if (!save.music) setMusic(false);
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wakeMusic, true);
openMusic();
// asks the browser not to clear the save when space runs low
navigator.storage?.persist?.().catch(() => {});
// the first song can only come from the phone if it's known to be there, which takes a moment. The game doesn't wait long for it
const found = Promise.race([findSongs(), new Promise(done => setTimeout(done, 300))]);
void open(() => void found.then(() => render(<App />, document.getElementById('app')!))).then(openSongs).catch(() => {});
