import { useEffect, useRef, useState } from 'react';
import { bandwidthGuess, hero, lowBandwidth, trailer } from '../home/media.ts';
import { playsHlsNatively } from '../stream.ts';
import { whenSettled } from './settle.ts';

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const tall = () => matchMedia('(max-aspect-ratio: 4/5)').matches;

/** The silent hero film (lyric-free, the 9:16 cut on tall screens) behind a page's opening: the homepage's
 * hero and the Show's lobby. It streams as adaptive HLS: Safari plays it natively, other browsers through
 * hls.js, capped to the player's real pixel size and climbing to 4K when the connection can carry it.
 * Falls back to the plain MP4 loop. Reduced motion shows the poster still. The poster comes first (the page's
 * head preloads it, scripts/share-pages.ts); the stream starts once the page has settled (kit/settle.ts), so it
 * never holds up the page's code and type on a slow connection. */
export function HeroLoop({ paused, className = '' }: { paused: boolean; className?: string }) {
  const v = useRef<HTMLVideoElement>(null);
  const [aspect, setAspect] = useState<'landscape' | 'portrait'>(() => (tall() ? 'portrait' : 'landscape'));
  const [still] = useState(reducedMotion);
  useEffect(() => {
    const mq = matchMedia('(max-aspect-ratio: 4/5)');
    const on = () => setAspect(mq.matches ? 'portrait' : 'landscape');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  useEffect(() => {
    const el = v.current;
    if (!el || still) return;
    let hls: { destroy(): void } | null = null, gone = false;
    const mp4 = () => { if (!gone) { el.src = trailer.loop[aspect]; void el.play().catch(() => {}); } };
    const start = () => {
      if (lowBandwidth()) mp4();
      else if (playsHlsNatively(el)) {
        // Safari's own HLS: if the stream can't load, fall back to the MP4 loop
        el.addEventListener('error', () => { if (el.src.endsWith('.m3u8')) mp4(); }, { once: true });
        el.src = hero.hls[aspect]; void el.play().catch(() => {});
      }
      else {
        import('hls.js').then(({ default: Hls }) => {
          if (gone) return;
          if (!Hls.isSupported()) return mp4();
          const h = new Hls({
            capLevelToPlayerSize: true, // never fetch more pixels than the screen shows
            capLevelOnFPSDrop: true, // decoration: step down at once on a device that's dropping frames
            abrEwmaDefaultEstimate: bandwidthGuess(), // start near the connection's real speed, then adapt
            backBufferLength: 120, maxBufferLength: 40, // keep the whole loop, so it wraps without a stall
            startFragPrefetch: true,
          });
          h.on(Hls.Events.ERROR, (_e, data) => { if (data.fatal) { h.destroy(); hls = null; mp4(); } });
          h.loadSource(hero.hls[aspect]);
          h.attachMedia(el);
          hls = h;
          void el.play().catch(() => {});
        }).catch(mp4);
      }
    };
    const cancel = whenSettled(start);
    return () => { cancel(); gone = true; hls?.destroy(); el.removeAttribute('src'); el.load(); };
  }, [aspect, still]);
  useEffect(() => {
    const el = v.current;
    if (!el || still) return;
    const vis = () => { if (paused || document.hidden) el.pause(); else void el.play().catch(() => {}); };
    vis();
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [paused, still, aspect]);
  return (
    <div className={`k-film ${className}`.trim()}>
      <video ref={v} key={aspect} muted loop playsInline autoPlay={!still} preload={still ? 'none' : 'auto'}
        poster={hero.poster[aspect]} aria-hidden="true" tabIndex={-1} />
      <div className="k-film-shade" />
    </div>
  );
}
