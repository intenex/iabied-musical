/**
 * The interface in other languages. The English copy files beside this one (nav.ts, show.ts, song-page.ts...) stay
 * the single source: every word the pages show lives in one of the tables registered in TABLES (tables.ts). A
 * language is a folder of the same tables, translated: src/site/copy/lang/<id>/<file>.ts (one per entry of TABLES,
 * each a default export typed `satisfies Pack<'<file>'>`, so a misspelled key is a type error). Anything a
 * translation leaves out stays English. `npx tsx tools/i18n/ui-skeleton.ts <id>` writes a new language's files with
 * every translatable word in English, and `--check` lists what's still English.
 *
 * Choosing a language (chooseLang) loads that folder (its own chunk: English visitors never download it), then
 * writes the translated words into the same table objects in place and re-renders the app (App subscribes through
 * useLang), so components keep reading `NAV.menu` or `SONG_PAGE.stage.play` as they always have. Switching back
 * restores the English snapshot taken at startup. Words a module computes once at load time from these tables
 * would stay English: read the tables at render time instead.
 *
 * To add a language: a folder here with the same files, the show's subtitles and the lyrics (see LANGS in
 * src/i18n/langs.ts), and one LANGS entry.
 */
import { SONGS } from '../../content/catalog.ts';
import { currentLang, langById, loadLangSheet, setLang } from '../../i18n/langs.ts';
import { TABLES, type TableFile } from './tables.ts';

export { TABLES, type Pack, type TableFile, type Tr } from './tables.ts';

// ---------------------------------------------------------------- applying one
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const hasIds = (a: unknown[]) => a.length > 0 && a.every((x) => isObj(x) && typeof x.id === 'string');

/** a deep copy of plain objects and arrays (functions and values shared) */
function snapshot<T>(v: T): T {
  if (Array.isArray(v)) return v.map(snapshot) as T;
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, snapshot(x)])) as T;
  return v;
}

/** the English with a translation laid over it (a new value; neither input changes) */
function merge(base: unknown, over: unknown): unknown {
  if (over === undefined) return snapshot(base);
  if (Array.isArray(base)) {
    // an array of things with ids, translated by id
    if (isObj(over) && hasIds(base)) return base.map((b) => merge(b, (over as Obj)[(b as Obj).id as string]));
    if (Array.isArray(over)) {
      if (over.length === base.length) return base.map((b, i) => merge(b, over[i]));
      return over.map((o, i) => (i < base.length ? merge(base[i], o) : snapshot(o)));
    }
    return snapshot(base);
  }
  if (isObj(base) && isObj(over)) {
    const out: Obj = {};
    for (const k of Object.keys(base)) out[k] = merge(base[k], over[k]);
    for (const k of Object.keys(over)) if (!(k in base)) out[k] = snapshot(over[k]);
    return out;
  }
  return over;
}

/** write `src` into `target` in place, keeping every object and array the app already holds */
function writeInto(target: Obj | unknown[], src: Obj | unknown[]) {
  if (Array.isArray(target) && Array.isArray(src)) {
    if (target.length === src.length) {
      src.forEach((v, i) => {
        const t = target[i];
        if ((isObj(t) && isObj(v)) || (Array.isArray(t) && Array.isArray(v))) writeInto(t as Obj, v as Obj);
        else target[i] = v;
      });
    } else target.splice(0, target.length, ...src);
    return;
  }
  const t = target as Obj;
  for (const [k, v] of Object.entries(src as Obj)) {
    const cur = t[k];
    if ((isObj(cur) && isObj(v)) || (Array.isArray(cur) && Array.isArray(v))) writeInto(cur as Obj, v as Obj);
    else t[k] = v;
  }
  // a key only the last language had (SCENE_WORDS.titles fills an empty English table): gone again
  for (const k of Object.keys(t)) if (!(k in (src as Obj))) delete t[k];
}

/** the English, as the modules defined it, before any language was applied */
const ENGLISH = snapshot(TABLES) as unknown as Record<TableFile, Obj>;

/** each language's translation files, loaded on demand (one chunk per language) */
const FILES = import.meta.glob<{ default: Obj }>('./lang/*/*.ts');
const packs = new Map<string, Promise<Partial<Record<TableFile, Obj>>>>();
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
    ).then((all) => Object.fromEntries(all.filter((x) => !!x)) as Partial<Record<TableFile, Obj>>);
    packs.set(lang, p);
  }
  return p;
}

let applied = 'en';
function apply(lang: string, pack: Partial<Record<TableFile, Obj>>) {
  for (const file of Object.keys(TABLES) as TableFile[]) {
    writeInto(TABLES[file] as unknown as Obj, merge(ENGLISH[file], lang === 'en' ? undefined : pack[file]) as Obj);
  }
  applied = lang;
  const html = document.documentElement;
  html.lang = lang;
  if (lang !== 'en') void loadLangSheet(langById(lang));
}

/** the interface's language as the tables hold it now */
export const appliedLang = () => applied;

/** a song's English words (its title, hook…), whatever language the site is in: shown beside a translation */
export const englishSong = (id: string) => (ENGLISH.catalog.SONGS as unknown as (typeof SONGS)[number][]).find((s) => s.id === id);

/** switch the whole site to a language: its words load first, then everything re-renders in it */
export async function chooseLang(lang: string) {
  const pack = lang === 'en' ? {} : await loadPack(lang);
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
    if (applied !== lang) void go.then(() => setLang(lang, true));
  });
}
