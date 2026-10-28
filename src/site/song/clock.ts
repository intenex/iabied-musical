import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { PlayerState } from '../Player.tsx';

/**
 * The film's clock for the song page. FilmPlayer reports its state on every animation frame (`onState`, time
 * from `filmTime()`: the <video>'s own currentTime, counting a seek still waiting for its first frame, which
 * keeps iPhone's native HLS honest). The page keeps that in this store instead of React state, so a frame
 * re-renders nothing; each part subscribes to just what it shows (the libretto to its lit words, the transport
 * to whole seconds).
 */
export type FilmClock = {
  get(): PlayerState;
  set(s: PlayerState): void;
  subscribe(f: () => void): () => void;
};

const IDLE: PlayerState = { t: 0, duration: 0, playing: false, sections: [], ready: false };

export function createClock(): FilmClock {
  let s = IDLE;
  const subs = new Set<() => void>();
  return {
    get: () => s,
    set: (n) => {
      s = n;
      subs.forEach((f) => f());
    },
    subscribe: (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
  };
}

/** a value derived from the clock; the component re-renders only when it changes (by `eq`) */
export function useClock<T>(clock: FilmClock, select: (s: PlayerState) => T, eq: (a: T, b: T) => boolean = Object.is): T {
  const last = useRef<{ v: T } | null>(null);
  const read = () => {
    const v = select(clock.get());
    if (last.current && eq(last.current.v, v)) return last.current.v;
    last.current = { v };
    return v;
  };
  return useSyncExternalStore(clock.subscribe, read, read);
}

/** run `f` on every clock tick (for direct DOM writes such as the scrub bar's fill) */
export function useClockEffect(clock: FilmClock, f: (s: PlayerState) => void) {
  const cb = useRef(f);
  cb.current = f;
  useEffect(() => {
    const run = () => cb.current(clock.get());
    run();
    return clock.subscribe(run);
  }, [clock]);
}

/** prefers-reduced-motion, live */
export function useReducedMotion(): boolean {
  const [r, setR] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setR(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return r;
}

/** a media query, live */
export function useMedia(q: string): boolean {
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
}
