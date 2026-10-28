import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SONG_PAGE } from '../copy/song-page.ts';
import { langById } from '../../i18n/langs.ts';
import { useClockEffect, useReducedMotion, type FilmClock } from './clock.ts';
import { Close, Play } from './icons.tsx';
import { clockOf, liveAt, type LiveState, type PlacedNote, type Row, type Translation, type Word } from './lyrics.ts';

const T = SONG_PAGE.libretto;
const cls = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/**
 * The libretto: the whole lyric sheet. While the film plays, the line being sung lights up word by word, kept in
 * step with the film's own clock (FilmClock: the <video>'s time on every frame), and the page follows it unless
 * you scroll away. Amber words carry footnotes (copy/songs/<id>.ts): tap one for what it means, where it comes
 * from in the book, and a way to jump the film to that moment. In Japanese or Chinese each line shows its
 * translation, lit unit by unit on the same clock, with the English beneath.
 */
export function Libretto({ rows, tr, clock, started, playing, onJump, scroller, error }: {
  rows: Row[] | null;
  tr: Translation | null;
  clock: FilmClock;
  started: boolean;
  playing: boolean;
  onJump: (t: number) => void;
  scroller: React.RefObject<HTMLElement | null>;
  error: boolean;
}) {
  const reduced = useReducedMotion();
  const [live, setLive] = useState<LiveState | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const sig = useRef('');
  const follow = useRef({ until: 0, visible: false });

  // the clock lights the sheet: re-render only when a row or word changes
  useClockEffect(clock, (s) => {
    if (!rows) return;
    const l = liveAt(rows, s.t, tr, started);
    if (l.sig === sig.current) return;
    sig.current = l.sig;
    setLive(l);
  });
  useEffect(() => { sig.current = ''; }, [rows, tr, started]);

  // follow the song: keep the line being sung in the reading band, unless the reader has just scrolled
  useEffect(() => {
    const sc = scroller.current;
    if (!sc) return;
    const hold = () => { follow.current.until = performance.now() + 4500; };
    const keys = (e: KeyboardEvent) => { if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) hold(); };
    sc.addEventListener('wheel', hold, { passive: true });
    sc.addEventListener('touchmove', hold, { passive: true });
    addEventListener('keydown', keys);
    const io = new IntersectionObserver((es) => { follow.current.visible = es[es.length - 1].isIntersecting; }, { root: sc });
    if (list.current) io.observe(list.current);
    return () => {
      sc.removeEventListener('wheel', hold);
      sc.removeEventListener('touchmove', hold);
      removeEventListener('keydown', keys);
      io.disconnect();
    };
  }, [scroller, rows]);
  const current = live?.current ?? -1;
  useEffect(() => {
    const sc = scroller.current;
    if (!playing || current < 0 || !sc || !follow.current.visible || performance.now() < follow.current.until) return;
    const row = list.current?.querySelector<HTMLElement>(`[data-row="${current}"]`);
    if (!row) return;
    const top = row.getBoundingClientRect().top - sc.getBoundingClientRect().top;
    const h = sc.clientHeight;
    if (top > h * 0.18 && top < h * 0.64) return;
    sc.scrollBy({ top: top - h * 0.36, behavior: reduced ? 'auto' : 'smooth' });
  }, [current, playing, reduced, scroller]);

  // Esc closes an open footnote
  useEffect(() => {
    if (open == null) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const btn = list.current?.querySelector<HTMLElement>(`[data-fn="${open}"]`);
      setOpen(null);
      btn?.focus();
    };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [open]);

  if (error) return <p className="lb-status">{T.failed}</p>;
  if (!rows) return <p className="lb-status" role="status">{T.loading}</p>;
  const lang = tr ? langById(tr.lang).id : 'en';
  return (
    <ol ref={list} className={cls('lb', started && 'is-live', tr && 'is-tr')} aria-label={SONG_PAGE.libretto.title}>
      {rows.map((r, i) => (
        <RowView
          key={r.key}
          i={i}
          row={r}
          status={live ? live.status[i] : 0}
          lit={live && live.status[i] === 1 ? live.lit[i] : 0}
          litU={live && live.status[i] === 1 ? live.litU[i] : 0}
          inst={live && live.status[i] === 1 ? live.inst[i] : 0}
          tr={tr}
          lang={lang}
          open={r.notes.some((n) => n.n === open) ? open : null}
          setOpen={setOpen}
          onJump={onJump}
        />
      ))}
    </ol>
  );
}

type RowProps = {
  i: number;
  row: Row;
  status: number;
  lit: number;
  litU: number;
  inst: number;
  tr: Translation | null;
  lang: string;
  open: number | null;
  setOpen: (n: number | null) => void;
  onJump: (t: number) => void;
};

const RowView = memo(function RowView({ i, row, status, lit, litU, inst, tr, lang, open, setOpen, onJump }: RowProps) {
  const line = row.lines[Math.min(inst, row.lines.length - 1)];
  const trLine = tr?.lines.get(line.index) ?? tr?.lines.get(row.lines[0].index);
  const t0 = row.lines[0].t0;
  const note = open != null ? row.notes.find((n) => n.n === open) : undefined;
  return (
    <li
      className={cls('lb-row', `v-${row.voice}`, status === 1 && 'is-now', status === 2 && 'is-sung', row.sectionStart && 'is-start', note && 'has-open')}
      data-row={i}
      // while sung: which timing.json line is singing and how many of its words are lit (the sync checks read these)
      data-line={status === 1 ? line.index : undefined}
      data-lit={status === 1 ? lit : undefined}
    >
      {row.sectionStart && (
        <button type="button" className="lb-time" onClick={() => onJump(t0)} aria-label={T.sectionAt(clockOf(t0))}>{clockOf(t0)}</button>
      )}
      {row.speaker && <span className="lb-speaker">{row.speaker}</span>}
      {trLine && (
        <span className="lb-tr" lang={lang}>
          <Tokens words={trLine.units} lit={status === 1 ? litU : 0} />
        </span>
      )}
      <span className={cls('lb-en', trLine && 'is-under')} lang={trLine ? 'en' : undefined}>
        <Tokens words={row.lines[0].words} lit={status === 1 ? lit : 0} notes={row.notes} open={open} setOpen={setOpen} />
        {row.lines.length > 1 && <span className="lb-x" aria-label={T.timesLabel(row.lines.length)}>{T.times(row.lines.length)}</span>}
      </span>
      {note && <NoteCard note={note} at={rowNoteTime(row, note)} onJump={onJump} onClose={() => setOpen(null)} />}
    </li>
  );
});

/** the time a footnote's line is sung (its own instance in a folded row) */
function rowNoteTime(row: Row, n: PlacedNote) {
  return row.lines.find((l) => l.index === n.line)?.t0 ?? row.lines[0].t0;
}

/** a line's words (or a translation's units), each lit from its sung onset; footnoted words marked amber */
function Tokens({ words, lit, sep = ' ', notes = [], open, setOpen }: { words: Word[]; lit: number; sep?: string; notes?: PlacedNote[]; open?: number | null; setOpen?: (n: number | null) => void }) {
  const out: ReactNode[] = [];
  let k = 0;
  const word = (j: number) => (
    <span key={j} className={cls('w', j < lit && 'on', j === lit - 1 && 'cur')}>{words[j].text}</span>
  );
  while (k < words.length) {
    const n = notes.find((x) => x.first === k);
    if (n && setOpen) {
      const inner: ReactNode[] = [];
      for (let j = n.first; j < n.last; j++) {
        inner.push(word(j));
        inner.push(sep);
      }
      out.push(
        <span key={`m${k}`} className="lb-mark">
          {inner}
          {/* the marker stays with the last word: a line never wraps between them */}
          <span className="lb-tail">{word(n.last)}<button
            type="button"
            className="lb-fn"
            data-fn={n.n}
            aria-expanded={open === n.n}
            aria-label={`${T.note(n.n)}: ${n.note.words}`}
            onClick={(e) => { e.stopPropagation(); setOpen(open === n.n ? null : n.n); }}
          >{n.n}</button></span>
        </span>,
      );
      k = n.last + 1;
    } else {
      out.push(word(k));
      k++;
    }
    if (k < words.length) out.push(sep);
  }
  return <>{out}</>;
}

/**
 * Where a footnote comes from. Notes on events after the book say so in their `book` field ("After the book: a 2026
 * event", "After the book; Chapter 3 has the earlier case"): that phrase becomes the label, instead of "From the book".
 */
function BookLine({ book }: { book: string }) {
  const after = /^((?:after|outside|not in) the book)\s*[:;,.]?\s*(.*)$/i.exec(book);
  const label = after ? after[1].charAt(0).toUpperCase() + after[1].slice(1) : T.fromBook;
  const rest = after ? after[2].charAt(0).toUpperCase() + after[2].slice(1) : book;
  return <p className={cls('lb-card-book', after && 'is-after')}><span>{label}</span>{rest}</p>;
}

function NoteCard({ note, at, onJump, onClose }: { note: PlacedNote; at: number; onJump: (t: number) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, [note.n]);
  return (
    <div ref={box} className="lb-card" role="note" tabIndex={-1} aria-label={T.note(note.n)}>
      <span className="lb-card-n" aria-hidden="true">{note.n}</span>
      <p className="lb-card-gloss">{note.note.gloss}</p>
      <BookLine book={note.note.book} />
      <div className="lb-card-actions">
        <button type="button" className="k-btn k-btn-ghost k-btn-small" onClick={() => onJump(Math.max(0, at - 0.6))}>
          <Play size={13} />{T.jump}<span className="lb-card-at">{clockOf(at)}</span>
        </button>
        <button type="button" className="lb-card-x" onClick={onClose} aria-label={T.close}><Close /></button>
      </div>
    </div>
  );
}
