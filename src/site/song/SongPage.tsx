import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { nextInShow, SONGS, songById, type Song } from '../../content/catalog.ts';
import { cleanFilm } from '../../i18n/films.ts';
import { langById, loadLangFonts } from '../../i18n/langs.ts';
import { songShare } from '../copy/site.ts';
import { songNote } from '../copy/songs/index.ts';
import { holdLang } from '../copy/i18n.ts';
import { SONG_PAGE } from '../copy/song-page.ts';
import { dawnAt, skyAt, songClock } from '../kit/night.ts';
import { keyboardOnControl, takesArrows } from '../kit/keys.ts';
import { Quietly } from '../kit/lazy.tsx';
import { scrollToTop, setPageMeta, useScrollDawn } from '../kit/page.ts';
import { whenSettled } from '../kit/settle.ts';
import { Sky } from '../kit/parts.tsx';
import { useLyricLang } from '../LangSwitch.tsx';
import type { PlayerHandle } from '../Player.tsx';
import { go, markWatched, restoringPlace, useWatched } from '../state.ts';
import { Analogy } from './Analogy.tsx';
import { createClock, useClock, useClockEffect, useMedia, useReducedMotion } from './clock.ts';
import { Doubts } from './Doubts.tsx';
import { useIdle, useStageFullscreen } from './fullscreen.ts';
import { GuideSheet } from './Guide.tsx';
import { Pause, Play, Up } from './icons.tsx';
import { Libretto } from './Libretto.tsx';
import { buildRows, clockOf, loadLines, loadTranslation, type Line, type Translation } from './lyrics.ts';
import { NextUp } from './NextUp.tsx';
import { loadNoteTr, useSongNote } from './notes.ts';
import { Stage } from './Stage.tsx';
import './song.css';

const T = SONG_PAGE;
// the evidence (it brings Backstage's exhibit list and the research library, the page's heaviest code) loads once
// the page has settled: it sits far down, after the libretto, and nothing above it waits for it
const Evidence = lazy(() => import('./Evidence.tsx').then((m) => ({ default: m.Evidence })));
const cls = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/**
 * The song page, "the programme note" (/song/<id>): one scrolling page per song under that song's hour of
 * the night, the sky warming toward the next song's hour as you read down.
 *   1. the stage (Stage.tsx): the film, its poster and title, house lights down on play
 *   2. the idea in one line, and why it matters
 *   3. the analogy, decoded (Analogy.tsx)
 *   4. the libretto, lit in step with the film, with footnotes (Libretto.tsx)
 *   5. not convinced? the doubts, each to the song that answers it (Doubts.tsx), and the guide (Guide.tsx)
 *   6. the evidence (Evidence.tsx)
 *   7. continue the night (NextUp.tsx)
 * Words: copy/song-page.ts, the song's note (copy/songs/<id>.ts; sections it feeds hide while it's unwritten; in
 * another language its translation, copy/lang/<lang>/songs/<id>.ts, via notes.ts), the catalog. Keys: space or K
 * plays and pauses, F is full screen, the arrows step five seconds.
 */
export function SongPage({ songId, seedTalk, ask: askParam }: { songId: string; seedTalk: { text: string; nonce: number } | null; ask?: string }) {
  const song: Song = songById(songId) ?? SONGS[0];
  const english = songNote(song.id);
  const next = nextInShow(song.id);
  const prev = SONGS.find((s) => s.n === song.n - 1);
  const page = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const player = useRef<PlayerHandle>(null);
  const clock = useMemo(createClock, [song.id]);
  const reduced = useReducedMotion();
  const watched = useWatched();

  // the sky: this song's hour at the top of the page, the next song's by the foot of it (dawn after the finale)
  const hour = songClock(song.id);
  const nextDawn = next ? dawnAt(songClock(next.id)) : 1;
  useScrollDawn(page, dawnAt(hour), nextDawn);
  // (at once when the reader is coming back to a place on the page, which may be below it)
  const [settled, setSettled] = useState(restoringPlace);
  useEffect(() => (settled ? undefined : whenSettled(() => setSettled(true))), []);

  // the film
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const playing = useClock(clock, (s) => s.playing);
  const { fs, toggle: toggleFs } = useStageFullscreen(frame);
  const { idle, wake } = useIdle(fs && playing);
  const [lang, setLang] = useLyricLang();
  // the programme note in the site's language (English until a song's translation exists); a language switch
  // waits for this song's note, so it changes with everything else
  const { note, translated, pending } = useSongNote(english, song.id, lang);
  useEffect(() => holdLang((l) => loadNoteTr(song.id, l)), [song.id]);
  // the tab's title and share text: the song's idea in one line (its programme note), as its static head says; in
  // a language its note isn't in yet, its logline. Again whenever the language changes
  const shareIdea = lang === 'en' || translated ? note?.idea : undefined;
  useEffect(() => { if (!pending) setPageMeta(songShare(song, shareIdea, SONGS.length)); }, [song.id, lang, shareIdea, pending]);
  const clean = useMemo(() => cleanFilm(song), [song.id]);

  // the words
  const [lines, setLines] = useState<Line[] | null>(null);
  const [linesErr, setLinesErr] = useState(false);
  const [tr, setTr] = useState<Translation | null>(null);
  useEffect(() => {
    let alive = true;
    loadLines(song.id).then((l) => alive && setLines(l)).catch(() => alive && setLinesErr(true));
    return () => { alive = false; };
  }, [song.id]);
  useEffect(() => {
    let alive = true;
    if (!lines || lang === 'en') { setTr(null); return; }
    loadTranslation(song.id, lang, lines).then((t) => {
      if (!alive) return;
      setTr(t);
      // the libretto sets its lines in the language's own serif (fetched only for the characters it uses)
      if (t) void loadLangFonts(langById(lang), [...t.lines.values()].map((l) => l.text).join('') + (t.title ?? ''));
    });
    return () => { alive = false; };
  }, [song.id, lines, lang]);
  const rows = useMemo(() => (lines ? buildRows(lines, note) : null), [lines, note]);
  const ticks = useMemo(() => (rows ?? []).filter((r) => r.sectionStart).map((r) => r.lines[0].t0).slice(1), [rows]);

  // where the stage is: off screen, a playing film docks (wide screens) or a play bar appears (phones)
  const slotOut = useStageOut(page);
  // the dock sits in the left column beside the text, so it needs the two-column layout (over 980 px wide)
  const canDock = useMedia('(min-width: 1000px) and (min-aspect-ratio: 1/1)');
  const docked = canDock && started && !ended && !fs && slotOut;
  const bar = !canDock && started && !ended && !fs && slotOut;
  // house lights down while the film plays on screen
  const dark = started && playing && !ended && !slotOut;
  useEffect(() => { document.body.classList.toggle('sp-dark', dark); }, [dark]);
  useEffect(() => () => document.body.classList.remove('sp-dark'), []);

  // seen: at the end, or nine tenths of the way through
  const seen = useRef(false);
  useClockEffect(clock, (s) => {
    if (!seen.current && s.duration > 30 && s.t / s.duration > 0.9) {
      seen.current = true;
      markWatched(song.id);
    }
  });

  const begin = () => {
    setStarted(true);
    setEnded(false);
  };
  const play = () => {
    if (ended) player.current?.seek(0);
    begin();
    player.current?.play();
  };
  const toggle = () => {
    if (!started || ended) return play();
    player.current?.toggle();
  };
  const toTop = () => scrollToTop(!reduced);
  /** play from a moment; `show` brings the film into view where it can't dock (phones) */
  const jump = (t: number, show = false) => {
    begin();
    player.current?.seek(t);
    player.current?.play();
    if (show && !canDock) toTop();
  };
  const onEnded = () => {
    setEnded(true);
    markWatched(song.id);
  };

  // the guide's sheet
  // the guide opens at once for a question handed over. The visitor's own words from our pages (The Argument's
  // seedTalk, a doubt, a chip) are sent; a question that came in a link (?ask=) only fills the text box, because a
  // link can be written by anyone: the visitor reads it and presses Send.
  type Handover = { text: string; nonce: number } | null;
  const [guide, setGuide] = useState<{ open: boolean; seed: Handover; prefill: Handover }>(() => ({
    open: !!seedTalk || !!askParam,
    seed: seedTalk,
    prefill: !seedTalk && askParam ? { text: askParam, nonce: Date.now() } : null,
  }));
  useEffect(() => {
    if (seedTalk) setGuide({ open: true, seed: seedTalk, prefill: null });
  }, [seedTalk?.nonce]);
  const ask = (text?: string) => {
    player.current?.pause();
    setGuide({ open: true, seed: text ? { text, nonce: Date.now() } : null, prefill: null });
  };

  // keys: space or K plays and pauses, F is full screen, the arrows step five seconds (never while typing). One
  // listener for the page's life; it reads the latest state through a ref.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  onKey.current = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !song.film) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable || el.closest('[role="dialog"]'))) return;
    if (e.key === 'k' || (e.key === ' ' && !keyboardOnControl(el))) {
      e.preventDefault();
      toggle();
      wake();
    } else if (e.key === 'f' || e.key === 'F') {
      toggleFs();
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && started && !takesArrows(el)) {
      e.preventDefault();
      player.current?.seek(clock.get().t + (e.key === 'ArrowLeft' ? -5 : 5));
    }
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => onKey.current(e);
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  // (while a translation is still on its way, nothing rather than English)
  const idea = note?.idea ?? (pending ? '' : song.claim);
  return (
    <main
      ref={page}
      id="main"
      className={cls('k-page sp', dark && 'is-dark', started && 'is-started', docked && 'is-docked', fs && 'is-fs')}
      aria-labelledby="sp-title"
      // the scrub bar runs from this song's hour to the next one's, in the night's colours
      style={{ '--dawn': dawnAt(hour), '--sp-sky-a': skyAt(dawnAt(hour)), '--sp-sky-b': skyAt(nextDawn) } as CSSProperties}
    >
      <Sky />
      <div className="sp-house" aria-hidden="true" />
      <Stage
        song={song}
        clock={clock}
        player={player}
        frame={frame}
        started={started}
        ended={ended}
        docked={docked}
        fs={fs}
        idle={idle}
        wake={wake}
        lang={lang}
        setLang={setLang}
        clean={clean}
        ticks={ticks}
        prev={prev}
        next={next}
        nextClock={next ? songClock(next.id) : undefined}
        onPlay={() => { toTop(); play(); }}
        onToggle={toggle}
        onToggleFs={toggleFs}
        onEnded={onEnded}
        onDoubts={() => document.getElementById('sp-doubts')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })}
        onBack={toTop}
      />

      <section className="sp-sec sp-idea" aria-labelledby="sp-idea-title">
        <h2 id="sp-idea-title" className="sp-idea-line"><span className="k-sr">{T.idea.label}: </span>{idea}</h2>
        {note?.why && <p className="sp-idea-why">{note.why}</p>}
      </section>

      <Analogy song={song} note={note} onJump={(t) => jump(t, true)} />

      <section className="sp-sec sp-lib" id="sp-libretto" aria-labelledby="sp-lib-title">
        <header className="sp-sec-head">
          <h2 id="sp-lib-title">{T.libretto.title}</h2>
          <p>{tr ? T.libretto.lineTranslated : T.libretto.line}</p>
          {!started && song.film && (
            <button type="button" className="k-btn k-btn-ghost k-btn-small sp-lib-play" onClick={() => jump(0)}>
              <Play size={13} />{T.libretto.playAlong}
            </button>
          )}
        </header>
        <div className="sp-sec-body">
          <Libretto rows={rows} tr={tr} clock={clock} started={started} playing={playing} onJump={(t) => jump(t)} error={linesErr} />
        </div>
      </section>

      <Doubts song={song} onAsk={ask} />
      {settled && <Quietly><Suspense fallback={null}><Evidence song={song} /></Suspense></Quietly>}
      <NextUp song={song} />

      {bar && <PlayBar title={song.title} clock={clock} playing={playing} onToggle={toggle} onBack={toTop} />}
      <GuideSheet
        open={guide.open}
        onClose={() => setGuide((g) => ({ ...g, open: false }))}
        song={song}
        seed={guide.seed}
        prefill={guide.prefill}
        watched={[...watched]}
        onPlay={(id) => { setGuide((g) => ({ ...g, open: false })); go({ view: 'theater', song: id }); }}
      />
    </main>
  );
}

/** true once the stage's screen has scrolled (mostly) out of view */
function useStageOut(page: React.RefObject<HTMLElement | null>) {
  const [out, setOut] = useState(false);
  useEffect(() => {
    const root = page.current;
    const slot = root?.querySelector('.sp-slot');
    if (!root || !slot) return;
    // the latest entry wins; out under a quarter shown, back in over 45% (so the screen's own growth can't flicker it)
    const io = new IntersectionObserver((es) => {
      const r = es[es.length - 1].intersectionRatio;
      setOut((o) => (o ? r < 0.45 : r < 0.25));
    }, { threshold: [0, 0.1, 0.25, 0.45, 0.7, 1] });
    io.observe(slot);
    return () => io.disconnect();
  }, [page]);
  return out;
}

/** the phone's play bar once the film has scrolled away: play or pause, where you are, back to the film */
function PlayBar({ title, clock, playing, onToggle, onBack }: { title: string; clock: ReturnType<typeof createClock>; playing: boolean; onToggle: () => void; onBack: () => void }) {
  const secs = useClock(clock, (s) => Math.floor(s.t));
  return (
    <div className="sp-playbar" role="region" aria-label={T.dock.label}>
      <button type="button" className="sp-pp" onClick={onToggle} aria-label={playing ? T.transport.pause : T.transport.play}>
        {playing ? <Pause size={14} /> : <Play size={14} />}
      </button>
      <span className="sp-playbar-t">{title}<span>{clockOf(secs)}</span></span>
      <button type="button" className="sp-dock-back" onClick={onBack}><Up size={12} />{T.dock.back}</button>
    </div>
  );
}
