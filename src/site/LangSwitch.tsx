import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { currentLang, langNotices, LANGS, langById, onLangChange } from '../i18n/langs.ts';
import { chooseLang } from './copy/i18n.ts';
import { LANG_UI } from './copy/nav.ts';
import './i18n.css';

/** the site's language (src/i18n/langs.ts), re-rendering when it changes */
export function useLang(): string {
  // the snapshot is the count of announcements, not the language: when the starting language's words arrive after
  // the first paint (startLang gave up waiting), the language is the same but every page must re-render in it
  useSyncExternalStore(onLangChange, langNotices, () => 0);
  return currentLang();
}

/** the read-along's language and its setter: the site's language (one choice for everything) */
export function useLyricLang(): [string, (id: string) => void] {
  return [useLang(), (id: string) => void chooseLang(id)];
}

/** EN / 日本語 / 中文 as a row of pills (a song's stage, the phone menu). On a song's stage, the other languages
 * need the song's clean cut (`available`). */
export function LangSwitch(p: { value: string; onChange: (id: string) => void; available: boolean; label?: string }) {
  return (
    <div className="langs" role="radiogroup" aria-label={p.label ?? LANG_UI.lyrics}>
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
            title={off ? LANG_UI.notYet : undefined}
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

/** the site's language as one small button that opens the choice (the header, the Show's controls) */
export function LangMenu({ up = false, className = '' }: { up?: boolean; className?: string }) {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        box.current?.querySelector<HTMLButtonElement>('.lang-btn')?.focus();
      }
    };
    addEventListener('pointerdown', away, true);
    addEventListener('keydown', key, true);
    box.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    return () => {
      removeEventListener('pointerdown', away, true);
      removeEventListener('keydown', key, true);
    };
  }, [open]);
  return (
    <div ref={box} className={'lang-menu' + (up ? ' up' : '') + (open ? ' open' : '') + (className ? ' ' + className : '')} onPointerUp={(e) => e.stopPropagation()}>
      <button type="button" className="lang-btn" aria-haspopup="true" aria-expanded={open} aria-label={`${LANG_UI.label}: ${langById(lang).label}`} title={LANG_UI.label} onClick={(e) => (e.stopPropagation(), setOpen((o) => !o))}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="8.6" />
          <path d="M3.6 12h16.8M12 3.4c2.4 2.4 3.6 5.3 3.6 8.6s-1.2 6.2-3.6 8.6c-2.4-2.4-3.6-5.3-3.6-8.6S9.6 5.8 12 3.4z" />
        </svg>
        <span lang={lang}>{langById(lang).label}</span>
      </button>
      {open && (
        <div className="lang-list" role="menu" aria-label={LANG_UI.label}>
          {LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              role="menuitemradio"
              lang={l.id}
              aria-checked={l.id === lang}
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                void chooseLang(l.id);
              }}
            >
              {l.name ?? l.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
