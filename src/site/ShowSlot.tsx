import { useEffect, useRef, useState, type RefObject } from 'react';
import { songById, type Film } from '../content/catalog.ts';
import type { SceneScript, SceneTiming, ShowItem } from '../show/types.ts';
import { sceneFilm } from '../show/scene-films.ts';
import { cleanFilm } from '../i18n/films.ts';
import { useLang } from './LangSwitch.tsx';
import { FilmPlayer, filmTime, seekFilm, type PlayerHandle, type PlayerState } from './Player.tsx';
import { IntermissionCard, TitleCard, type CardVariant } from './ShowCards.tsx';
import { audioFor, CARD_S, clipId, cursorKey, INTERMISSION_S, itemInfo, ORDER, sceneNumber, useSubs, useTiming, type Cursor, type ItemInfo } from './ShowData.tsx';
import { RadioView, Subtitles } from './ShowRadio.tsx';

/**
 * One item of the show, mounted as a "slot". The player keeps the current
 * slot plus, near the end of it, the next one (hidden and paused, so its media
 * is already buffered when the hand-off comes), plus a scene that is waiting
 * while one of its side questions plays.
 *
 * Every slot reports a SlotState and accepts a PlayerHandle, whatever it
 * renders: a rendered film, a radio play (voiced audio + read-along
 * subtitles), or a timed card (unvoiced scenes, the intermission).
 */
export type Mode = 'watch' | 'play';

export interface SlotState extends PlayerState {
  kind: 'film' | 'radio' | 'card' | 'wait';
  /** the browser refused to start playback without a tap */
  blocked: boolean;
  /** a scene whose underscore vamps into its song: start that song's film here (s) so the bars line up */
  handoff?: { song: string; at: number };
}
const handoffOf = (t?: SceneTiming) => {
  const u = t?.music?.underscore;
  return u ? { song: u.song, at: Math.max(0, u.downbeat ?? 0) } : undefined;
};

export interface SlotProps {
  cursor: Cursor;
  active: boolean;
  /** the show wants to be playing (the active slot starts on its own) */
  intent: boolean;
  mode: Mode;
  cc: boolean;
  /** the player chrome is showing: subtitles over a film lift clear of it */
  lift: boolean;
  scripts: Map<string, SceneScript>;
  setHandle: (key: string, h: PlayerHandle | null) => void;
  onState: (key: string, s: SlotState) => void;
  onEnded: (key: string) => void;
  /** the item can't play (`t`: where a film had got to): the Show skips it, or a scene falls back to its radio play */
  onFail: (key: string, why: string, t?: number) => void;
  onLobby: (to: 'chapters' | 'map' | 'songs') => void;
}

export function ShowSlot(p: SlotProps) {
  const item = ORDER[p.cursor.idx];
  const key = cursorKey(p.cursor);
  const info = itemInfo(item, p.scripts, p.cursor.side);
  const nextInfo = p.cursor.side ? undefined : itemInfo(ORDER[p.cursor.idx + 1], p.scripts);
  const cls = 'show-slot' + (p.active ? ' on' : ' off');
  const lang = useLang();

  if (item.kind === 'song') {
    const song = songById(item.id);
    // a song's read-along in the site's language (drawn live over its clean cut)
    const lyrics = song?.film ? { song: song.id, lang, clean: cleanFilm(song) } : undefined;
    return <div className={cls}>{song?.film ? <FilmSlot {...p} k={key} film={song.film} lyrics={lyrics} /> : <CardSlot {...p} k={key} variant="song" info={info} next={nextInfo} />}</div>;
  }
  if (item.kind === 'break') return <div className={cls}><IntermissionSlot {...p} k={key} next={nextInfo} /></div>;
  return <div className={cls}><SceneSlot {...p} k={key} item={item} info={info} next={nextInfo} /></div>;
}

type Inner = SlotProps & { k: string };

function SceneSlot(p: Inner & { item: ShowItem & { kind: 'scene' }; info: ItemInfo; next?: ItemInfo }) {
  const clip = clipId(p.item.id, p.cursor.side);
  const timing = useTiming(clip);
  const [audioFailed, setAudioFailed] = useState(false);
  /** the film couldn't load (its host blocked or down, or too slow): where it had got to */
  const [filmFailed, setFilmFailed] = useState<{ t: number } | null>(null);
  useEffect(() => {
    setAudioFailed(false);
    setFilmFailed(null);
  }, [clip]);
  if (timing === undefined) return <WaitSlot {...p} />;
  // a rendered film, the scene's or its side question's (keyed by the clip id, book-NN~side); subtitles from its timing
  const film = p.cursor.side ? sceneFilm(clip) : p.item.film;
  // a film that can't load: the scene still plays, as its radio play (the voice, the subtitles and the slate come from
  // the site itself, not the films' host), from where the film had got to; unvoiced, the Show skips it
  if (film && !filmFailed) {
    return <FilmSlot {...p} film={film} timing={timing ?? undefined} onFail={(k, why, t) => (timing ? setFilmFailed({ t: t ?? 0 }) : p.onFail(k, why))} />;
  }
  const n = sceneNumber(p.item.id);
  const variant: CardVariant = p.cursor.side ? 'side' : n === 0 ? 'overture' : n === 20 ? 'curtain' : 'scene';
  if (timing && !audioFailed) return <RadioSlot {...p} timing={timing} clip={clip} variant={variant} startAt={filmFailed?.t} onAudioFail={() => setAudioFailed(true)} />;
  return <CardSlot {...p} variant={variant} info={p.info} next={p.next} />;
}

// ---------------------------------------------------------------- shared: start playback when asked, report a refusal
/**
 * When the slot should play (it became the active one, or the show was told
 * to play), try to start it a few times once it's ready; if the browser keeps
 * refusing (autoplay rules, mostly phones), report `blocked` so the player can
 * ask for a tap. It never fights a pause that happens afterwards.
 */
function useKick(go: boolean, h: RefObject<PlayerHandle | null>, st: RefObject<SlotState>) {
  const [blocked, setBlocked] = useState(false);
  const blockedRef = useRef(false);
  const win = useRef<{ readyAt: number; tries: number; next: number } | null>(null);
  const setB = (b: boolean) => {
    if (blockedRef.current !== b) {
      blockedRef.current = b;
      setBlocked(b);
    }
  };
  useEffect(() => {
    win.current = go ? { readyAt: 0, tries: 0, next: 0 } : null;
    if (!go) setB(false);
  }, [go]);
  const poll = () => {
    const s = st.current;
    if (s.playing) {
      win.current = null;
      setB(false);
      return;
    }
    const w = win.current;
    if (!w || !s.ready) return;
    const now = performance.now();
    if (!w.readyAt) w.readyAt = now;
    if (s.duration > 0 && s.t >= s.duration - 0.25) {
      win.current = null;
      return;
    }
    if (now >= w.next && w.tries < 4) {
      h.current?.play();
      w.tries++;
      w.next = now + 800;
    }
    if (now - w.readyAt > 3200) {
      win.current = null;
      setB(true);
    }
  };
  useEffect(() => {
    const iv = setInterval(poll, 200);
    return () => clearInterval(iv);
  }, []);
  return { blocked, blockedRef, poll };
}

/** registers a stable proxy handle with the player */
function useProxyHandle(k: string, setHandle: SlotProps['setHandle'], h: RefObject<PlayerHandle | null>) {
  useEffect(() => {
    setHandle(k, {
      play: () => h.current?.play(),
      pause: () => h.current?.pause(),
      toggle: () => h.current?.toggle(),
      seek: (t) => h.current?.seek(t),
      nativeFullscreen: () => h.current?.nativeFullscreen?.(),
    });
    return () => setHandle(k, null);
  }, [k]);
}

/** pause a slot the moment it stops being the active one */
function usePauseWhenInactive(active: boolean, h: RefObject<PlayerHandle | null>) {
  useEffect(() => {
    if (!active) h.current?.pause();
  }, [active]);
}

/**
 * Run `fn` every animation frame, and at least every 250 ms when frames stop
 * (a background tab keeps the radio play and the hand-offs going).
 */
function useTicker(fn: () => void, deps: unknown[]) {
  const f = useRef(fn);
  f.current = fn;
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      f.current();
    };
    raf = requestAnimationFrame(loop);
    const iv = setInterval(() => f.current(), 250);
    f.current();
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(iv);
    };
  }, deps);
}

// ---------------------------------------------------------------- film
function FilmSlot(p: Inner & { film: Film; timing?: SceneTiming; lyrics?: { song: string; lang: string; clean: Film | null } }) {
  const film = useRef<PlayerHandle>(null);
  const wrap = useRef<HTMLDivElement>(null);
  // seeks go straight to the <video>, so they land even before FilmPlayer has seen the duration
  const h = useRef<PlayerHandle>({
    play: () => film.current?.play(),
    pause: () => film.current?.pause(),
    toggle: () => film.current?.toggle(),
    seek: (t) => {
      const v = wrap.current?.querySelector('video');
      if (v) seekFilm(v, t);
    },
    nativeFullscreen: () => film.current?.nativeFullscreen?.(),
  });
  const st = useRef<SlotState>({ t: 0, duration: 0, playing: false, sections: [], ready: false, kind: 'film', blocked: false });
  const kick = useKick(p.active && p.intent, h, st);
  const [t, setT] = useState(0);
  // the scene's subtitles in the site's language (English reads along from the timing itself)
  const subs = useSubs(p.timing);
  useProxyHandle(p.k, p.setHandle, h);
  usePauseWhenInactive(p.active, h);
  const cb = useRef(p);
  cb.current = p;

  // never dead-end: a film that can't load (both the stream and its fallback) is skipped
  useEffect(() => {
    if (!p.active) return;
    const t0 = performance.now();
    const iv = setInterval(() => {
      const failed = !!wrap.current?.querySelector('[data-film-failed]');
      if (failed) cb.current.onFail(p.k, 'film unavailable', st.current.t);
      else if (!st.current.ready && performance.now() - t0 > 25000) cb.current.onFail(p.k, 'film timed out', st.current.t);
      else return;
      clearInterval(iv);
    }, 1000);
    return () => clearInterval(iv);
  }, [p.active]);

  // state straight from the <video> (FilmPlayer's own reports stop with the frames in a background tab)
  const sections = useRef<PlayerState['sections']>([]);
  useTicker(() => {
    const v = wrap.current?.querySelector('video');
    if (!v) return;
    const duration = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
    const now = filmTime(v);
    st.current = { t: now, duration, playing: !v.paused && !v.ended, ready: v.readyState >= 1 && duration > 0, sections: sections.current, kind: 'film', blocked: kick.blockedRef.current, handoff: p.cursor.side ? undefined : handoffOf(p.timing) };
    kick.poll();
    if (p.timing) setT((x) => (Math.abs(x - now) < 0.008 ? x : now));
    cb.current.onState(p.k, { ...st.current, blocked: kick.blockedRef.current });
  }, []);

  return (
    <div ref={wrap} className="slot-film">
      <FilmPlayer ref={film} film={p.film} lyrics={p.lyrics} autoPlay={false} onState={(s) => (sections.current = s.sections)} onEnded={() => cb.current.onEnded(p.k)} />
      {p.timing && p.cc && <Subtitles timing={p.timing} t={t} lift={p.lift} subs={subs} />}
    </div>
  );
}

// ---------------------------------------------------------------- radio play
function RadioSlot(p: Inner & { timing: SceneTiming; clip: string; info: ItemInfo; next?: ItemInfo; variant: CardVariant; startAt?: number; onAudioFail: () => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  /** where to start (a film that failed part-way hands over at its place), applied once the audio can seek */
  const startAt = useRef(p.startAt && p.startAt > 0.5 ? p.startAt : 0);
  const st = useRef<SlotState>({ t: 0, duration: p.timing.duration, playing: false, sections: [], ready: false, kind: 'radio', blocked: false });
  const h = useRef<PlayerHandle>({
    play: () => void audio.current?.play().catch(() => {}),
    pause: () => audio.current?.pause(),
    toggle: () => {
      const a = audio.current;
      if (!a) return;
      if (a.paused) a.play().catch(() => {});
      else a.pause();
    },
    seek: (t) => {
      const a = audio.current;
      if (a) a.currentTime = Math.max(0, Math.min(st.current.duration || 0, t));
    },
  });
  const kick = useKick(p.active && p.intent, h, st);
  const [view, setView] = useState({ t: 0, playing: false });
  const subs = useSubs(p.timing);
  useProxyHandle(p.k, p.setHandle, h);
  usePauseWhenInactive(p.active, h);
  const cb = useRef(p);
  cb.current = p;
  const sections = p.timing.lines.map((l) => ({ t0: l.t0, label: l.speaker }));

  useTicker(() => {
    const a = audio.current;
    if (!a) return;
    if (startAt.current && a.readyState >= 1) {
      a.currentTime = Math.min(startAt.current, Math.max(0, (a.duration || p.timing.duration) - 0.5));
      startAt.current = 0;
    }
    const duration = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : p.timing.duration;
    const s: SlotState = { t: a.currentTime, duration, playing: !a.paused && !a.ended, ready: a.readyState >= 1, sections, kind: 'radio', blocked: kick.blockedRef.current, handoff: p.cursor.side ? undefined : handoffOf(p.timing) };
    st.current = s;
    kick.poll();
    setView((v) => (Math.abs(v.t - s.t) < 0.008 && v.playing === s.playing ? v : { t: s.t, playing: s.playing }));
    cb.current.onState(p.k, { ...s, blocked: kick.blockedRef.current });
  }, [p.clip]);
  useEffect(() => {
    const a = audio.current!;
    const ended = () => cb.current.onEnded(p.k);
    const fail = () => cb.current.onAudioFail();
    a.addEventListener('ended', ended);
    a.addEventListener('error', fail);
    return () => {
      a.removeEventListener('ended', ended);
      a.removeEventListener('error', fail);
      a.pause();
    };
  }, [p.clip]);

  return (
    <div className="slot-radio">
      <audio ref={audio} src={audioFor(p.timing, p.clip)} preload="auto" playsInline />
      {p.timing.lines.length ? (
        <RadioView timing={p.timing} info={p.info} t={view.t} cc={p.cc} speaking={view.playing} subs={subs} />
      ) : (
        // music only (the overture's medley, the curtain call's reprise): its title card, timed by the music
        <TitleCard variant={p.variant} info={p.info} next={p.next} progress={view.t / (st.current.duration || 1)} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- timed cards
function useCardClock(k: string, duration: number, p: Inner, onEnd: () => void) {
  const [run, setRun] = useState(false);
  const [t, setT] = useState(0);
  const tRef = useRef(0);
  const runRef = useRef(false);
  const done = useRef(false);
  const go = p.active && p.intent;
  const setRunning = (r: boolean) => {
    runRef.current = r;
    setRun(r);
  };
  const h = useRef<PlayerHandle>({
    play: () => {
      if (tRef.current >= duration) tRef.current = 0;
      done.current = false;
      setRunning(true);
    },
    pause: () => setRunning(false),
    toggle: () => (runRef.current ? h.current.pause() : h.current.play()),
    seek: (x) => {
      tRef.current = Math.max(0, Math.min(duration, x));
      done.current = false;
      setT(tRef.current);
    },
  });
  useProxyHandle(k, p.setHandle, h);
  useEffect(() => {
    if (go && !done.current) setRunning(true);
    if (!p.active) setRunning(false);
  }, [go, p.active]);
  const cb = useRef({ p, onEnd });
  cb.current = { p, onEnd };
  const last = useRef(performance.now());
  useTicker(() => {
    const now = performance.now();
    const dt = Math.min(1, (now - last.current) / 1000);
    last.current = now;
    if (runRef.current && !done.current) {
      tRef.current = Math.min(duration, tRef.current + dt);
      setT(tRef.current);
      if (tRef.current >= duration) {
        done.current = true;
        setRunning(false);
        cb.current.onEnd();
      }
    }
    cb.current.p.onState(k, { t: tRef.current, duration, playing: runRef.current, ready: true, sections: [], kind: 'card', blocked: false });
  }, [k, duration]);
  return { t, run };
}

function CardSlot(p: Inner & { variant: CardVariant; info: ItemInfo; next?: ItemInfo }) {
  const { t } = useCardClock(p.k, CARD_S, p, () => p.onEnded(p.k));
  return <TitleCard variant={p.variant} info={p.info} next={p.next} progress={t / CARD_S} />;
}

/** waiting on the timing probe: a quiet night frame */
function WaitSlot(p: Inner) {
  useEffect(() => {
    p.onState(p.k, { t: 0, duration: 0, playing: false, ready: false, sections: [], kind: 'wait', blocked: false });
  }, []);
  return <div className="slot-wait" />;
}

function IntermissionSlot(p: Inner & { next?: ItemInfo }) {
  // Watch mode: a timed card. Play along: a lobby that waits for Continue (the play button continues too).
  return p.mode === 'watch' ? <IntermissionTimed {...p} /> : <IntermissionLobby key="lobby" {...p} />;
}

function IntermissionTimed(p: Inner & { next?: ItemInfo }) {
  const { t } = useCardClock(p.k, INTERMISSION_S, p, () => p.onEnded(p.k));
  return <IntermissionCard mode="watch" next={p.next} progress={t / INTERMISSION_S} onContinue={() => p.onEnded(p.k)} onLobby={p.onLobby} />;
}

function IntermissionLobby(p: Inner & { next?: ItemInfo }) {
  const cb = useRef(p);
  cb.current = p;
  useEffect(() => {
    const go = () => cb.current.onEnded(p.k);
    p.setHandle(p.k, { play: go, pause: () => {}, toggle: go, seek: () => {} });
    const iv = setInterval(() => cb.current.onState(p.k, { t: 0, duration: 0, playing: false, ready: true, sections: [], kind: 'card', blocked: false }), 250);
    cb.current.onState(p.k, { t: 0, duration: 0, playing: false, ready: true, sections: [], kind: 'card', blocked: false });
    return () => {
      clearInterval(iv);
      p.setHandle(p.k, null);
    };
  }, [p.k]);
  return <IntermissionCard mode="play" next={p.next} progress={0} onContinue={() => p.onEnded(p.k)} onLobby={p.onLobby} />;
}
