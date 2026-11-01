import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import './show.css';
import { songById } from '../content/catalog.ts';
import { PAGES, pageTitle, SITE } from './copy/site.ts';
import { PLAYER, showTitle } from './copy/show.ts';
import { LangMenu, useLang } from './LangSwitch.tsx';
import { dragSeek } from './drag-seek.ts';
import { dawnAt, itemClock, nightPos, skyAt } from './kit/night.ts';
import { setPageMeta } from './kit/page.ts';
import { Sky } from './kit/parts.tsx';
import { ShowLobby } from './ShowLobby.tsx';
import type { PlayerHandle } from './Player.tsx';
import { AfterCard, BlockedCard, EndCard, ResumeCard, SideChips } from './ShowCards.tsx';
import { ModeSwitch, ShowChapters } from './ShowChapters.tsx';
import {
  cursorKey,
  DIP_MS,
  estSeconds,
  fmt,
  indexOfItem,
  itemInfo,
  ORDER,
  pad2,
  PRELOAD_S,
  readPos,
  sceneTitle,
  sideLabel,
  SIDES_LEAD_S,
  useScripts,
  writePos,
  type Cursor,
  type SavedPos,
} from './ShowData.tsx';
import { ShowSlot, type Mode, type SlotState } from './ShowSlot.tsx';
import { go, markWatched, rememberRoute, routeAt } from './state.ts';

/**
 * /show — the whole musical as one continuous film: the overture, then each
 * song led in by its book scene, the intermission, the curtain call.
 *
 *   song   → the catalog film (FilmPlayer: HLS, 16:9 or 9:16 by the frame)
 *   scene  → its film when rendered (subtitles over it); until then a radio
 *            play: the voiced audio with read-along subtitles; unvoiced → a
 *            title card for a few seconds
 *   break  → the intermission card (Watch: moves on; Play along: a lobby)
 *
 * Hand-offs dip to black for DIP_MS; the next item mounts hidden PRELOAD_S
 * before the current one ends so its media is already buffered. The position
 * is kept in localStorage and offered back as "Resume".
 *
 * Keys: space play/pause · ←/→ 5 s · shift+←/→ previous/next item · c subtitles · f full screen
 */
const CC_KEY = 'iabied.show.cc';
/**
 * films whose last frame is the next item's first: the hand-off has no dip to black (the overture's camera lands on the
 * prologue's frame 0, its cast settled into the prologue's opening pose, the prologue's room tone already playing)
 */
const SEAMLESS_INTO: Record<string, string> = { 'book-00': 'book-01' };
const seamlessOut = (c: Cursor) => !c.side && SEAMLESS_INTO[ORDER[c.idx]?.id] !== undefined && SEAMLESS_INTO[ORDER[c.idx].id] === ORDER[c.idx + 1]?.id;
const readCc = () => {
  try {
    return localStorage.getItem(CC_KEY) !== '0';
  } catch {
    return true;
  }
};

export function ShowView({ item, mode: mode0 }: { item?: string; mode: Mode }) {
  const scripts = useScripts();
  const init = useMemo(() => {
    const saved = readPos();
    const deep = item ? indexOfItem(item) : -1;
    if (deep >= 0) return { idx: deep, offer: saved && saved.id === ORDER[deep].id && saved.t > 5 ? saved : null };
    if (saved) {
      const si = indexOfItem(saved.id);
      if (si > 0 || saved.t > 10) return { idx: si, offer: saved };
    }
    return { idx: 0, offer: null as SavedPos | null };
  }, []);

  const [mode, setModeS] = useState<Mode>(mode0);
  /** the lobby: /show without an item opens on it; a deep link to an item starts that item */
  const [lobby, setLobby] = useState(() => !item);
  const [cc, setCcS] = useState(readCc);
  const [cursor, setCursor] = useState<Cursor>({ idx: init.idx });
  const [offer, setOffer] = useState<SavedPos | null>(init.offer);
  const [intent, setIntent] = useState(!init.offer);
  const [ps, setPs] = useState<SlotState | null>(null);
  const [dip, setDip] = useState(true);
  const [preload, setPreload] = useState<number | null>(null);
  const [after, setAfter] = useState<number | null>(null);
  const [sideFrom, setSideFrom] = useState<'scene' | 'after' | null>(null);
  const [asked, setAsked] = useState<Set<string>>(() => new Set());
  const [ended, setEnded] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [durs, setDurs] = useState<Record<string, number>>({});
  const handles = useRef(new Map<string, PlayerHandle>());
  const root = useRef<HTMLElement>(null);
  const activeKey = cursorKey(cursor);
  const S = useRef({ cursor, mode, after, sideFrom, asked, scripts, ps, activeKey, offer, ended, lobby });
  S.current = { cursor, mode, after, sideFrom, asked, scripts, ps, activeKey, offer, ended, lobby };
  const seekOnReady = useRef(init.offer ? { key: cursorKey({ idx: init.idx }), t: init.offer.t } : null);
  const revealKey = useRef<string | null>(activeKey);
  const lastSave = useRef(0);
  const failed = useRef<string | null>(null);
  /** the item whose dip to black began before it ended (so the hand-off is instant) */
  const predip = useRef<string | null>(null);
  /** preloaded slots to cue before they start (a song picks up on the vamp's downbeat) */
  const cue = useRef(new Map<string, number>());

  const setCc = (f: (x: boolean) => boolean) =>
    setCcS((x) => {
      const v = f(x);
      try {
        localStorage.setItem(CC_KEY, v ? '1' : '0');
      } catch {
        /* private mode */
      }
      return v;
    });

  // ---------------------------------------------------------------- moving through the show
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const transition = (next: Cursor | 'end', o: { after?: boolean; now?: boolean; seamless?: boolean } = {}) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    predip.current = null;
    // (a seamless hand-off has no dip: the next film opens on the frame this one ended on)
    if (!o.seamless) setDip(true);
    const swap = () => {
      if (next === 'end') {
        setEnded(true);
        setIntent(false);
        writePos(null);
        setDip(false);
        return;
      }
      setEnded(false);
      setAfter(o.after ? next.idx : null);
      setOffer(null);
      seekOnReady.current = null;
      setPs(null);
      setIntent(true);
      if (!next.side) setSideFrom(null);
      setPreload((p) => (p === next.idx + 1 ? p : null));
      setCursor(next);
      failed.current = null;
      revealKey.current = cursorKey(next);
      later(() => setDip(false), 1500);
    };
    // already black (the dip began in the item's last moments): hand off at once, no gap in the music
    if (o.now) swap();
    else later(swap, DIP_MS / 2);
  };
  const advance = (now = false) => {
    const n = S.current.cursor.idx + 1;
    const seamless = seamlessOut(S.current.cursor);
    transition(n < ORDER.length ? { idx: n } : 'end', { now: now || seamless, seamless });
  };
  /** will the active item's end move straight on (rather than stop on the play-along card)? */
  const movesOn = () => {
    const st = S.current;
    const it = ORDER[st.cursor.idx];
    if (st.mode !== 'play') return true;
    if (st.cursor.side) return st.sideFrom === 'scene' || !sidesLeft(st.cursor.idx).length;
    return !(it.kind === 'scene' && sidesLeft(st.cursor.idx).length);
  };
  const sidesLeft = (idx: number) => {
    const it = ORDER[idx];
    if (it?.kind !== 'scene') return [];
    return (S.current.scripts.get(it.id)?.sides ?? []).filter((s) => !S.current.asked.has(`${it.id}~${s.id}`));
  };
  const askSide = (sideId: string, from: 'scene' | 'after') => {
    const c = S.current.cursor;
    setAsked((a) => new Set(a).add(`${ORDER[c.idx].id}~${sideId}`));
    setSideFrom(from);
    transition({ idx: c.idx, side: sideId });
  };

  const onEnded = useCallback((key: string) => {
    const st = S.current;
    if (key !== st.activeKey) return;
    const now = predip.current === key;
    const c = st.cursor;
    const it = ORDER[c.idx];
    if (c.side) {
      if (st.sideFrom === 'scene') transition({ idx: c.idx }, { now });
      else if (st.mode === 'play' && sidesLeft(c.idx).length) transition({ idx: c.idx }, { after: true, now });
      else advance(now);
      return;
    }
    if (it.kind === 'song') markWatched(it.id);
    if (st.mode === 'play' && it.kind === 'scene' && sidesLeft(c.idx).length) {
      setAfter(c.idx);
      return;
    }
    advance(now);
  }, []);

  const onState = useCallback((key: string, s: SlotState) => {
    const st = S.current;
    const q = cue.current.get(key);
    if (q != null && s.ready) {
      cue.current.delete(key);
      handles.current.get(key)?.seek(q);
    }
    if (key !== st.activeKey) return;
    // the transport only needs to move when it would show (the slots animate their own words)
    setPs((p) =>
      p && p.kind === s.kind && p.playing === s.playing && p.ready === s.ready && p.blocked === s.blocked && p.duration === s.duration && p.sections.length === s.sections.length && Math.abs(p.t - s.t) < Math.max(0.04, p.duration / 2500)
        ? p
        : s,
    );
    if (revealKey.current === key && s.ready) {
      revealKey.current = null;
      setDip(false);
    }
    const sk = seekOnReady.current;
    if (sk && sk.key === key && s.ready) {
      seekOnReady.current = null;
      handles.current.get(key)?.seek(sk.t);
      return;
    }
    const c = st.cursor;
    const id = ORDER[c.idx].id;
    const nextIt = ORDER[c.idx + 1];
    if (s.ready && nextIt && (s.duration <= 0 || !Number.isFinite(s.duration) || s.duration - s.t <= PRELOAD_S)) {
      setPreload((p) => {
        if (p === c.idx + 1) return p;
        // the scene's underscore vamps into this song: cue its film on the first downbeat
        if (s.handoff && nextIt.kind === 'song' && nextIt.id === s.handoff.song && s.handoff.at > 0) cue.current.set(cursorKey({ idx: c.idx + 1 }), s.handoff.at);
        return c.idx + 1;
      });
    }
    // dip to black in the item's last moments, so the next one starts the instant this one ends
    const tail = s.duration > 0 && Number.isFinite(s.duration) ? s.duration - s.t : Infinity;
    if (predip.current !== key && s.playing && tail <= DIP_MS / 2000 + 0.02 && movesOn() && !seamlessOut(c)) {
      predip.current = key;
      setDip(true);
    } else if (predip.current === key && tail > DIP_MS / 2000 + 0.25) {
      predip.current = null;
      setDip(false);
    }
    if (s.kind === 'radio' && !c.side && s.duration > 0) setDurs((d) => (d[id] === Math.round(s.duration) ? d : { ...d, [id]: Math.round(s.duration) }));
    const now = performance.now();
    if (!c.side && !st.offer && !st.ended && s.ready && now - lastSave.current > 2000) {
      lastSave.current = now;
      writePos({ id, t: s.t, at: Date.now() });
    }
  }, []);

  const onFail = useCallback((key: string) => {
    if (key !== S.current.activeKey || failed.current === key) return;
    failed.current = key;
    const info = itemInfo(ORDER[S.current.cursor.idx], S.current.scripts, S.current.cursor.side);
    setToast(PLAYER.failed(info.title));
    later(() => setToast(null), 4200);
    // skip it (a failed song doesn't count as watched)
    later(() => {
      if (S.current.activeKey !== key) return;
      if (S.current.cursor.side) onEnded(key);
      else advance();
    }, 2200);
  }, []);

  const setHandle = useCallback((key: string, h: PlayerHandle | null) => {
    if (h) handles.current.set(key, h);
    else handles.current.delete(key);
  }, []);

  const handle = () => handles.current.get(S.current.activeKey);
  /** leave the lobby: resume a saved place, or start the overture (play() inside the click, for phones' autoplay rules) */
  const takeSeat = () => {
    setLobby(false);
    if (S.current.offer) return resume();
    handle()?.play();
    setIntent(true);
  };
  const toggle = () => {
    const st = S.current;
    if (st.lobby) return takeSeat();
    if (st.ended) return;
    if (st.offer) return resume();
    if (st.after != null) return advance();
    if (st.ps?.playing) {
      handle()?.pause();
      setIntent(false);
    } else {
      handle()?.play();
      setIntent(true);
    }
  };
  const resume = () => {
    // not loaded yet: the seek waits for the media (onState applies it), the play starts now
    const sk = seekOnReady.current;
    if (sk && S.current.ps?.ready) {
      handle()?.seek(sk.t);
      seekOnReady.current = null;
    }
    handle()?.play();
    setIntent(true);
    setOffer(null);
  };
  const seekBy = (dt: number) => {
    const p = S.current.ps;
    if (p && p.duration > 0 && Number.isFinite(p.duration)) handle()?.seek(Math.max(0, Math.min(p.duration - 0.05, p.t + dt)));
  };
  const prev = () => {
    const st = S.current;
    if (st.cursor.side) return onEnded(st.activeKey);
    if (st.ps && st.ps.t > 4 && st.ps.kind !== 'card') return handle()?.seek(0);
    transition({ idx: Math.max(0, st.cursor.idx - 1) });
  };
  const next = () => {
    const st = S.current;
    if (st.ended) return;
    if (st.cursor.side) return onEnded(st.activeKey);
    advance();
  };
  const jump = (idx: number) => {
    setDrawer(false);
    setLobby(false);
    transition({ idx });
  };
  const setMode = (m: Mode) => {
    setModeS(m);
    if (m === 'watch' && S.current.after != null) advance();
  };

  // ---------------------------------------------------------------- the address: deep links in, the current item out
  useEffect(() => {
    if (cursor.side) return;
    rememberRoute({ view: 'show', item: lobby ? undefined : ORDER[cursor.idx].id, mode });
  }, [cursor.idx, cursor.side, mode, lobby]);
  // the tab names what's on stage (in the site's language)
  const lang = useLang();
  useEffect(() => {
    const it = ORDER[cursor.idx];
    const what = lobby ? undefined : it.kind === 'song' ? songById(it.id)?.title : it.kind === 'break' ? PLAYER.intermission : sceneTitle(it.id, it.title);
    setPageMeta({ title: pageTitle(showTitle(what)), description: PAGES.show.description });
  }, [cursor.idx, lobby, lang]);
  useEffect(() => {
    const on = () => {
      const r = routeAt();
      if (r.view !== 'show') return;
      const m = /\/(play|watch)(\/|$)/.exec(location.pathname + location.hash);
      if (m) setModeS(m[1] as Mode);
      if (r.item) {
        setLobby(false);
        const i = indexOfItem(r.item);
        if (i >= 0 && (i !== S.current.cursor.idx || S.current.cursor.side)) transition({ idx: i });
      }
    };
    addEventListener('routechange', on);
    return () => removeEventListener('routechange', on);
  }, []);

  // ---------------------------------------------------------------- chrome: hides while playing, back on pointer or key
  const calm = !!ps?.playing && !drawer && after == null && !offer && !ended && !lobby;
  const calmRef = useRef(calm);
  calmRef.current = calm;
  const [idle, setIdle] = useState(false);
  const idleT = useRef(0);
  const wake = () => {
    setIdle(false);
    clearTimeout(idleT.current);
    idleT.current = window.setTimeout(() => calmRef.current && !keyboardInChrome() && setIdle(true), 2800);
  };
  useEffect(() => {
    if (calm) wake();
    else {
      clearTimeout(idleT.current);
      setIdle(false);
    }
  }, [calm]);
  const hidden = calm && idle;

  // ---------------------------------------------------------------- full screen (iPhone: the film's own full screen)
  const [fsReal, setFsReal] = useState(false);
  const [fsPseudo, setFsPseudo] = useState(false);
  useEffect(() => {
    const on = () => setFsReal(!!root.current && document.fullscreenElement === root.current);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const toggleFs = () => {
    if (fsReal || fsPseudo) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      setFsPseudo(false);
      return;
    }
    const el = root.current;
    if (el?.requestFullscreen && document.fullscreenEnabled) {
      void el.requestFullscreen().catch(() => setFsPseudo(true));
      // some webviews accept the request without going full screen: fill the window instead
      window.setTimeout(() => document.fullscreenElement !== el && setFsPseudo(true), 400);
      return;
    }
    if (S.current.ps?.kind === 'film' && handle()?.nativeFullscreen) return handle()!.nativeFullscreen!();
    setFsPseudo(true);
  };

  useEffect(() => {
    const b = document.body.classList;
    b.add('show-on');
    return () => b.remove('show-on', 'show-idle', 'show-fs');
  }, []);
  useEffect(() => {
    document.body.classList.toggle('show-idle', hidden);
  }, [hidden]);
  useEffect(() => {
    document.body.classList.toggle('show-fs', fsPseudo);
  }, [fsPseudo]);

  // ---------------------------------------------------------------- keyboard
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // keys on the programme's own controls are theirs (Space and Enter pick an item); so are the lobby's; elsewhere
    // space takes the seat
    if (el?.closest('.chapters') && e.key !== 'Escape') return;
    if (S.current.lobby && el?.closest('.house button, .house input') && e.key !== 'Escape') return;
    wake();
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault();
      toggle();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (e.shiftKey) prev();
      else seekBy(-5);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (e.shiftKey) next();
      else seekBy(5);
    } else if (e.key === 'c' || e.key === 'C') setCc((x) => !x);
    else if (e.key === 'f') toggleFs();
    else if (e.key === 'Escape') {
      setDrawer(false);
      setFsPseudo(false);
    }
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    addEventListener('keydown', on);
    const save = () => {
      const st = S.current;
      if (st.ps && !st.cursor.side && !st.offer && !st.ended) writePos({ id: ORDER[st.cursor.idx].id, t: st.ps.t, at: Date.now() });
    };
    addEventListener('pagehide', save);
    return () => {
      removeEventListener('keydown', on);
      removeEventListener('pagehide', save);
      save();
      timers.current.forEach(clearTimeout);
    };
  }, []);

  // ---------------------------------------------------------------- what's mounted
  const slots: Cursor[] = [cursor];
  if (cursor.side) slots.push({ idx: cursor.idx });
  if (preload != null && preload !== cursor.idx) slots.push({ idx: preload });
  slots.sort((a, b) => a.idx - b.idx || (a.side ? 1 : 0) - (b.side ? 1 : 0));

  const info = itemInfo(ORDER[cursor.idx], scripts, cursor.side);
  const it = ORDER[cursor.idx];
  const left = ps && ps.duration > 0 && Number.isFinite(ps.duration) ? ps.duration - ps.t : Infinity;
  const chips = mode === 'play' && !cursor.side && after == null && it.kind === 'scene' && !!ps && ps.kind !== 'card' && left <= SIDES_LEAD_S ? sidesLeft(cursor.idx) : [];
  const nextIt = ORDER[cursor.idx + 1];
  const place = lobby && offer ? (() => {
    const i = indexOfItem(offer.id), at = ORDER[i];
    const what = at.kind === 'song' ? PLAYER.placeSong(pad2(songById(at.id)?.n ?? 0), songById(at.id)?.title ?? '') : at.kind === 'break' ? PLAYER.placeBreak : sceneTitle(at.id, itemInfo(at, scripts).title);
    return { what, clock: itemClock(at), idx: i };
  })() : null;
  const nextLabel = !nextIt ? PLAYER.nextCurtain : nextIt.kind === 'song' ? PLAYER.nextSong(itemInfo(nextIt, scripts).title) : PLAYER.nextScene(itemInfo(nextIt, scripts).title);

  const stageTap = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a, input, textarea')) return;
    if (e.pointerType === 'mouse') {
      if (e.button === 0) toggle();
    } else if (hidden) wake();
    else if (calm) setIdle(true);
    else wake();
  };

  return (
    <main
      ref={root}
      id="main"
      className={'show' + (hidden ? ' idle' : '') + (fsReal || fsPseudo ? ' fs' : '') + (ps?.kind === 'film' ? ' on-film' : '') + (lobby ? ' in-lobby' : '')}
      style={{ '--dawn': ended ? 1 : dawnAt(itemClock(it)) } as CSSProperties}
      onPointerMove={(e) => e.pointerType === 'mouse' && wake()}
    >
      <Sky />
      <div className="show-stage" onPointerUp={stageTap} onDoubleClick={toggleFs}>
        {slots.map((c) => {
          const k = cursorKey(c);
          return (
            <ShowSlot
              key={k}
              cursor={c}
              active={k === activeKey && !ended}
              intent={intent && !offer && !lobby}
              mode={mode}
              cc={cc}
              lift={!hidden}
              scripts={scripts}
              setHandle={setHandle}
              onState={onState}
              onEnded={onEnded}
              onFail={onFail}
              onLobby={(to) => (to === 'chapters' ? setDrawer(true) : to === 'map' ? go({ view: 'doubt', focus: 'map' }) : go({ view: 'theater', song: 'could-a-superintelligence-do-that', mode: 'branch' }))}
            />
          );
        })}
        <div className={'show-dip' + (dip ? ' on' : '')} style={{ transitionDuration: `${DIP_MS / 2}ms` }} />
      </div>

      {chips.length > 0 && <SideChips sides={chips.map((x) => ({ ...x, label: sideLabel(it.id, x) }))} lift={!hidden} onAsk={(id) => askSide(id, 'scene')} />}
      {after != null && after === cursor.idx && !cursor.side && (
        <AfterCard key={after + ':' + asked.size} sides={sidesLeft(after).map((x) => ({ ...x, label: sideLabel(ORDER[after].id, x) }))} nextLabel={nextLabel} onAsk={(id) => askSide(id, 'after')} onNext={advance} />
      )}
      {ps?.blocked && !offer && !ended && <BlockedCard info={info} onPlay={toggle} />}
      {lobby && (
        <ShowLobby mode={mode} onMode={setMode} place={place} onTake={takeSeat} onChapters={() => setDrawer(true)} onPick={jump}
          onRestart={() => { setLobby(false); writePos(null); transition({ idx: 0 }); }} />
      )}
      {offer && !lobby && <ResumeCard info={info} t={offer.t} onResume={resume} onRestart={() => (writePos(null), transition({ idx: 0 }))} />}
      {ended && <EndCard onAgain={() => transition({ idx: 0 })} onNow={() => go({ view: 'act' })} onFinale={() => transition({ idx: indexOfItem('where-theres-life') })} />}
      {toast && <div className="show-toast">{toast}</div>}

      <div className="show-topscrim" aria-hidden />
      <Transport
        info={info}
        ps={ps}
        idx={cursor.idx}
        durs={durs}
        mode={mode}
        cc={cc}
        fs={fsReal || fsPseudo}
        onToggle={toggle}
        onPrev={prev}
        onNext={next}
        onSeek={(t) => handle()?.seek(t)}
        onJump={jump}
        onMode={setMode}
        onCc={() => setCc((x) => !x)}
        onChapters={() => setDrawer((d) => !d)}
        onFs={toggleFs}
        scripts={scripts}
      />
      <ShowChapters open={drawer} current={cursor.idx} scripts={scripts} mode={mode} onMode={setMode} onPick={jump} onClose={() => setDrawer(false)} />
    </main>
  );
}

/**
 * Keyboard focus on a control of the player's chrome or the header: they stay up while it's there, or the focused
 * control faded out with them and the keyboard lost its place. A mouse click's focus doesn't count (not
 * :focus-visible), so the chrome still fades after a click on play.
 */
function keyboardInChrome() {
  const a = document.activeElement;
  if (!a || a === document.body || !a.closest('.show-chrome, .topbar')) return false;
  try {
    return a.matches(':focus-visible');
  } catch {
    return true;
  }
}

// ---------------------------------------------------------------- transport
const I = {
  prev: <path d="M6 6h2.2v12H6zM9.8 12 18 6v12z" />,
  next: <path d="M15.8 6H18v12h-2.2zM6 6l8.2 6L6 18z" />,
  play: <path d="M8 5.5v13l10.5-6.5z" />,
  pause: <path d="M7 5.5h3.4v13H7zM13.6 5.5H17v13h-3.4z" />,
  list: <path d="M4 6.2h2.2v2.2H4zm4.2 0H20v2.2H8.2zM4 10.9h2.2v2.2H4zm4.2 0H20v2.2H8.2zM4 15.6h2.2v2.2H4zm4.2 0H20v2.2H8.2z" />,
  fs: <path d="M4 9.5V4h5.5v2H6v3.5zM14.5 4H20v5.5h-2V6h-3.5zM4 14.5h2V18h3.5v2H4zM18 14.5h2V20h-5.5v-2H18z" />,
  unfs: <path d="M7.5 4h2v5.5H4v-2h3.5zM14.5 4h2v3.5H20v2h-5.5zM4 14.5h5.5V20h-2v-3.5H4zM14.5 14.5H20v2h-3.5V20h-2z" />,
};
const Icon = ({ d }: { d: ReactNode }) => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <g fill="currentColor">{d}</g>
  </svg>
);

function Transport(p: {
  info: ReturnType<typeof itemInfo>;
  ps: SlotState | null;
  idx: number;
  durs: Record<string, number>;
  mode: Mode;
  cc: boolean;
  fs: boolean;
  scripts: ReturnType<typeof useScripts>;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (t: number) => void;
  onJump: (i: number) => void;
  onMode: (m: Mode) => void;
  onCc: () => void;
  onChapters: () => void;
  onFs: () => void;
}) {
  const { ps } = p;
  // the sections' names are the scores' own (English) notes: shown on hover in English only
  const en = useLang() === 'en';
  const timed = !!ps && ps.duration > 0 && Number.isFinite(ps.duration);
  const pct = timed ? Math.min(1, ps!.t / ps!.duration) : 0;
  return (
    <div className="show-chrome" onPointerUp={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <div className="sc-now">
        <span className="sc-k">{p.info.kicker}</span>
        <span className="sc-t">{p.info.title}</span>
        <span className="sc-hour">{SITE.clock(itemClock(ORDER[p.idx]))}</span>
      </div>
      <div
        className={'sc-scrub' + (timed ? '' : ' off')}
        onPointerDown={(e) => {
          if (!timed) return;
          const r = e.currentTarget.getBoundingClientRect();
          const d = ps!.duration;
          dragSeek(e, (x) => p.onSeek(Math.max(0, Math.min(d - 0.05, ((x - r.left) / r.width) * d))));
        }}
      >
        <div className="track" />
        {timed && ps!.sections.map((s, i) => <div key={i} className="sec" style={{ left: `${(s.t0 / ps!.duration) * 100}%` }} title={en ? s.label : undefined} />)}
        <div className="fill" style={{ transform: `scaleX(${pct})` }} />
        <div className="head" style={{ left: `${pct * 100}%` }} />
      </div>
      <div className="sc-row">
        <button className="ib" onClick={p.onPrev} aria-label={PLAYER.prev} title={PLAYER.prev}>
          <Icon d={I.prev} />
        </button>
        <button className="ib play" onClick={p.onToggle} aria-label={ps?.playing ? PLAYER.pause : PLAYER.play} title={ps?.playing ? PLAYER.pause : PLAYER.play}>
          <Icon d={ps?.playing ? I.pause : I.play} />
        </button>
        <button className="ib" onClick={p.onNext} aria-label={PLAYER.next} title={PLAYER.next}>
          <Icon d={I.next} />
        </button>
        <span className="sc-time">{timed ? `${fmt(ps!.t)} / ${fmt(ps!.duration)}` : ''}</span>
        <Strip idx={p.idx} pct={pct} durs={p.durs} scripts={p.scripts} onJump={p.onJump} />
        <div className="sc-mode">
          <ModeSwitch mode={p.mode} onMode={p.onMode} />
        </div>
        <button className={'ib cc' + (p.cc ? ' on' : '')} onClick={p.onCc} aria-pressed={p.cc} aria-label={PLAYER.subtitles} title={PLAYER.subtitles}>
          <span>CC</span>
        </button>
        <LangMenu up />
        <button className="ib" onClick={p.onChapters} aria-label={PLAYER.chapters} title={PLAYER.chapters}>
          <Icon d={I.list} />
        </button>
        <button className="ib" onClick={p.onFs} aria-label={PLAYER.fullscreen} title={PLAYER.fullscreen}>
          <Icon d={p.fs ? I.unfs : I.fs} />
        </button>
      </div>
    </div>
  );
}

/** the whole evening at a glance: one segment per item, sized by running time */
function Strip({ idx, pct, durs, scripts, onJump }: { idx: number; pct: number; durs: Record<string, number>; scripts: ReturnType<typeof useScripts>; onJump: (i: number) => void }) {
  return (
    <div className="strip" aria-label={PLAYER.strip}>
      {ORDER.map((it, i) => {
        const inf = itemInfo(it, scripts);
        return (
          <button
            key={i}
            className={'seg ' + it.kind + (i < idx ? ' past' : i === idx ? ' cur' : '')}
            style={{ flexGrow: estSeconds(it, durs), '--c': skyAt(nightPos(itemClock(it))) } as CSSProperties}
            title={`${inf.kicker.split(' · ')[0]} · ${inf.title}`}
            aria-label={`${inf.kicker.split(' · ')[0]} · ${inf.title}`}
            onClick={() => onJump(i)}
          >
            {i === idx && <i style={{ transform: `scaleX(${pct})` }} />}
          </button>
        );
      })}
    </div>
  );
}
