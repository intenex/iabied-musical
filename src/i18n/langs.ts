/**
 * The languages the read-along lyrics can be drawn in (live, over a film's clean cut: src/i18n/overlay.ts).
 * To add one: translate public/lyrics/<id>/*.json (public/lyrics/README.md), then add an entry here.
 * `families` are the fallback faces tried after each of the films' lyric fonts (kit/lyrics.ts LYRIC_SCRIPT),
 * loaded at runtime from Google Fonts (`css`) only when that language is picked: nothing is bundled.
 */
export interface Lang {
  /** BCP 47 tag, the folder under public/lyrics/ */
  id: string;
  /** the switch's label, in the language itself */
  label: string;
  /** a stylesheet with the faces (Google Fonts CSS2; variable weights, split by unicode range) */
  css?: string;
  /** lyric font family -> CSS fallback list */
  families?: Record<string, string>;
  /** draw the italic lyric fonts upright (scripts with no italic) */
  upright?: boolean;
}

const GF = 'https://fonts.googleapis.com/css2?display=swap&';

export const LANGS: Lang[] = [
  { id: 'en', label: 'EN' },
  {
    id: 'ja',
    label: '日本語',
    css: GF + 'family=Noto+Serif+JP:wght@200..900&family=Noto+Sans+JP:wght@100..900&family=M+PLUS+1+Code:wght@100..700',
    families: {
      Fraunces: '"Noto Serif JP", serif',
      'Big Shoulders Display': '"Noto Sans JP", sans-serif',
      'Martian Mono': '"M PLUS 1 Code", "Noto Sans JP", monospace',
      'Inter Tight': '"Noto Sans JP", sans-serif',
    },
    upright: true,
  },
  {
    id: 'zh-Hans',
    label: '中文',
    css: GF + 'family=Noto+Serif+SC:wght@200..900&family=Noto+Sans+SC:wght@100..900',
    families: {
      Fraunces: '"Noto Serif SC", serif',
      'Big Shoulders Display': '"Noto Sans SC", sans-serif',
      'Martian Mono': '"Noto Sans SC", monospace',
      'Inter Tight': '"Noto Sans SC", sans-serif',
    },
    upright: true,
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

/** the viewer's lyric language (remembered), else English (a film with no clean cut can only show English) */
export function savedLang(): string {
  try {
    const s = localStorage.getItem(KEY);
    if (s && LANGS.some((l) => l.id === s)) return s;
  } catch {
    /* private mode */
  }
  return 'en';
}

export function saveLang(id: string) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* private mode */
  }
}

const sheets = new Map<string, Promise<void>>();
/** load a language's faces for the given text (only the unicode-range slices it needs are fetched) */
export function loadLangFonts(lang: Lang, text: string): Promise<void> {
  if (!lang.css || !lang.families) return Promise.resolve();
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
  const fams = new Set(Object.values(lang.families).map((f) => f.split(',')[0].trim()));
  return sheet.then(() => Promise.all([...fams].map((f) => document.fonts.load(`500 48px ${f}`, text).catch(() => []))).then(() => {}));
}
