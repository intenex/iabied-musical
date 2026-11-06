import { useEffect, useRef, type RefObject } from 'react';

/**
 * The read-along lyrics drawn live over a film's <video> (src/i18n/overlay.ts), in the chosen language.
 * The drawing code loads only when this mounts. `srcKey` re-attaches it when the <video> element is replaced.
 */
export function LyricOverlay(p: { video: RefObject<HTMLVideoElement | null>; song: string; lang: string; portrait: boolean; srcKey: string }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    let detach = () => {};
    let live: { dispose(): void } | null = null;
    (async () => {
      let LiveLyrics: typeof import('../i18n/overlay.ts').LiveLyrics;
      try {
        ({ LiveLyrics } = await import('../i18n/overlay.ts'));
      } catch (e) {
        console.warn('live lyrics unavailable:', e);
        return;
      }
      if (!alive || !host.current) return;
      const l = new LiveLyrics(host.current);
      live = l;
      try {
        await l.load(p.song, p.lang, p.portrait ? 'portrait' : 'landscape');
      } catch (e) {
        console.warn('live lyrics unavailable:', e);
        return;
      }
      const v = p.video.current;
      if (!alive || !v) return;
      detach = l.attach(v, host.current);
    })();
    return () => {
      alive = false;
      detach();
      live?.dispose();
    };
  }, [p.song, p.lang, p.portrait, p.srcKey]);
  return <div ref={host} className="film-lyrics" aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />;
}
