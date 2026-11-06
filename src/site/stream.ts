/**
 * How the site plays a stream, in one place: which player takes it, how much it buffers, how it survives a bad
 * network or weak hardware, and the watchdog that unsticks a film that should be moving. FilmPlayer, the trailer and
 * the hero use it. The evidence behind each number is in docs/progress/site-player.md; `tools/site/playbacklab.mts`
 * measures it.
 *
 * The player: hls.js wherever Media Source Extensions exist; the browser's own HLS only on Apple's browsers (where it
 * gives AirPlay, and on iPhone is the only choice) and on a browser with nothing else. canPlayType alone can't decide
 * this: Chrome has answered "maybe" for HLS since about version 142, and its built-in player has no adaptive-quality
 * control, a small buffer and no recovery we can steer.
 */
import type { HlsConfig, LoaderResponse, LoadPolicy, RetryConfig } from 'hls.js';
import { bandwidthGuess } from './home/media.ts';

export type HlsCtor = typeof import('hls.js').default;
export type HlsPlayer = InstanceType<HlsCtor>;

type Nav = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

const debugOn = () => {
  try {
    return new URLSearchParams(location.search).has('playerdebug');
  } catch {
    return false;
  }
};
/** `?playerdebug`: every decision to the console and to window.__player.log. Nothing otherwise */
const DEBUG = typeof location !== 'undefined' && debugOn();
function note(...a: unknown[]) {
  if (!DEBUG) return;
  const w = window as unknown as { __player?: { log: unknown[] } };
  (w.__player ??= { log: [] }).log.push(a);
  console.debug('[player]', ...a);
}

/** does this element play HLS with the browser's own player (rather than hls.js)? */
export function playsHlsNatively(v: HTMLMediaElement) {
  if (!v.canPlayType('application/vnd.apple.mpegurl')) return false;
  // Safari, and every browser on iOS (WebKit underneath)
  const apple = /^Apple/.test(navigator.vendor ?? '');
  const mse = 'MediaSource' in window || 'ManagedMediaSource' in window;
  return apple || !mse;
}

// ---------------------------------------------------------------- how much to keep
const MB = 1024 * 1024;
const phone = () => /Mobi|Android/i.test(navigator.userAgent);
/** a device that can hold two films' buffers for a long while (the Show starts the next item early on these) */
export const roomyDevice = () => !phone() && ((navigator as Nav).deviceMemory ?? 8) >= 4 && !(navigator as Nav).connection?.saveData;

/**
 * Seconds ahead, bytes ahead and seconds behind the play head. hls.js fills to the larger of `ahead` and the seconds
 * `bytes` holds at the rung's bitrate, up to maxMaxBufferLength: on a poor link the low rung's bytes reach much further,
 * so a bad connection builds the deepest cushion. Chrome keeps about 150 MB of video per source on a desktop (less on
 * a low-end phone) and throws away what's behind the play head first, so these stay inside what it allows.
 */
export function bufferBudget() {
  const n = navigator as Nav;
  const mem = n.deviceMemory ?? (phone() ? 3 : 8);
  if (n.connection?.saveData) return { ahead: 30, bytes: 20 * MB, behind: 30 };
  if (mem <= 2) return { ahead: 30, bytes: 25 * MB, behind: 20 };
  if (phone() || mem < 4) return { ahead: 60, bytes: 50 * MB, behind: 30 };
  return { ahead: 120, bytes: 120 * MB, behind: 90 };
}

// ---------------------------------------------------------------- waiting out a network drop
const RETRY_GAP_MS = 4000;
/**
 * A request that failed: never give up on a network failure (hls.js's own rule stops at status 0 while
 * navigator.onLine says true, which is what a flaky link looks like), and give up quickly only when the host answers
 * that the file isn't there.
 */
const hostSaidNo = (r?: LoaderResponse) => !!r?.code && r.code >= 400 && r.code < 500 && r.code !== 408 && r.code !== 429;
const patient: RetryConfig = {
  maxNumRetry: 1e6,
  retryDelayMs: 500,
  maxRetryDelayMs: RETRY_GAP_MS,
  backoff: 'exponential',
  shouldRetry: (_c, n, _t, r) => (hostSaidNo(r) ? n < 3 : true),
};
/** the stream's first request: a host that can't be reached (blocked, down) has to fail in the end, so the fallbacks get their turn; the network being out doesn't count */
const patientFirst: RetryConfig = {
  ...patient,
  shouldRetry: (_c, n, _t, r) => (hostSaidNo(r) ? n < 2 : navigator.onLine === false || n < 8),
};
const policy = (ttfb: number, load: number, retry: RetryConfig): LoadPolicy => ({
  default: { maxTimeToFirstByteMs: ttfb, maxLoadTimeMs: load, timeoutRetry: retry, errorRetry: retry },
});

/**
 * Is the network itself out (rather than the film's host)? The site's own origin answers if the link is up. A film
 * that "fails" while this is true hasn't failed: it waits (waitForNetwork) and carries on.
 */
export async function networkDown(): Promise<boolean> {
  if (navigator.onLine === false) return true;
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 6000);
    await fetch('/?net=' + Date.now(), { method: 'HEAD', cache: 'no-store', signal: c.signal });
    clearTimeout(t);
    return false;
  } catch {
    return true;
  }
}

/** call `fn` once the network is back; returns the cancel function */
export function waitForNetwork(fn: () => void): () => void {
  let live = true;
  let timer = 0;
  const check = async () => {
    clearTimeout(timer);
    if (!live) return;
    if (await networkDown()) {
      if (live) timer = window.setTimeout(check, RETRY_GAP_MS);
    } else if (live) {
      stop();
      fn();
    }
  };
  const stop = () => {
    live = false;
    clearTimeout(timer);
    removeEventListener('online', check);
  };
  addEventListener('online', check);
  timer = window.setTimeout(check, RETRY_GAP_MS);
  return stop;
}

// ---------------------------------------------------------------- hls.js
const bufferAhead = (v: HTMLMediaElement, t: number) => {
  for (let i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) <= t + 0.1 && v.buffered.end(i) > t) return v.buffered.end(i) - t;
  return 0;
};

/**
 * The last stream's measured bandwidth (bits/s), so the next film starts at the quality the link already carries
 * instead of testing it again (the Show's hand-offs went soft for a few seconds on every film).
 */
let lastBandwidth = 0;
/** the picture size (short side, px) hls.js has backed off to after dropped frames: this device, so every film keeps it */
let fpsCap = 0;

/** how readily it steps up to a better rung: this share of the measured bandwidth must cover the rung's peak */
const UP_FACTOR = 0.65;
/** seconds buffered ahead that count as a cushion, and as a deep one */
const CUSHION_S = 20;
const CUSHION_DEEP_S = 45;
/** at most this often, a buffered stretch is swapped for a better rung (ms); what's within this many seconds stays */
const CATCH_UP_GAP_MS = 45000;
const CATCH_UP_KEEP_S = 8;

const shortSide = (l: { width: number; height: number }) => Math.min(l.width || l.height, l.height || l.width);

function hlsConfig(o: { autoStartLoad?: boolean; startPosition?: number; budget?: Partial<ReturnType<typeof bufferBudget>> }): Partial<HlsConfig> {
  const b = { ...bufferBudget(), ...o.budget };
  const guess = lastBandwidth > 0 ? lastBandwidth : bandwidthGuess();
  return {
    // never fetch more pixels than the screen shows; step down for good when this device drops frames
    capLevelToPlayerSize: true,
    capLevelOnFPSDrop: true,
    fpsDroppedMonitoringPeriod: 5000,
    fpsDroppedMonitoringThreshold: 0.2,
    maxBufferLength: b.ahead,
    maxMaxBufferLength: 600,
    maxBufferSize: b.bytes,
    backBufferLength: b.behind,
    // conservative about stepping up (a large buffer holds whatever it's given; a step down is a visible loss)
    abrBandWidthFactor: 0.9,
    abrBandWidthUpFactor: UP_FACTOR,
    abrMaxWithRealBitrate: true,
    // start at the quality the last film measured (no 480p test fragment)
    abrEwmaDefaultEstimate: guess,
    abrEwmaDefaultEstimateMax: Math.max(5e6, guess),
    // (a first film on a link the browser already reports as good starts sharp too, not on a soft test rung)
    testBandwidth: lastBandwidth <= 0 && guess < 4e6,
    autoStartLoad: o.autoStartLoad ?? true,
    startPosition: o.startPosition && o.startPosition > 0 ? o.startPosition : -1,
    nudgeMaxRetry: 12,
    appendErrorMaxRetry: 6,
    fragLoadPolicy: policy(20000, 120000, patient),
    playlistLoadPolicy: policy(15000, 30000, patient),
    manifestLoadPolicy: policy(15000, 30000, patientFirst),
  };
}

/**
 * Play `src` in `v` through hls.js, with the site's buffer, retry and recovery rules. A network drop waits and carries
 * on; a decode error restarts the decoder at the same place, a few times; `giveUp` runs only when the stream truly can't
 * play here (the host says it isn't there, or the media keeps failing), so the caller's fallbacks get their turn.
 */
export function startHls(Hls: HlsCtor, v: HTMLVideoElement, src: string, o: { autoStartLoad?: boolean; startPosition?: number; budget?: Partial<ReturnType<typeof bufferBudget>>; giveUp: () => void; onComplete?: () => void }): HlsPlayer {
  const h = new Hls(hlsConfig(o));
  let mediaFails = 0;
  let cancelWait: (() => void) | null = null;
  let timer = 0;
  h.on(Hls.Events.BUFFER_EOS, () => o.onComplete?.());
  h.on(Hls.Events.FRAG_LOADED, () => {
    if (h.bandwidthEstimate > 0 && Number.isFinite(h.bandwidthEstimate)) lastBandwidth = h.bandwidthEstimate;
  });
  // a device that dropped frames at a size keeps to the size below it for the rest of the visit
  h.on(Hls.Events.MANIFEST_PARSED, () => {
    if (fpsCap > 0) h.levels.forEach((l, i) => shortSide(l) > fpsCap && h.trigger(Hls.Events.FPS_DROP_LEVEL_CAPPING, { level: Math.max(0, i - 1), droppedLevel: i }));
  });
  h.on(Hls.Events.FPS_DROP_LEVEL_CAPPING, (_e, d) => {
    const l = h.levels[d.level];
    if (l && !document.hidden) {
      const side = shortSide(l);
      if (!fpsCap || side < fpsCap) {
        fpsCap = side;
        note('dropped frames: capped at', fpsCap);
      }
    }
  });
  const resumeLoad = () => {
    // (no levels: the manifest never arrived, so ask for it again)
    if (h.levels?.length) h.startLoad(v.currentTime > 0 ? v.currentTime : -1);
    else h.loadSource(src);
  };
  h.on(Hls.Events.ERROR, (_e, data) => {
    if (DEBUG && (data.fatal || data.details !== 'bufferStalledError')) note('hls', data.fatal ? 'FATAL' : '', data.details);
    if (!data.fatal) return;
    if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
      if (++mediaFails > 4) return o.giveUp();
      // (a burst of failures gets a moment between restarts)
      clearTimeout(timer);
      timer = window.setTimeout(() => h.recoverMediaError(), mediaFails > 1 ? 700 : 0);
      return;
    }
    if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
      void networkDown().then((down) => {
        if (!down) return o.giveUp();
        cancelWait?.();
        cancelWait = waitForNetwork(resumeLoad);
      });
      return;
    }
    o.giveUp();
  });
  h.on(Hls.Events.DESTROYING, () => {
    cancelWait?.();
    clearTimeout(timer);
  });
  let nextCatchUp = 0;
  /** what's in the buffer: each fragment's place and rung */
  let parts: { start: number; end: number; level: number }[] = [];
  h.on(Hls.Events.FRAG_BUFFERED, (_e, { frag }) => {
    // a decoder that's working again earns its retries back
    mediaFails = 0;
    const t = v.currentTime;
    const ahead = bufferAhead(v, t);
    // a deep cushion earns a bolder step up: a rung the link only just carries drains it slowly, and the estimate steps back down long before it runs out
    h.config.abrBandWidthUpFactor = ahead > CUSHION_DEEP_S ? 0.85 : ahead > CUSHION_S ? 0.75 : UP_FACTOR;
    if (frag.type !== 'main') return;
    parts = parts.filter((p) => p.end > t && Math.abs(p.start - frag.start) > 1);
    parts.push({ start: frag.start, end: frag.end, level: frag.level });
    // The catch of a large buffer: a better rung the link can now carry would reach the screen only after everything
    // already buffered at the old one has played, up to two minutes later. So when the link comfortably carries it,
    // swap the buffered stretch ahead for the better picture (hls.js keeps what's about to play, so nothing stalls)
    const load = h.levels[h.loadLevel];
    const now = performance.now();
    if (!load || !h.autoLevelEnabled || v.paused || now < nextCatchUp || h.bandwidthEstimate * UP_FACTOR <= load.maxBitrate) return;
    const lower = parts.reduce((a, p) => a + (p.start > t + CATCH_UP_KEEP_S && p.level < h.loadLevel ? p.end - p.start : 0), 0);
    if (lower < CUSHION_S) return;
    nextCatchUp = now + CATCH_UP_GAP_MS;
    note('catch up:', lower, 's buffered below rung', h.loadLevel);
    h.nextLevel = -1;
  });
  h.loadSource(src);
  h.attachMedia(v);
  return h;
}

// ---------------------------------------------------------------- weak hardware: what's drawn over a playing film
/**
 * The load on this device, from the film's own dropped frames: 0 all the effects, 1 the costly ones off (the live
 * lyrics' bloom, the subtitles' glow), 2 plain (the live lyrics at low resolution with no additive blend). It only ever
 * rises during a visit: flickering back and forth would be worse than either.
 */
let load = 0;
const loadSubs = new Set<(n: number) => void>();
export const playbackLoad = () => load;
export function onPlaybackLoad(f: (n: number) => void) {
  loadSubs.add(f);
  return () => {
    loadSubs.delete(f);
  };
}
function raiseLoad() {
  if (load >= 2) return;
  load++;
  note('load', load);
  document.documentElement.dataset.playbackLoad = String(load);
  loadSubs.forEach((f) => f(load));
}

// ---------------------------------------------------------------- the watchdog
const nextBuffered = (v: HTMLMediaElement, t: number) => {
  for (let i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) > t) return v.buffered.start(i);
  return null;
};
const onScreen = (v: HTMLVideoElement) => {
  if (document.visibilityState !== 'visible') return false;
  const r = v.getBoundingClientRect();
  return r.width > 8 && r.height > 8 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
};

/** how long (s) before it acts on each kind of trouble */
const STUCK_S = 2.5;
const NO_DATA_S = 60;
const FROZEN_S = 3.5;
const CLOCK_WINDOW_S = 8;
/** the film's clock under this share of the wall clock, with plenty buffered: "playing super slowly" */
const SLOW_CLOCK = 0.8;
const NUDGE_GAP_MS = 6000;
const NUDGES_MAX = 4;

/**
 * Keep an eye on a film that should be playing: a film that isn't moving though it has data, is crawling behind the wall
 * clock (the media clock follows the audio device's, and a TV's HDMI audio can wake slowly or run in fits), or whose
 * picture has stopped while its sound runs on gets a nudge, gently at first. It never touches a film the viewer has
 * paused, and it gives up after a few tries rather than make things worse. When the audio output changes (HDMI or a
 * headset plugged in, AirPlay) it looks at the clock again straight away. It also feeds the dropped-frame load above.
 * Returns the stop function.
 */
export function watchPlayback(v: HTMLVideoElement, o: { hls?: () => HlsPlayer | null; reload?: () => void } = {}): () => void {
  let lastT = v.currentTime;
  let lastAt = performance.now();
  let stuck = 0;
  let starving = 0;
  let nudges = 0;
  let nextNudge = 0;
  let good = 0;
  // the clock window
  let winAt = lastAt;
  let winT = lastT;
  let winLow = false;
  let winLen = CLOCK_WINDOW_S;
  // the picture
  let frames = 0;
  let framesAt = lastAt;
  let framesT = lastT;
  // dropped frames, over about 5 s
  const q = v.getVideoPlaybackQuality();
  const q0 = { total: q.totalVideoFrames, dropped: q.droppedVideoFrames, at: lastAt };
  const hasVfc = 'requestVideoFrameCallback' in v;
  let vfc = 0;
  const onFrame = () => {
    frames++;
    vfc = v.requestVideoFrameCallback(onFrame);
  };
  if (hasVfc) vfc = v.requestVideoFrameCallback(onFrame);

  const reset = (now: number, t: number) => {
    stuck = starving = 0;
    winAt = framesAt = now;
    winT = framesT = t;
    winLow = false;
    winLen = CLOCK_WINDOW_S;
    frames = 0;
  };
  const nudge = (why: string, t: number, now: number) => {
    if (now < nextNudge || nudges >= NUDGES_MAX) return;
    nextNudge = now + NUDGE_GAP_MS;
    nudges++;
    note('nudge', nudges, why, 'at', t);
    if (nudges === 1) {
      // a seek flushes the decoders and the audio renderer and sets the clock going again from here
      v.currentTime = t + 0.04;
    } else if (nudges === 2) {
      v.pause();
      void v.play().catch(() => {});
      v.currentTime = t + 0.04;
    } else {
      const h = o.hls?.();
      if (h) h.recoverMediaError();
      else o.reload?.();
    }
    reset(now, t);
  };

  const tick = () => {
    const now = performance.now();
    const dt = (now - lastAt) / 1000;
    lastAt = now;
    const t = v.currentTime;
    const moved = t - lastT;
    lastT = t;
    // paused, ended, no source: nothing to watch. A gap in the ticks (a hidden tab, the laptop asleep): start again
    if (v.paused || v.ended || !v.currentSrc || v.playbackRate !== 1 || dt > 3) return reset(now, t);
    const ahead = bufferAhead(v, t);
    if (v.seeking || moved < 0.02) {
      stuck += dt;
      const next = v.seeking ? null : nextBuffered(v, t);
      if (!v.seeking && ahead > 0.5) {
        // data's there and the film isn't moving
        if (stuck > STUCK_S) nudge('stuck with data', t, now);
      } else if (next != null && next - t < 2 && stuck > STUCK_S) {
        // a hole in the buffer (hls.js steps over these itself; this is for the browser's own player)
        note('hole', t, next);
        v.currentTime = next + 0.05;
        stuck = 0;
      } else {
        // waiting for data. Both players keep fetching by themselves, and asking again would throw away a fragment
        // still on its way down a slow link, so only a wait this long gets a new start (and only with the network up)
        starving += dt;
        if (starving > NO_DATA_S) {
          starving = 0;
          void networkDown().then((down) => {
            if (down || v.paused) return;
            note('no data for', NO_DATA_S, 's: starting the stream again at', v.currentTime);
            const h = o.hls?.();
            if (h) h.startLoad(v.currentTime);
            else o.reload?.();
          });
        }
      }
      winAt = framesAt = now;
      winT = framesT = t;
      winLow = false;
      frames = 0;
      return;
    }
    stuck = starving = 0;
    // the clock against the wall clock, only over stretches with data well ahead (not a stall by another name)
    if (ahead < 2) winLow = true;
    const span = (now - winAt) / 1000;
    if (span >= winLen) {
      const rate = (t - winT) / span;
      if (!winLow && rate < SLOW_CLOCK) nudge(`clock at ${rate.toFixed(2)}x`, t, now);
      else if (rate > 0.95) good += span;
      winAt = now;
      winT = t;
      winLow = false;
      winLen = CLOCK_WINDOW_S;
    }
    // sound running, no new picture
    if (hasVfc && onScreen(v)) {
      if ((now - framesAt) / 1000 >= FROZEN_S) {
        if (frames === 0 && t - framesT > FROZEN_S * 0.7) nudge('picture frozen', t, now);
        frames = 0;
        framesAt = now;
        framesT = t;
      }
    } else {
      frames = 0;
      framesAt = now;
      framesT = t;
    }
    // a minute of good playback earns the nudges back
    if (good > 60) {
      good = 0;
      nudges = 0;
    }
    // this device's dropped frames
    if (document.visibilityState === 'visible' && now - q0.at > 5000) {
      const q1 = v.getVideoPlaybackQuality();
      const total = q1.totalVideoFrames - q0.total;
      const dropped = q1.droppedVideoFrames - q0.dropped;
      if (total >= 30 && dropped / total > 0.15) raiseLoad();
      q0.total = q1.totalVideoFrames;
      q0.dropped = q1.droppedVideoFrames;
      q0.at = now;
    }
  };
  const iv = window.setInterval(tick, 1000);

  // the audio output moved: look at the clock over the next few seconds instead of the usual window
  const devices = navigator.mediaDevices;
  const resettle = () => {
    note('audio output changed');
    nudges = 0;
    nextNudge = 0;
    winAt = performance.now();
    winT = v.currentTime;
    winLow = false;
    winLen = 3;
  };
  devices?.addEventListener?.('devicechange', resettle);

  return () => {
    clearInterval(iv);
    devices?.removeEventListener?.('devicechange', resettle);
    if (vfc) v.cancelVideoFrameCallback(vfc);
  };
}
