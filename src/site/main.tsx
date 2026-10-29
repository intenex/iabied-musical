import { createRoot } from 'react-dom/client';
import './styles.css';
import './kit/kit.css';
import { App } from './App.tsx';
import { startLang } from './copy/i18n.ts';
import { startRouter } from './state.ts';

// the first paint is already in the site's language (English starts at once; another waits for its words). It reads a
// shared link's ?lang= first: the router then tidies the address.
const lang = startLang();
startRouter();
void lang.then(() => createRoot(document.getElementById('root')!).render(<App />));
