/** A background song. The file is in public/music/. */
export interface Song { title: string; file: string }

// Any number of songs works. They play shuffled, one for each level.
export const SONGS: Song[] = [
  { title: 'Queueing Up', file: 'queueing-up.mp3' },
  { title: 'Working Man', file: 'working-man.mp3' },
  { title: 'Digital Busrider', file: 'digital-busrider.mp3' },
  { title: 'Danny the Dog', file: 'danny-the-dog.mp3' },
  { title: 'Cozy Cassettes', file: 'cozy-cassettes.mp3' },
  { title: 'C Thee Major', file: 'c-thee-major.mp3' },
];
/** Plays on the main menu, and nowhere else. */
export const MENU: Song = { title: 'Happiness Pie', file: 'happiness-pie.mp3' };

/** The license asks for this credit, and for saying what was changed. Settings always shows it. */
export const CREDIT = {
  artist: 'Tim Kulig', site: 'timkulig.com', siteUrl: 'https://timkulig.com/',
  license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', changes: 'Volume evened out and trimmed.',
};
