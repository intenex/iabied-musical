import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { songById, type Film } from '../content/catalog.ts';
import type { SceneScript, SceneTiming, ShowItem } from '../show/types.ts';
import { refreshSceneFilms, sceneFilm } from '../show/scene-films.ts';
import { cleanFilm, langFilm } from '../i18n/films.ts';
import { useLang } from './LangSwitch.tsx';
import type { MediaPool } from './media-pool.ts';
import { FilmPlayer, filmTime, hasSceneBackup, seekFilm, streamComplete, type PlayerHandle, type PlayerState } from './Player.tsx';
import { Sky } from './kit/parts.tsx';
import { IntermissionCard, TitleCard, type CardVariant } from './ShowCards.tsx';
import { audioFor, CARD_S, clipId, cursorKey, INTERMISSION_S, itemInfo, ORDER, sceneNumber, useSubs, useTiming, type Cursor, type ItemInfo } from './ShowData.tsx';
import { RadioView, Subtitles } from './ShowRadio.tsx';
import { networkDown } from './stream.ts';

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
  /**
   * ready to start this instant: its first frame (or sound) is decoded where it will start and more is buffered
   * behind it, so the Show cuts straight to it with no dip to black
   */
  primed?: boolean;
  /** its duration is where it really ends (a stream all buffered), so the next item's early start can be timed by it */
  endKnown?: boolean;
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
  /** the item the show cuts to next: drawn under the one on stage so its first frame is up for the cut (show.css) */
  warm?: boolean;
  /** on stage with a warm item under it: a copy of the sky behind it (a radio play and a card are see-through) */
  backdrop?: boolean;
  /** the player chrome is showing: subtitles over a film lift clear of it */
  lift: boolean;
  scripts: Map<string, SceneScript>;
  /** the Show's reusable media elements (media-pool.ts): films and radio plays borrow theirs from it */
  pool?: MediaPool;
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
  const cls = 'show-slot' + (p.active ? ' on' : ' off') + (p.warm && !p.active ? ' warm' : '');
  // a slot off stage is out of reach: no focus, no screen reader, no taps (show.css hides it, or draws it under the stage)
  const off = p.active ? {} : { inert: true, 'aria-hidden': true as const };
  const lang = useLang();
  const sky = p.backdrop && p.active ? <Sky /> : null;

  if (item.kind === 'song') {
    const song = songById(item.id);
    // a song's read-along in the site's language (drawn live over its clean cut)
    const lyrics = song?.film ? { song: song.id, lang, clean: cleanFilm(song), burned: langFilm(song, lang) } : undefined;
    return <div className={cls} {...off}>{sky}{song?.film ? <FilmSlot {...p} k={key} film={song.film} lyrics={lyrics} /> : <CardSlot {...p} k={key} variant="song" info={info} next={nextInfo} />}</div>;
  }
  if (item.kind === 'break') return <div className={cls} {...off}>{sky}<IntermissionSlot {...p} k={key} next={nextInfo} /></div>;
  return <div className={cls} {...off}>{sky}<SceneSlot {...p} k={key} item={item} info={info} next={nextInfo} /></div>;
}

type Inner = SlotProps & { k: string };

// Resolve the first picture alongside the scene timing. On a later release
// only the URL changes. FilmPlayer keeps the pooled element and the playhead
// as it does when the phone turns. An unchanged revision leaves playback alone.
function useSceneRelease(clip: string, active: boolean, intent: boolean) {
  const [print, setPrint] = useState<{ clip: string; film?: Film }>();
  const last = useRef({ clip: '', active: false });
  const checking = useRef(false);
  useEffect(() => {
    let live = true;
    const check = () => {
      checking.current = true;
      void refreshSceneFilms().then(() => {
        if (!live) return;
        checking.current = false;
        const film = sceneFilm(clip);
        setPrint(old => old?.clip === clip && old.film?.landscape === film?.landscape ? old : { clip, film });
      });
    };
    const resume = () => {
      if (active && document.visibilityState === 'visible') check();
    };
    // A quick pause retires the previous effect while the request from
    // Play can still be in flight. Subscribe to the shared request again.
    if (checking.current || print?.clip !== clip || clip !== last.current.clip || (active && (!last.current.active || intent))) check();
    last.current = { clip, active };
    window.addEventListener('pageshow', resume);
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      live = false;
      window.removeEventListener('pageshow', resume);
      window.removeEventListener('online', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [clip, active, intent]);
  return print?.clip === clip ? print : undefined;
}

function SceneSlot(p: Inner & { item: ShowItem & { kind: 'scene' }; info: ItemInfo; next?: ItemInfo }) {
  const clip = clipId(p.item.id, p.cursor.side);
  const timing = useTiming(clip);
  const print = useSceneRelease(clip, p.active, p.intent);
  const [audioFailed, setAudioFailed] = useState(false);
  /** the film couldn't load (its host blocked or down, or too slow): where it had got to */
  const [filmFailed, setFilmFailed] = useState<{ src: string; t: number } | null>(null);
  const radioPosition = useRef(0);
  useEffect(() => {
    setAudioFailed(false);
    setFilmFailed(null);
  }, [clip]);
  if (timing === undefined || !print) return <WaitSlot {...p} />;
  // a rendered film, the scene's or its side question's (keyed by the clip id, book-NN~side); subtitles from its timing
  const film = print.film ?? (p.cursor.side ? undefined : p.item.film);
  // a film that can't load: the scene still plays, as its radio play (the voice, the subtitles and the slate come from
  // the site itself, not the films' host), from where the film had got to; unvoiced, the Show skips it
  // A failed stream and MP4 only rule out that release. When a new one
  // arrives, resume at the spoken line, including any seeks on the radio.
  if (film && filmFailed?.src !== film.landscape) {
    return <FilmSlot {...p} film={film} timing={timing ?? undefined}
      fromRadio={filmFailed ? () => radioPosition.current : undefined}
      onFail={(k, why, t) => {
        if (!timing) return p.onFail(k, why);
        radioPosition.current = t ?? 0;
        setFilmFailed({ src: film.landscape, t: radioPosition.current });
      }} />;
  }
  const n = sceneNumber(p.item.id);
  const variant: CardVariant = p.cursor.side ? 'side' : n === 0 ? 'overture' : n === 20 ? 'curtain' : 'scene';
  if (timing && !audioFailed) return <RadioSlot {...p} timing={timing} clip={clip} variant={variant}
    startAt={filmFailed?.t} onAudioFail={() => setAudioFailed(true)}
    onState={(k, state) => {
      if (state.ready) radioPosition.current = state.t;
      p.onState(k, state);
    }} />;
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
/** how long a film on stage may take to show anything before the Show moves on (a host blocked or down) */
const FILM_START_LIMIT_MS = 60000;

function FilmSlot(p: Inner & { film: Film; timing?: SceneTiming; fromRadio?: () => number; lyrics?: { song: string; lang: string; clean: Film | null; burned?: Film | null } }) {
  const film = useRef<PlayerHandle>(null);
  const fromRadio = useRef(p.fromRadio);
  const wrap = useRef<HTMLDivElement>(null);
  // seeks go straight to the <video>, so they land even before FilmPlayer has seen the duration
  const h = useRef<PlayerHandle>({
    play: () => film.current?.play(),
    pause: () => film.current?.pause(),
    toggle: () => film.current?.toggle(),
    seek: (t) => {
      const v = wrap.current?.querySelector('video');
      if (fromRadio.current) fromRadio.current = () => t;
      if (v) seekFilm(v, t);
    },
    nativeFullscreen: () => film.current?.nativeFullscreen?.(),
  });
  const st = useRef<SlotState>({ t: 0, duration: 0, playing: false, sections: [], ready: false, kind: 'film', blocked: false });
  const kick = useKick(p.active && p.intent, h, st);
  /** on stage and nothing to show yet (a slow link's first fragment): a quiet spinner, so the black never looks broken */
  const [starting, setStarting] = useState(false);
  // the scene's subtitles in the site's language (English reads along from the timing itself)
  const subs = useSubs(p.timing);
  useProxyHandle(p.k, p.setHandle, h);
  usePauseWhenInactive(p.active, h);
  const cb = useRef(p);
  cb.current = p;

  // never dead-end: a film that can't load (both the stream and its fallback) is skipped, or a scene's hands over to
  // its radio play. A failure is reported while the slot is still preloading too (the Show acts only on the item
  // that's on, so a song still waits for its turn), so a scene's voice starts loading before its turn; the time limit
  // counts only while the item is on, and only while the network is up (with the network out the film just waits)
  useEffect(() => {
    let t0 = performance.now();
    let checking = false;
    const iv = setInterval(() => {
      const failed = !!wrap.current?.querySelector('[data-film-failed]');
      // A stream can drop a minute into a scene. Count time waiting for
      // a picture, without charging playback time against its MP4 backup.
      if (st.current.ready && hasSceneBackup(p.film)) t0 = performance.now();
      setStarting(p.active && !failed && !st.current.ready);
      if (failed) {
        cb.current.onFail(p.k, 'film unavailable', st.current.t);
        clearInterval(iv);
      } else if (p.active && !st.current.ready && performance.now() - t0 > FILM_START_LIMIT_MS && !checking) {
        checking = true;
        void networkDown().then((down) => {
          checking = false;
          if (down) t0 = performance.now();
          else if (!st.current.ready) {
            cb.current.onFail(p.k, 'film timed out', st.current.t);
            clearInterval(iv);
          }
        });
      }
    }, 1000);
    return () => {
      clearInterval(iv);
      setStarting(false);
    };
  }, [p.active]);

  // state straight from the <video> (FilmPlayer's own reports stop with the frames in a background tab)
  const sections = useRef<PlayerState['sections']>([]);
  useTicker(() => {
    const v = wrap.current?.querySelector('video');
    if (!v) return;
    if (fromRadio.current && v.readyState >= 1) {
      seekFilm(v, fromRadio.current());
      fromRadio.current = undefined;
    }
    const now = fromRadio.current?.() ?? filmTime(v);
    // the stream's real end, which the next item's early start is timed against: a playlist's duration is off by up
    // to ~0.15 s either way (Safari ended Easy Call 37 ms short of it, Chrome 96 ms past it). Safari's own HLS
    // player: once it has buffered to the end, the buffer's end is the real one. hls.js (a blob: source): the
    // <video>'s duration becomes the real end when the last fragment is in (its buffer ends with the shorter track)
    const listed = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
    const native = !v.currentSrc.startsWith('blob:');
    const bEnd = native && v.buffered.length ? v.buffered.end(v.buffered.length - 1) : 0;
    const atEnd = listed > 0 && bEnd > now && Math.abs(listed - bEnd) < 0.3;
    const duration = atEnd ? bEnd : listed;
    const endKnown = native ? atEnd : streamComplete(v);
    const primed = v.readyState >= 3 && !v.seeking && now === v.currentTime && duration > 0;
    st.current = { t: now, duration, playing: !v.paused && !v.ended, ready: v.readyState >= 1 && duration > 0, sections: sections.current, kind: 'film', blocked: kick.blockedRef.current, handoff: p.cursor.side ? undefined : handoffOf(p.timing), primed, endKnown };
    kick.poll();
    cb.current.onState(p.k, { ...st.current, blocked: kick.blockedRef.current });
  }, []);

  return (
    <div ref={wrap} className="slot-film">
      <FilmPlayer ref={film} film={p.film} lyrics={p.lyrics} autoPlay={false} pool={p.pool} onState={(s) => (sections.current = s.sections)} onEnded={() => cb.current.onEnded(p.k)} />
      {starting && <span className="film-buffering" aria-hidden="true" />}
      {p.timing && p.cc && <FilmSubtitles wrap={wrap} timing={p.timing} lift={p.lift} subs={subs} />}
    </div>
  );
}

/** the subtitles keep their own clock, so a film's every frame re-renders these words and not the player around them */
function FilmSubtitles({ wrap, timing, lift, subs }: { wrap: RefObject<HTMLDivElement | null>; timing: SceneTiming; lift: boolean; subs: ReturnType<typeof useSubs> }) {
  const [t, setT] = useState(() => {
    const v = wrap.current?.querySelector('video');
    return v ? filmTime(v) : 0;
  });
  useTicker(() => {
    const v = wrap.current?.querySelector('video');
    if (!v) return;
    const now = filmTime(v);
    setT((x) => (Math.abs(x - now) < 0.008 ? x : now));
  }, []);
  return <Subtitles timing={timing} t={t} lift={lift} subs={subs} />;
}

// ---------------------------------------------------------------- radio play
/**
 * A seek in a site-served audio file waits for the file's own download to reach it, rather than jump there at
 * once. The site serves each scene's voice and the curtain call whole (0.1 to 2.7 MB, one request); a seek past
 * what has arrived made Chrome drop that request and ask for a range from the new place, and over HTTP/2 the range
 * waits behind every byte the server had already sent on the dropped one: the curtain call scrubbed to its end
 * played on after 18 to 33 s on a slow link, and the rest of the file had to come again. Waiting for the one
 * download instead is never slower and usually much faster (the middle of the curtain call: 0.4 to 4.7 s against
 * 11 to 24 s). If the download stops short, or hasn't moved for SEEK_STALL_MS, the seek goes ahead as before. (No
 * overall time limit: the range a seek would send waits behind the rest of the file anyway.)
 */
const SEEK_STALL_MS = 5000;
const hasBuffered = (a: HTMLMediaElement, t: number) => {
  const end = Math.min(t + 1, (Number.isFinite(a.duration) ? a.duration : t + 1) - 0.05);
  for (let i = 0; i < a.buffered.length; i++) if (a.buffered.start(i) <= t + 0.05 && a.buffered.end(i) >= end) return true;
  return false;
};
const bufferedEnd = (a: HTMLMediaElement) => (a.buffered.length ? a.buffered.end(a.buffered.length - 1) : 0);

function RadioSlot(p: Inner & { timing: SceneTiming; clip: string; info: ItemInfo; next?: ItemInfo; variant: CardVariant; startAt?: number; onAudioFail: () => void }) {
  const audio = useRef<HTMLMediaElement | null>(null);
  // the voice plays in one of the Show's reusable elements (a <video> plays a sound file as well as an <audio>)
  const [pooled] = useState(() => p.pool?.take() ?? null);
  if (pooled) audio.current = pooled;
  const host = useRef<HTMLDivElement>(null);
  /** a seek waiting for the download to reach it: where to, whether to play there, and how the download is going */
  const pending = useRef<{ t: number; play: boolean; end: number; moved: number } | null>(null);
  const st = useRef<SlotState>({ t: 0, duration: p.timing.duration, playing: false, sections: [], ready: false, kind: 'radio', blocked: false });
  const land = (a: HTMLMediaElement, q: { t: number; play: boolean }) => {
    pending.current = null;
    a.currentTime = q.t;
    if (q.play) a.play().catch(() => {});
  };
  const h = useRef<PlayerHandle>({
    play: () => {
      if (pending.current) pending.current.play = true;
      else void audio.current?.play().catch(() => {});
    },
    pause: () => {
      if (pending.current) pending.current.play = false;
      audio.current?.pause();
    },
    toggle: () => {
      const a = audio.current;
      if (!a) return;
      if (pending.current) pending.current.play = !pending.current.play;
      else if (a.paused) a.play().catch(() => {});
      else a.pause();
    },
    seek: (t) => {
      const a = audio.current;
      if (!a) return;
      const to = Math.max(0, Math.min((st.current.duration || 0) - 0.05, t));
      const play = pending.current ? pending.current.play : !a.paused && !a.ended;
      // already here, or the download is done (or never started): seek now
      if ((a.readyState >= 1 && hasBuffered(a, to)) || (a.readyState >= 1 && a.networkState !== a.NETWORK_LOADING)) return land(a, { t: to, play });
      a.pause();
      const now = performance.now();
      pending.current = { t: to, play, end: bufferedEnd(a), moved: now };
    },
  });
  /** where to start (a film that failed part-way hands over at its place), applied once the audio has its metadata */
  const startAt = useRef(p.startAt && p.startAt > 0.5 ? p.startAt : 0);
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
      const t = Math.min(startAt.current, Math.max(0, (a.duration || p.timing.duration) - 0.5));
      startAt.current = 0;
      h.current.seek(t);
    }
    // a waiting seek lands once the download has reached it, or goes ahead when the download stops short or stalls
    const q = pending.current;
    if (q && a.readyState >= 1) {
      const now = performance.now();
      const end = bufferedEnd(a);
      if (end > q.end + 0.01) {
        q.end = end;
        q.moved = now;
      }
      if (hasBuffered(a, q.t) || a.networkState !== a.NETWORK_LOADING || now - q.moved > SEEK_STALL_MS) land(a, q);
    }
    const duration = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : p.timing.duration;
    const w = pending.current;
    const s: SlotState = { t: w ? w.t : a.currentTime, duration, playing: w ? w.play : !a.paused && !a.ended, ready: a.readyState >= 1, sections, kind: 'radio', blocked: kick.blockedRef.current, handoff: p.cursor.side ? undefined : handoffOf(p.timing), primed: a.readyState >= 3 && !w && !startAt.current && !a.seeking };
    st.current = s;
    kick.poll();
    setView((v) => (Math.abs(v.t - s.t) < 0.008 && v.playing === s.playing ? v : { t: s.t, playing: s.playing }));
    cb.current.onState(p.k, { ...s, blocked: kick.blockedRef.current });
  }, [p.clip]);
  useEffect(() => {
    const a = audio.current!;
    const ended = () => cb.current.onEnded(p.k);
    // a network drop isn't the voice failing: once the network is back, the same file from the same place
    let wait = 0;
    const fail = () => {
      const at = a.currentTime;
      const playing = st.current.playing;
      void networkDown().then((down) => {
        if (!down) return cb.current.onAudioFail();
        const back = () => {
          void networkDown().then((d) => {
            if (d) wait = window.setTimeout(back, 4000);
            else {
              a.load();
              if (at > 0) startAt.current = at;
              if (playing) void a.play().catch(() => {});
            }
          });
        };
        wait = window.setTimeout(back, 2000);
      });
    };
    a.addEventListener('ended', ended);
    a.addEventListener('error', fail);
    return () => {
      clearTimeout(wait);
      a.removeEventListener('ended', ended);
      a.removeEventListener('error', fail);
      a.pause();
    };
  }, [p.clip]);
  // the borrowed element: its source set and into the page before the first paint; back to the pool when done
  useLayoutEffect(() => {
    if (!pooled) return;
    Object.assign(pooled.style, { position: 'absolute', width: '1px', height: '1px', opacity: '0', pointerEvents: 'none' });
    pooled.preload = 'auto';
    pooled.src = audioFor(p.timing, p.clip);
    host.current?.appendChild(pooled);
  }, []);
  useEffect(
    () => () => {
      if (pooled) p.pool?.give(pooled);
    },
    [],
  );

  return (
    <div className="slot-radio">
      {pooled ? <div ref={host} aria-hidden /> : <audio ref={audio as RefObject<HTMLAudioElement | null>} src={audioFor(p.timing, p.clip)} preload="auto" playsInline />}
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
    cb.current.p.onState(k, { t: tRef.current, duration, playing: runRef.current, ready: true, sections: [], kind: 'card', blocked: false, primed: true });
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
    const iv = setInterval(() => cb.current.onState(p.k, { t: 0, duration: 0, playing: false, ready: true, sections: [], kind: 'card', blocked: false, primed: true }), 250);
    cb.current.onState(p.k, { t: 0, duration: 0, playing: false, ready: true, sections: [], kind: 'card', blocked: false, primed: true });
    return () => {
      clearInterval(iv);
      p.setHandle(p.k, null);
    };
  }, [p.k]);
  return <IntermissionCard mode="play" next={p.next} progress={0} onContinue={() => p.onEnded(p.k)} onLobby={p.onLobby} />;
}
