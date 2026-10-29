import { useEffect, useRef, useState } from 'react';
import type { Song } from '../../content/catalog.ts';
import { SONG_PAGE } from '../copy/song-page.ts';
import { Talk } from '../Talk.tsx';
import { Close } from './icons.tsx';

const T = SONG_PAGE.guide;

/**
 * Ask the guide: the conversation (Talk) as a sheet over the page, from the right on a desktop and from the
 * bottom on a phone. It says what it is (an AI guide that answers with the book's best case), offers the song's
 * doubts as starters, and keeps the conversation when it closes. A modal dialog: focus stays inside, Esc and the
 * backdrop close it, and focus goes back to whatever opened it.
 */
export function GuideSheet({ open, onClose, song, seed, prefill, watched, onPlay }: {
  open: boolean;
  onClose: () => void;
  song: Song;
  /** sent at once: the visitor's own action on our page */
  seed: { text: string; nonce: number } | null;
  /** only put in the text box (a question that came in a link) */
  prefill?: { text: string; nonce: number } | null;
  watched: string[];
  onPlay: (id: string) => void;
}) {
  // rendered from the first open on (in the same commit, so focus can move in at once), and kept after it closes
  // so the conversation survives
  const [kept, setKept] = useState(open);
  if (open && !kept) setKept(true);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    const el = box.current;
    // the text box takes focus unless a question is already on its way
    requestAnimationFrame(() => {
      const target = seed ? el?.querySelector<HTMLElement>('.sp-sheet-close') : el?.querySelector<HTMLElement>('textarea');
      target?.focus({ preventScroll: true });
    });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !el) return;
      const f = [...el.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), textarea, input')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    addEventListener('keydown', key);
    return () => {
      removeEventListener('keydown', key);
      // back to what opened it; a send button that has since gone disabled (its box emptied) hands over to its box
      const o = opener.current as HTMLElement | null;
      const to = o?.isConnected && !o.matches(':disabled') ? o : o?.closest('form')?.querySelector<HTMLElement>('input, textarea');
      to?.focus?.({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  if (!kept && !open) return null;
  return (
    <div className={`sp-sheet-wrap${open ? ' is-open' : ''}`} hidden={!open}>
      <div className="sp-sheet-backdrop" onClick={onClose} />
      <div ref={box} className="sp-sheet" role="dialog" aria-modal="true" aria-labelledby="sp-sheet-title" aria-describedby="sp-sheet-line">
        <header className="sp-sheet-head">
          <div>
            <h2 id="sp-sheet-title">{T.title}</h2>
            <p id="sp-sheet-line">{T.line}</p>
          </div>
          <button type="button" className="sp-sheet-close" onClick={onClose}>{T.close}<Close size={12} /></button>
        </header>
        <Talk songId={song.id} watched={watched} seed={seed} prefill={prefill} onPlay={onPlay} starters={song.exits.map((e) => e.label)} inputId="sp-guide-text" />
      </div>
    </div>
  );
}
