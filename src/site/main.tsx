import { createRoot } from 'react-dom/client';
import './styles.css';
import './kit/kit.css';
import './big-screen.css';
import { App } from './App.tsx';
import { startLang } from './copy/i18n.ts';
import { currentLang } from '../i18n/langs.ts';
import { loadNoteTr } from './song/notes.ts';
import { routeAt, startRouter } from './state.ts';

// the first paint is already in the site's language (English starts at once; another waits for its words). It reads a
// shared link's ?lang= first: the router then tidies the address.
const lang = startLang();
// a song's page opening in another language: its programme note's translation starts on its way with the page's code
const first = routeAt();
if (first.view === 'theater' && currentLang() !== 'en') void loadNoteTr(first.song, currentLang());
startRouter();
void lang.then(() => createRoot(document.getElementById('root')!).render(<App />));
