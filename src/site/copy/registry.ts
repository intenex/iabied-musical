/**
 * The interface's words, by language. Each English copy module registers the tables it exports (`registerCopy`,
 * under the name of its translation file: lang/<id>/<file>.ts), so a page's words travel with that page's code.
 * Applying a language writes its translations into those same objects in place (anything left out stays English);
 * a module that registers later (a page whose code loads on demand) gets the language already applied at once.
 * Plain TypeScript with no browser or bundler APIs: the build's Node scripts import the copy modules too
 * (scripts/share-pages.ts, og-cards.ts), and they only ever see English. Loading a language: i18n.ts.
 */
import { ACTS, SONGS } from '../../content/catalog.ts';
import { ACT_COPY, IDEAS } from '../home/programme.ts';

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

/** every registered table group: the live objects the app reads, and their English as first registered */
const groups: { file: string; live: Obj; english: Obj }[] = [];
/** the applied language and its translation files (by file name) */
let applied = 'en';
let pack: Record<string, Obj> = {};

/** a group's slice of its translation file (a file can hold several modules' tables: home.ts and programme.ts) */
const sliceOf = (g: { file: string; english: Obj }) => {
  const f = pack[g.file];
  return f ? Object.fromEntries(Object.keys(g.english).map((k) => [k, f[k]])) : undefined;
};

/**
 * Make a module's tables translatable, under its translation file's name. Returns them, so a module can
 * `export const COPY = registerCopy('nav', { NAV, DOORS })` and the translation type can read `typeof COPY`.
 */
export function registerCopy<T extends object>(file: string, tables: T): T {
  const g = { file, live: tables as Obj, english: snapshot(tables) as Obj };
  groups.push(g);
  if (applied !== 'en') writeInto(g.live, merge(g.english, sliceOf(g)) as Obj);
  return tables;
}

/** put every registered table in a language (its translation files by name; English: none) */
export function applyCopy(lang: string, files: Record<string, Obj>) {
  applied = lang;
  pack = lang === 'en' ? {} : files;
  for (const g of groups) writeInto(g.live, merge(g.english, sliceOf(g)) as Obj);
}

/** the language the tables hold now */
export const appliedLang = () => applied;

/**
 * A registered table's English, whatever language the site is in now. A module that builds its own table from
 * another module's (songs-index.ts's filter from The Argument's steps) must build it from this: a page's code can
 * load after a language is on, when the live table already holds the translation.
 */
export function englishOf<T extends object>(table: T): T {
  for (const g of groups) for (const [k, v] of Object.entries(g.live)) if (v === table) return g.english[k] as T;
  return table;
}

/** every registered group (tools/i18n/ui-skeleton.ts), English as registered */
export const registeredCopy = () => groups.map((g) => ({ file: g.file, english: g.english }));

// the words that live outside src/site/copy: the songs' (the catalog) and the homepage's acts and ideas
export const CATALOG_COPY = registerCopy('catalog', { SONGS, ACTS });
export const PROGRAMME_COPY = registerCopy('home', { ACT_COPY, IDEAS });

/** a song's English words (its title, hook…), whatever language the site is in: shown beside a translation */
export const englishSong = (id: string) =>
  ((groups.find((g) => g.file === 'catalog')!.english.SONGS as unknown) as (typeof SONGS)[number][]).find((s) => s.id === id);
