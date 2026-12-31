import { render } from 'preact';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-800.css';
import './styles.css';
import { open } from './offline/update.ts';
import { load } from './save.ts';
import { App } from './ui/App.tsx';

load();
// asks the browser not to clear the save when space runs low
navigator.storage?.persist?.().catch(() => {});
void open(() => render(<App />, document.getElementById('app')!));
