import { useEffect, useState } from 'react';

/** a song's title in a lyric language (public/lyrics/<lang>/<song>.json), or null for English or while loading */
export function useLyricTitle(song: string, lang: string, on: boolean): string | null {
  const [title, setTitle] = useState<string | null>(null);
  useEffect(() => {
    setTitle(null);
    if (!on || lang === 'en') return;
    let alive = true;
    fetch(`/lyrics/${lang}/${song}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((f: { title?: string } | null) => alive && setTitle(f?.title || null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [song, lang, on]);
  return title;
}
import { LANGS, savedLang, saveLang } from '../i18n/langs.ts';

/** the viewer's read-along language, remembered across visits (localStorage) */
export function useLyricLang(): [string, (id: string) => void] {
  const [lang, setLang] = useState(savedLang);
  return [
    lang,
    (id: string) => {
      saveLang(id);
      setLang(id);
    },
  ];
}

/** EN / 日本語 / 中文: the read-along lyrics' language. Other languages need the song's clean cut (`available`). */
export function LangSwitch(p: { value: string; onChange: (id: string) => void; available: boolean }) {
  return (
    <div className="langs" role="radiogroup" aria-label="Lyrics language">
      {LANGS.map((l) => {
        const off = l.id !== 'en' && !p.available;
        return (
          <button
            key={l.id}
            lang={l.id}
            role="radio"
            aria-checked={p.value === l.id}
            className={p.value === l.id && !off ? 'on' : ''}
            disabled={off}
            title={off ? 'Not yet for this song' : undefined}
            onClick={(e) => {
              e.stopPropagation();
              p.onChange(l.id);
            }}
          >
            {l.label}
          </button>
        );
      })}
    </div>
  );
}
