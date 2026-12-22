/**
 * The languages the site can be seen in: the read-along lyrics (live, over a film's clean cut: src/i18n/overlay.ts),
 * the show's subtitles (public/show/subtitles/<id>/) and the interface (src/site/copy/lang/<id>/).
 * To add one: docs/i18n-add-a-language.md. Translate public/lyrics/<id>/*.json (public/lyrics/README.md),
 * public/show/subtitles/<id>/*.json (its README.md), src/site/copy/lang/<id>/*.ts (src/site/copy/i18n.ts) and
 * public/i18n/films/<id>/*.json (the words on screen in the films), then add an entry here; the site's faces for its
 * script go in src/site/i18n.css.
 * `families` are the fallback faces tried after each of the films' lyric fonts (kit/lyrics.ts LYRIC_SCRIPT),
 * loaded at runtime from Google Fonts (`css`) only when that language is picked: nothing is bundled.
 */
export interface Lang {
  /** BCP 47 tag, the folder under public/lyrics/ */
  id: string;
  /** the switch's label, in the language itself */
  label: string;
  /** its name in a list of languages, in the language itself (else the label) */
  name?: string;
  /** a stylesheet with the faces (Google Fonts CSS2; variable weights, split by unicode range) */
  css?: string;
  /** lyric font family -> CSS fallback list */
  families?: Record<string, string>;
  /** draw the italic lyric fonts upright (scripts with no italic) */
  upright?: boolean;
  /** how the films are rendered in this language (src/cinema/kit/i18n.ts); faces from tools/i18n/fonts.py */
  film?: FilmFaces;
}

/** a language's faces and habits when its words are burned into a film */
export interface FilmFaces {
  /** variable faces for 2D canvas text; `family` is what `families` above names */
  faces: { family: string; url: string; weight: string }[];
  /** kit/text3d.ts's font keys -> a static face for 3D text */
  font3d: Record<string, string>;
  /** no spaces between words, any character may start a line (a space in a translation is a marked break, drawn as nothing) */
  solid: boolean;
  /** letter spacing is scaled by this on strings in the script (solid scripts read wrong spaced out) */
  tracking: number;
  /** how ' · ' is drawn, if not as it is */
  middot?: string;
}

const GF = 'https://fonts.googleapis.com/css2?display=swap&';
/** the faces' folder: gitignored, served by every dev and release server, never shipped to the site */
const FF = '/.cache/i18n-fonts/';
/** a solid script's film faces from one sans, one serif and, for 2D text, a mono (3D text's mono is the sans: it covers more) */
const filmFaces = (sans: [string, string], serif: [string, string], mono?: [string, string]): FilmFaces => ({
  faces: [
    { family: sans[0], url: `${FF}${sans[1]}-VF.ttf`, weight: '100 900' },
    { family: serif[0], url: `${FF}${serif[1]}-VF.ttf`, weight: '200 900' },
    ...(mono ? [{ family: mono[0], url: `${FF}${mono[1]}-VF.ttf`, weight: '100 700' }] : []),
  ],
  font3d: {
    display: `${FF}${sans[1]}-900.ttf`,
    display700: `${FF}${sans[1]}-700.ttf`,
    serif: `${FF}${serif[1]}-300.ttf`,
    serifBold: `${FF}${serif[1]}-700.ttf`,
    serifItalic: `${FF}${serif[1]}-300.ttf`,
    mono: `${FF}${sans[1]}-300.ttf`,
    monoMed: `${FF}${sans[1]}-500.ttf`,
    sans: `${FF}${sans[1]}-500.ttf`,
    sansBlack: `${FF}${sans[1]}-900.ttf`,
  },
  solid: true,
  tracking: 0.12,
});

export const LANGS: Lang[] = [
  { id: 'en', label: 'EN', name: 'English' },
  {
    id: 'ja',
    label: '日本語',
    css: GF + 'family=Noto+Serif+JP:wght@200..900&family=Noto+Sans+JP:wght@100..900&family=M+PLUS+1+Code:wght@100..700',
    families: {
      Fraunces: '"Noto Serif JP", serif',
      Besley: '"Noto Serif JP", serif',
      Jost: '"Noto Sans JP", sans-serif',
      'Big Shoulders Display': '"Noto Sans JP", sans-serif',
      'Martian Mono': '"M PLUS 1 Code", "Noto Sans JP", monospace',
      'Inter Tight': '"Noto Sans JP", sans-serif',
    },
    upright: true,
    film: { ...filmFaces(['Noto Sans JP', 'NotoSansJP'], ['Noto Serif JP', 'NotoSerifJP'], ['M PLUS 1 Code', 'MPLUS1Code']), middot: '・' },
  },
  {
    id: 'zh-Hans',
    label: '中文',
    name: '简体中文',
    css: GF + 'family=Noto+Serif+SC:wght@200..900&family=Noto+Sans+SC:wght@100..900',
    families: {
      Fraunces: '"Noto Serif SC", serif',
      Besley: '"Noto Serif SC", serif',
      Jost: '"Noto Sans SC", sans-serif',
      'Big Shoulders Display': '"Noto Sans SC", sans-serif',
      'Martian Mono': '"Noto Sans SC", monospace',
      'Inter Tight': '"Noto Sans SC", sans-serif',
    },
    upright: true,
    film: filmFaces(['Noto Sans SC', 'NotoSansSC'], ['Noto Serif SC', 'NotoSerifSC']),
  },
];

export const langById = (id: string) => LANGS.find((l) => l.id === id) ?? LANGS[0];

const KEY = 'iabied.lyricsLang';

/** the language the viewer picked (remembered), or null if they never picked one */
export function pickedLang(): string | null {
  try {
    const s = localStorage.getItem(KEY);
    if (s && LANGS.some((l) => l.id === s)) return s;
  } catch {
    /* private mode */
  }
  return null;
}

/** one of LANGS matching the browser's own languages (any Chinese gets the Simplified text we have), else English */
export function browserLang(): string {
  for (const t of typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language]) {
    const l = t.toLowerCase();
    if (l.startsWith('ja')) return 'ja';
    if (l.startsWith('zh')) return 'zh-Hans';
    if (l.startsWith('en')) return 'en';
  }
  return 'en';
}

/** one of LANGS for a language tag ('ja-JP' -> 'ja', 'zh' or 'zh-TW' -> 'zh-Hans'), or null */
export function matchLang(tag: string): string | null {
  const t = tag.trim().toLowerCase();
  if (!t) return null;
  const exact = LANGS.find((l) => l.id.toLowerCase() === t);
  if (exact) return exact.id;
  const base = t.split(/[-_]/)[0];
  return LANGS.find((l) => l.id.toLowerCase().split('-')[0] === base)?.id ?? null;
}

// ---------------------------------------------------------------- the site's language: one choice for everything
let current: string | null = null;
const listeners = new Set<() => void>();
/** counts the notices sent: a forced notice (the words arrived late, the language unchanged) must still re-render */
let notices = 0;

/** a shared link's ?lang= (remembered, so the visit stays in it), else the viewer's pick, else the browser's */
function firstLang(): string {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    const m = q ? matchLang(q) : null;
    if (m) {
      saveLang(m);
      return m;
    }
  } catch {
    /* no location */
  }
  return pickedLang() ?? browserLang();
}

/** the language the site is in: the interface, the show's subtitles and the songs' read-along */
export function currentLang(): string {
  if (current == null) current = typeof window === 'undefined' ? 'en' : firstLang();
  return current;
}

/**
 * Switch the site's language (remembered). The interface's words load first: call it through
 * src/site/copy/i18n.ts `chooseLang`, which waits for them, so nothing shows half in one language.
 */
export function setLang(id: string, force = false) {
  if (!LANGS.some((l) => l.id === id)) return;
  saveLang(id);
  if (id === current && !force) return;
  current = id;
  notices++;
  listeners.forEach((f) => f());
}

/** how many times the language has been announced (useLang's snapshot: a late arrival of the same language's words
 * re-renders too, which comparing the language alone would skip) */
export const langNotices = () => notices;

/** be told when the language changes (useLang in src/site/LangSwitch.tsx) */
export function onLangChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** the viewer's language for the read-along (kept for the callers that read it once): the site's language */
export const savedLang = currentLang;

export function saveLang(id: string) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* private mode */
  }
}

const sheets = new Map<string, Promise<void>>();
/**
 * Add a language's font stylesheet to the page (once). It only declares the faces, split by unicode range: the
 * browser fetches a slice when the page draws a character from it in that face (the site's stacks put the
 * system's own faces first, src/site/i18n.css, so most devices fetch little or nothing).
 */
export function loadLangSheet(lang: Lang): Promise<void> {
  if (!lang.css) return Promise.resolve();
  let sheet = sheets.get(lang.id);
  if (!sheet) {
    sheet = new Promise<void>((res) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = lang.css!;
      link.onload = () => res();
      link.onerror = () => res();
      document.head.appendChild(link);
    });
    sheets.set(lang.id, sheet);
  }
  return sheet;
}

/** load a language's faces for the given text (only the unicode-range slices it needs are fetched) */
export function loadLangFonts(lang: Lang, text: string): Promise<void> {
  if (!lang.css || !lang.families) return Promise.resolve();
  const fams = new Set(Object.values(lang.families).map((f) => f.split(',')[0].trim()));
  return loadLangSheet(lang).then(() => Promise.all([...fams].map((f) => document.fonts.load(`500 48px ${f}`, text).catch(() => []))).then(() => {}));
}
