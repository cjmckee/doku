import { render } from 'preact';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-800.css';
import './styles.css';
import { openMusic, setMusic, wakeMusic } from './music.ts';
import { open } from './offline/update.ts';
import { load, save } from './save.ts';
import { App } from './ui/App.tsx';

load();
if (!save.music) setMusic(false);
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wakeMusic, true);
openMusic();
// asks the browser not to clear the save when space runs low
navigator.storage?.persist?.().catch(() => {});
void open(() => render(<App />, document.getElementById('app')!));
