import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, forwardRef } from 'react';
import { Stage } from '../motion/stage.ts';
import { loadFonts } from '../motion/fonts.ts';
import { loadClock, loadVideo, type LoadedVideo } from '../motion/video.ts';
import type { Film } from '../content/catalog.ts';
import { LIVE_ENGLISH } from '../i18n/films.ts';
import { FILM_ERROR } from './copy/site.ts';
import { LyricOverlay } from './LyricOverlay.tsx';
import type { MediaPool } from './media-pool.ts';
import { networkDown, playsHlsNatively, startHls, waitForNetwork, watchPlayback, type HlsPlayer } from './stream.ts';

export interface PlayerHandle {
  play(): void;
  pause(): void;
  toggle(): void;
  seek(t: number): void;
  /** the browser's own full-screen video, for phones that can't put a page element full screen (iPhone Safari) */
  nativeFullscreen?(): void;
  /** the film's <video> element (FilmPlayer), for clocks and checks that need the element itself */
  video?(): HTMLVideoElement | null;
}

export interface PlayerState {
  t: number;
  duration: number;
  playing: boolean;
  sections: { t0: number; label: string }[];
  ready: boolean;
}

/**
 * Seek a film's <video>. Safari's own HLS player takes a seek made before a source's first frame has loaded
 * (readyState 1) and never finishes it: the film plays on while currentTime stays at the target, so the scrub bar, the
 * clock and the subtitles freeze (iPhone, after Resume or the switch to the portrait cut). So until a source's first
 * frame is in, a seek waits for it (the latest one wins); after that, every seek goes straight to the element, even one
 * made while readyState is low because the last seek is still fetching its place.
 *
 * That "first frame" has to be remembered per element and source (`framed`): `loadeddata` fires once per source, so a
 * seek that waited for it because a seek to an unbuffered place had dropped readyState waited for ever. The second
 * move of a scrubber drag was then lost, and filmTime() reported its target for the rest of the film while the film
 * played on from the first (the words on screen stuck on one line; docs/progress/site-player.md).
 */
const pendingSeek = new WeakMap<HTMLVideoElement, number>();
/** elements whose present source has shown its first frame */
const framed = new WeakSet<HTMLVideoElement>();
const watched = new WeakSet<HTMLVideoElement>();
const landPending = (v: HTMLVideoElement) => {
  const p = pendingSeek.get(v);
  if (p == null) return;
  pendingSeek.delete(v);
  if (Math.abs(v.currentTime - p) > 0.05) v.currentTime = p;
};
const hasFrame = (v: HTMLVideoElement) => {
  if (v.readyState >= 2) framed.add(v);
  return framed.has(v);
};
/** start following an element's first frame (before its source is set, so no `loadeddata` goes unseen) */
function watchFilm(v: HTMLVideoElement) {
  if (watched.has(v)) return;
  watched.add(v);
  // any sign of a frame lands a waiting seek (`loadeddata` is the one that counts; the others are the safety net)
  const seen = () => {
    if (hasFrame(v)) landPending(v);
  };
  for (const ev of ['loadeddata', 'canplay', 'playing', 'seeked', 'timeupdate']) v.addEventListener(ev, seen);
  // a new source (or none): its first frame is still to come, and a seek meant for the last one is void
  v.addEventListener('emptied', () => {
    framed.delete(v);
    pendingSeek.delete(v);
  });
}
export function seekFilm(v: HTMLVideoElement, t: number) {
  watchFilm(v);
  const d = v.duration;
  const to = Math.max(0, Number.isFinite(d) && d > 0 ? Math.min(d - 0.05, t) : t);
  if (hasFrame(v)) {
    pendingSeek.delete(v);
    if (Math.abs(v.currentTime - to) > 0.05) v.currentTime = to;
    return;
  }
  pendingSeek.set(v, to);
}

/** films whose stream is all in (hls.js signalled its end): their duration is now the real end, not the playlist's */
const complete = new WeakSet<HTMLVideoElement>();
/** has an hls.js stream buffered its last fragment? (then the <video>'s duration is where it really ends) */
export const streamComplete = (v: HTMLVideoElement) => complete.has(v);

/** where a film is, counting a seek still waiting for its first frame (it lands here if nothing else landed it) */
export const filmTime = (v: HTMLVideoElement) => {
  if (pendingSeek.has(v) && hasFrame(v)) landPending(v);
  return pendingSeek.get(v) ?? v.currentTime;
};

/** how long a stall lasts before the spinner comes up (ms): a quick refill or seek shows nothing */
const BUFFERING_AFTER_MS = 900;
const SCENE_STALL_MS = 15000;

/** the registry of the films' code (src/videos), loaded only when a player needs a score: most never do */
const videos = () => import('../videos/index.ts').then((m) => m.VIDEOS);

/**
 * Live player: renders a code music video in real time, composed natively
 * for whatever shape its container is (a phone held upright gets a vertical
 * composition, not a letterbox).
 */
export const Player = forwardRef<PlayerHandle, { videoId: string; onState?: (s: PlayerState) => void; onEnded?: () => void; autoPlay?: boolean }>(
  function Player({ videoId, onState, onEnded, autoPlay }, ref) {
    const cv = useRef<HTMLCanvasElement>(null);
    const box = useRef<HTMLDivElement>(null);
    const audio = useRef<HTMLAudioElement | null>(null);
    const st = useRef<PlayerState>({ t: 0, duration: 1, playing: false, sections: [], ready: false });
    const [err, setErr] = useState<string | null>(null);
    const cbs = useRef({ onState, onEnded });
    cbs.current = { onState, onEnded };

    useImperativeHandle(ref, () => ({
      play: () => {
        const a = audio.current;
        if (!a) return;
        a.play().catch(() => {});
      },
      pause: () => audio.current?.pause(),
      toggle: () => {
        const a = audio.current;
        if (!a) return;
        if (a.paused) a.play().catch(() => {});
        else a.pause();
      },
      seek: (t: number) => {
        const a = audio.current;
        if (a) a.currentTime = Math.max(0, Math.min(st.current.duration, t));
        st.current.t = t;
      },
    }));

    useEffect(() => {
      let alive = true;
      let raf = 0;
      let lv: LoadedVideo | null = null;
      let stage: Stage | null = null;
      const a = new Audio();
      a.preload = 'auto';
      audio.current = a;
      (window as any).__audio = a; // debugging aid
      const ro = new ResizeObserver(() => resize());
      function resize() {
        if (!stage || !box.current) return;
        const r = box.current.getBoundingClientRect();
        const dpr = Math.min(1.75, devicePixelRatio);
        stage.resize(r.width * dpr, r.height * dpr);
      }
      (async () => {
        try {
          await loadFonts('/fonts/');
          const loader = (await videos())[videoId];
          if (!loader) throw new Error('no video');
          const def = await loader();
          lv = await loadVideo(def);
          if (!alive) return;
          stage = new Stage(cv.current!);
          a.src = def.audio.src;
          a.onended = () => cbs.current.onEnded?.();
          st.current.duration = lv.duration;
          st.current.sections = def.score.sections.map((s) => ({ t0: lv!.clock.T(s.bar), label: s.label }));
          st.current.ready = true;
          ro.observe(box.current!);
          resize();
          if (autoPlay) a.play().catch(() => {});
          const loop = () => {
            if (!alive || !lv || !stage) return;
            raf = requestAnimationFrame(loop);
            // follow the audio clock even while paused, so any seek shows immediately
            const t = a.readyState > 0 ? a.currentTime : st.current.t;
            st.current.t = t;
            st.current.playing = !a.paused;
            lv.clock.at(t);
            stage.begin(t);
            def.render(stage, lv.clock, lv.ctx);
            stage.end();
            cbs.current.onState?.({ ...st.current });
          };
          loop();
        } catch (e) {
          setErr(String((e as Error).message ?? e));
        }
      })();
      return () => {
        alive = false;
        cancelAnimationFrame(raf);
        ro.disconnect();
        a.pause();
        a.src = '';
      };
    }, [videoId]);

    return (
      <div ref={box} style={{ position: 'absolute', inset: 0 }}>
        <canvas ref={cv} className="video" />
        {err && <div className="mono" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>video unavailable: {err}</div>}
      </div>
    );
  },
);

/** Only June and Felix have compact, whole-file backups on the interludes host. */
export const hasSceneBackup = (film: Film) =>
  !!film.fallback?.landscape.startsWith('https://iabied-interludes-2.pages.dev/play/book-');

/**
 * Film player: plays a rendered Cinema film (the videos are too heavy to
 * render live on a phone). Picks the 9:16 cut when the frame is taller than
 * it is wide, and keeps the position when the shape changes.
 */
export const FilmPlayer = forwardRef<
  PlayerHandle,
  {
    film: Film;
    onState?: (s: PlayerState) => void;
    onEnded?: () => void;
    autoPlay?: boolean;
    /**
     * read-along lyrics drawn live (src/i18n/overlay.ts): in `lang` other than English the player plays the
     * `clean` cut (no burned-in lyrics) with the lyrics drawn over it; with no clean cut it plays `film` as is.
     * `burned`: the film wholly rendered in that language (src/i18n/films.ts langFilm): it plays alone, nothing drawn over it
     */
    lyrics?: { song: string; lang: string; clean: Film | null; burned?: Film | null };
    /** the still the <video> shows before its first frame (and in the phone's own full-screen player) */
    poster?: string;
    /** load the score for section ticks (default true). The song page passes false: the score module is the whole
     * film's code, and the page takes its ticks from the lyrics' timing instead */
    score?: boolean;
    /** 'none': fetch nothing until the first play or seek (the song page, where most visits read before they
     * watch); 'auto' (default) starts buffering at once (the Show, which plays straight through) */
    preload?: 'auto' | 'none';
    /**
     * play in a <video> borrowed from this pool instead of one of its own (the Show: one element reused for every
     * item, so phones let the next item load and start with sound without a tap; src/site/media-pool.ts)
     */
    pool?: MediaPool;
  }
>(
  function FilmPlayer({ film, onState, onEnded, autoPlay, lyrics, poster, score = true, preload = 'auto', pool }, ref) {
    const vid = useRef<HTMLVideoElement | null>(null);
    // a pooled element is this player's for its whole life: a new cut, the fallback or a retry reuses it
    const [pooled] = useState(() => pool?.take() ?? null);
    if (pooled) vid.current = pooled;
    const host = useRef<HTMLDivElement>(null);
    // preload 'none': hls.js waits for the first play or seek (Safari's own HLS honours preload="none")
    const wantLoad = useRef(preload !== 'none');
    const hlsRef = useRef<HlsPlayer | null>(null);
    const startLoad = (at?: number) => {
      if (wantLoad.current) return;
      wantLoad.current = true;
      hlsRef.current?.startLoad(at);
    };
    const box = useRef<HTMLDivElement>(null);
    // the frame's shape, measured before any stream is attached (null until then): a phone held upright used to
    // start the 16:9 cut and switch a frame later, and the replaced element kept downloading it (about 3 MB a film)
    const [portrait, setPortrait] = useState<boolean | null>(null);
    const [err, setErr] = useState<string | null>(null);
    /** the film wants to play and is waiting for data (a quiet spinner: a stall must never look like a freeze) */
    const [buffering, setBuffering] = useState(false);
    const [useFallback, setUseFallback] = useState(false);
    const sceneBackup = hasSceneBackup(film);
    const [cleanFailed, setCleanFailed] = useState(false);
    const [burnedFailed, setBurnedFailed] = useState(false);
    /** where to pick up when the <video> is replaced (a new cut, the fallback, Try again) */
    const resume = useRef<{ t: number; playing: boolean } | null>(null);
    // Try again after a failure: the stream again, from where the film was (a new attempt remounts the <video>)
    const [attempt, setAttempt] = useState(0);
    /** hls.js gave up on this element: the browser's own player, if it has one, gets the next attempt */
    const triedNative = useRef(false);
    const nativeRetries = useRef(0);
    const retry = () => {
      resume.current = { t: st.current.t, playing: true };
      triedNative.current = false;
      setErr(null);
      setUseFallback(false);
      setCleanFailed(false);
      setBurnedFailed(false);
      setAttempt((a) => a + 1);
    };
    const st = useRef<PlayerState>({ t: 0, duration: 1, playing: false, sections: [], ready: false });
    const cbs = useRef({ onState, onEnded });
    cbs.current = { onState, onEnded };
    // A failed native retry has no metadata. Its paused, zero-time element
    // must not overwrite the scene's last position before the MP4 arrives.
    const remember = () => {
      if (sceneBackup && resume.current) return;
      resume.current = { t: st.current.t, playing: st.current.playing };
    };
    // live lyrics over the clean cut (any language but English; English too with ?livelyrics=1), or English drawn
    // over the burned-in cut with ?livelyrics=over (the two must coincide: the sync and parity check)
    const burned = lyrics && lyrics.lang !== 'en' && !burnedFailed ? lyrics.burned ?? null : null;
    const live = !burned && !!lyrics?.clean && !cleanFailed && (lyrics.lang !== 'en' || LIVE_ENGLISH === '1');
    const over = !live && !!lyrics && LIVE_ENGLISH === 'over';
    const set = burned ?? (live ? lyrics!.clean! : useFallback && film.fallback ? film.fallback : film);
    const src = !set.portrait ? set.landscape : portrait == null ? null : portrait ? set.portrait : set.landscape;

    useImperativeHandle(ref, () => ({
      play: () => {
        startLoad();
        if (sceneBackup && resume.current) resume.current.playing = true;
        void vid.current?.play().catch(() => {});
      },
      pause: () => {
        if (sceneBackup && resume.current) resume.current.playing = false;
        vid.current?.pause();
      },
      toggle: () => {
        const v = vid.current;
        if (!v) return;
        if (v.paused) {
          startLoad();
          v.play().catch(() => {});
        } else v.pause();
      },
      seek: (t: number) => {
        const v = vid.current;
        // (the stream's first fetch goes straight to the place, not to the film's start)
        startLoad(t);
        if (v) seekFilm(v, t);
        st.current.t = t;
      },
      nativeFullscreen: () => {
        const v = vid.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
        v?.webkitEnterFullscreen?.();
      },
      video: () => vid.current,
    }));

    // section markers from the score (optional)
    useEffect(() => {
      let alive = true;
      if (score && film.score) {
        const id = film.score;
        videos()
          .then((all) => all[id]?.())
          .then((def) => def && loadClock(def.score, def.audio).then(({ clock }) => {
            if (alive) st.current.sections = def.score.sections.map((s) => ({ t0: clock.T(s.bar), label: s.label }));
          }))
          .catch(() => {});
      }
      return () => {
        alive = false;
      };
    }, [film.score, score]);

    // shape: portrait cut when the frame is taller than wide (measured at once, then on every resize)
    useLayoutEffect(() => {
      const measure = () => {
        const r = box.current?.getBoundingClientRect();
        if (r) setPortrait(r.height > r.width * 1.05);
      };
      measure();
      const ro = new ResizeObserver(measure);
      if (box.current) ro.observe(box.current);
      return () => ro.disconnect();
    }, []);

    // keep time and play state across a source switch
    useEffect(() => {
      // the element remounts on a new src: carry over the last known position and state
      if (st.current.ready) remember();
    }, [src]);

    useEffect(() => {
      const v = vid.current;
      // no source until the frame's shape is known (the layout effect above measures it before the first paint)
      if (!v || !src) return;
      watchFilm(v);
      let raf = 0;
      let waitingSince = 0;
      let waitingShown = false;
      const sceneStream = sceneBackup && !useFallback && src.endsWith('.m3u8');
      let stalledSince = 0;
      let lastAt = 0;
      const tick = () => {
        raf = requestAnimationFrame(tick);
        const previous = st.current.t;
        st.current.t = filmTime(v);
        st.current.playing = !v.paused;
        if (Number.isFinite(v.duration) && v.duration > 0) st.current.duration = v.duration;
        cbs.current.onState?.({ ...st.current });
        // (before the first frame the page has its own waiting state)
        const now = performance.now();
        const wait = !v.paused && !v.ended && (v.seeking || v.readyState < 3) && hasFrame(v);
        if (wait && !waitingSince) waitingSince = now;
        if (!wait) waitingSince = 0;
        // On a phone the playlist may load and play, then a segment never
        // arrives. Switch only after a continuous, visible stall at one point.
        if (sceneStream) {
          if (!wait || document.hidden || previous !== st.current.t || now - lastAt > 3000) {
            stalledSince = 0;
          } else if (!stalledSince) {
            stalledSince = now;
          } else if (now - stalledSince >= SCENE_STALL_MS) {
            stalledSince = 0;
            void networkDown().then((down) => {
              if (dead || down || document.hidden || v.paused || v.ended || v.error ||
                filmTime(v) !== previous || (!v.seeking && v.readyState >= 3)) return;
              remember();
              setUseFallback(true);
            });
          }
          lastAt = now;
        }
        const show = wait && now - waitingSince > BUFFERING_AFTER_MS;
        if (show !== waitingShown) {
          waitingShown = show;
          setBuffering(show);
        }
      };
      const meta = () => {
        st.current.ready = true;
        const r = resume.current;
        if (r) {
          seekFilm(v, r.t);
          if (r.playing) v.play().catch(() => {});
          resume.current = null;
        } else if (autoPlay) v.play().catch(() => {});
      };
      const end = () => cbs.current.onEnded?.();
      /** the same stream again from where the film was (a new attempt remounts or re-sources the <video>) */
      const again = () => {
        remember();
        setAttempt((a) => a + 1);
      };
      const fail = () => {
        if (dead) return;
        if (sceneBackup && st.current.ready) remember();
        // the network itself is out: nothing has failed. Wait for it and carry on (hls.js rarely gets this far: it keeps retrying)
        void networkDown().then((down) => {
          if (dead) return;
          if (down) {
            cancelWait?.();
            cancelWait = waitForNetwork(again);
            return;
          }
          if (usedHlsJs && !triedNative.current && v.canPlayType('application/vnd.apple.mpegurl')) {
            // hls.js can't play it here: the browser's own player gets a turn before the fallbacks
            triedNative.current = true;
            again();
          } else if (burned) {
            // the language's own film is unavailable: its clean cut with the lyrics drawn live, then English
            resume.current = { t: st.current.t, playing: st.current.playing };
            triedNative.current = false;
            setBurnedFailed(true);
          } else if (live) {
            // the clean cut is unavailable: the film with its English lyrics
            resume.current = { t: st.current.t, playing: st.current.playing };
            triedNative.current = false;
            setCleanFailed(true);
          } else if (!useFallback && film.fallback) {
            remember();
            triedNative.current = false;
            setUseFallback(true);
          } else setErr('unavailable');
        });
      };
      // an error on the element itself. hls.js sees these too and restarts its decoder (its fatal errors reach `fail`);
      // the browser's own player gets the stream again from the same place a few times once it has played
      const onError = () => {
        if (hlsRef.current) return;
        if (src.endsWith('.m3u8') && st.current.ready && nativeRetries.current < (sceneBackup ? 1 : 4)) {
          if (sceneBackup) remember();
          nativeRetries.current++;
          window.setTimeout(() => !dead && again(), 800 * nativeRetries.current);
          return;
        }
        fail();
      };
      const playingOk = () => {
        nativeRetries.current = 0;
      };
      v.addEventListener('loadedmetadata', meta);
      v.addEventListener('ended', end);
      v.addEventListener('error', onError);
      v.addEventListener('playing', playingOk);
      // HLS: hls.js wherever Media Source Extensions exist (adaptive 360p-1080p, a large buffer, recovery), the browser's
      // own player on Apple's browsers (AirPlay) and where there's nothing else (src/site/stream.ts)
      let dead = false;
      let cancelWait: (() => void) | null = null;
      let releaseScene: (() => void) | undefined;
      let usedHlsJs = false;
      // AirPlay and remote playback stay open on the element (set before its source; Safari reads it at load)
      v.setAttribute('x-webkit-airplay', 'allow');
      // what it's playing, for the checks in tools/site (hls.js's source is an opaque blob:)
      v.dataset.stream = src;
      if (pooled) {
        v.preload = wantLoad.current ? 'auto' : 'none';
        if (poster) v.poster = poster;
      }
      if (src.endsWith('.m3u8') && !triedNative.current && !playsHlsNatively(v)) {
        usedHlsJs = true;
        import('hls.js').then(({ default: Hls }) => {
          if (dead) return;
          if (!Hls.isSupported()) return fail();
          hlsRef.current = startHls(Hls, v, src, {
            autoStartLoad: wantLoad.current,
            // a new cut, a retry or the language switch: fetch from the film's place, not from its start
            startPosition: resume.current?.t,
            onComplete: () => complete.add(v),
            giveUp: fail,
          });
          // the stream player couldn't be fetched (offline, or a deploy replaced it): the MP4 fallback needs none
        }).catch(fail);
      } else if (useFallback && sceneBackup) {
        // These June and Felix MP4s are each under 24 MiB. Pages returns a
        // whole file for Safari's two-byte probe. Give WebKit a seekable
        // local object only after the scene's adaptive stream has failed.
        const request = new AbortController();
        let local = '';
        releaseScene = () => {
          request.abort();
          if (local) URL.revokeObjectURL(local);
        };
        void fetch(src, { signal: request.signal })
          .then(response => {
            if (!response.ok) throw Error('Missing scene video');
            return response.blob();
          })
          .then(file => {
            if (dead) return;
            local = URL.createObjectURL(file);
            v.src = local;
          })
          .catch(fail);
      } else {
        v.src = src;
      }
      // A native player can sit on a missing manifest without raising an
      // error. Give a scene time to fetch its backup before audio takes over.
      const firstPicture = sceneStream && wantLoad.current
        ? window.setTimeout(() => {
            if (!dead && !hasFrame(v) && (!v.paused || !v.readyState)) fail();
          }, SCENE_STALL_MS)
        : undefined;
      const stopWatch = watchPlayback(v, { hls: () => hlsRef.current, reload: again });
      tick();
      return () => {
        dead = true;
        window.clearTimeout(firstPicture);
        stopWatch();
        cancelWait?.();
        complete.delete(v);
        hlsRef.current?.destroy();
        hlsRef.current = null;
        cancelAnimationFrame(raf);
        v.removeEventListener('loadedmetadata', meta);
        v.removeEventListener('ended', end);
        v.removeEventListener('error', onError);
        v.removeEventListener('playing', playingOk);
        // this element is being replaced (another cut, the fallback, a retry) or unmounted: a native stream or MP4
        // keeps downloading after it leaves the page unless its source is cleared (hls.js clears its own)
        if (v.hasAttribute('src')) {
          v.removeAttribute('src');
          v.load();
        }
        releaseScene?.();
      };
    }, [src, attempt]);

    // the borrowed element: into the frame before the first paint, back to the pool (stopped, buffers freed) after the
    // stream above has let go of it
    useLayoutEffect(() => {
      if (!pooled) return;
      pooled.className = 'video';
      Object.assign(pooled.style, { width: '100%', height: '100%', objectFit: 'contain', display: 'block' });
      host.current?.appendChild(pooled);
    }, []);
    useEffect(
      () => () => {
        if (!pooled) return;
        pendingSeek.delete(pooled);
        pool?.give(pooled);
      },
      [],
    );

    return (
      <div ref={box} style={{ position: 'absolute', inset: 0, background: '#05070b' }}>
        {pooled ? (
          <div ref={host} style={{ position: 'absolute', inset: 0 }} />
        ) : (
          <video
            ref={vid}
            key={`${src}#${attempt}`}
            playsInline
            preload={wantLoad.current ? 'auto' : 'none'}
            poster={poster}
            className="video"
            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
          />
        )}
        {buffering && !err && <span className="film-buffering" aria-hidden="true" />}
        {(live || over) && src && (
          <LyricOverlay video={vid} song={lyrics!.song} lang={live ? lyrics!.lang : 'en'} portrait={!!portrait && !!set.portrait} srcKey={src} />
        )}
        {err && (
          // data-film-failed: the Show skips a film that can't play (ShowSlot.tsx)
          <div className="film-failed" role="alert" data-film-failed="">
            <strong>{FILM_ERROR.title}</strong>
            <p>{FILM_ERROR.line}</p>
            <button type="button" className="k-btn k-btn-ghost k-btn-small" onClick={(e) => { e.stopPropagation(); retry(); }}>{FILM_ERROR.retry}</button>
          </div>
        )}
      </div>
    );
  },
);
