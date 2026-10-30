/**
 * The interface in other languages. The English copy files beside this one (nav.ts, show.ts, song-page.ts...) stay
 * the single source: each registers the tables it exports (registry.ts `registerCopy`, by the name of its
 * translation file). A language is a folder of the same files, translated: src/site/copy/lang/<id>/<file>.ts, each
 * a default export typed `satisfies Pack<'<file>'>` (tables.ts), so a misspelled key is a type error. Anything a
 * translation leaves out stays English. `npx tsx tools/i18n/ui-skeleton.ts <id>` writes a new language's files with
 * every translatable word in English, and `--check` lists what's still English.
 *
 * Choosing a language (chooseLang) loads that folder (its own chunks: English visitors never download them), then
 * writes the translated words into the same table objects in place and re-renders the app (App subscribes through
 * useLang), so components keep reading `NAV.menu` or `SONG_PAGE.stage.play` as they always have. Switching back
 * restores the English snapshot each module registered. Words a module computes once at load time from these tables
 * would stay English: read the tables at render time instead.
 *
 * To add a language: a folder here with the same files, the show's subtitles and the lyrics (see LANGS in
 * src/i18n/langs.ts), and one LANGS entry.
 */
import { currentLang, langById, loadLangSheet, setLang } from '../../i18n/langs.ts';
import { applyCopy, appliedLang } from './registry.ts';

export type { Pack, TableFile, Tr } from './tables.ts';
export { appliedLang, englishSong } from './registry.ts';

type Obj = Record<string, unknown>;

/** each language's translation files, loaded on demand (one chunk per language) */
const FILES = import.meta.glob<{ default: Obj }>('./lang/*/*.ts');
const packs = new Map<string, Promise<Record<string, Obj>>>();
function loadPack(lang: string) {
  let p = packs.get(lang);
  if (!p) {
    const mine = Object.entries(FILES).filter(([path]) => path.startsWith(`./lang/${lang}/`));
    p = Promise.all(
      mine.map(([path, load]) =>
        load()
          .then((m) => [path.slice(`./lang/${lang}/`.length, -3), m.default] as const)
          .catch((e) => {
            console.warn(`[i18n] ${path}: ${(e as Error).message}`);
            return null;
          }),
      ),
    ).then((all) => Object.fromEntries(all.filter((x) => !!x)) as Record<string, Obj>);
    packs.set(lang, p);
  }
  return p;
}

function apply(lang: string, pack: Record<string, Obj>) {
  applyCopy(lang, pack);
  document.documentElement.lang = lang;
  if (lang !== 'en') void loadLangSheet(langById(lang));
}

/** words a page loads on its own (a song's programme note), which a switch waits for while that page is open */
const holds = new Set<(lang: string) => Promise<unknown>>();
/** while a page is open, a language switch also waits for `load(lang)` (its own words); returns the release */
export function holdLang(load: (lang: string) => Promise<unknown>) {
  holds.add(load);
  return () => { holds.delete(load); };
}

/** switch the whole site to a language: its words load first, then everything re-renders in it */
export async function chooseLang(lang: string) {
  const own = [...holds].map((load) => load(lang).catch(() => {}));
  const pack = lang === 'en' ? {} : await loadPack(lang);
  await Promise.all(own);
  apply(lang, pack);
  setLang(lang);
}

/**
 * Before the first render (main.tsx): put the tables in the site's starting language (a shared link's ?lang=,
 * the viewer's pick, or the browser's), so the first paint is already in it. Gives up waiting after `ms`.
 */
export function startLang(ms = 2500): Promise<void> {
  const lang = currentLang();
  if (lang === 'en') return Promise.resolve();
  const go = loadPack(lang).then((pack) => apply(lang, pack));
  return Promise.race([go, new Promise<void>((res) => setTimeout(res, ms))]).then(() => {
    // too slow: start in English and switch when the words arrive
    if (appliedLang() !== lang) void go.then(() => setLang(lang, true));
  });
}
