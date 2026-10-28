import { useEffect, useRef, useState } from 'react';
import { trailer } from './media.ts';

/** Full-screen trailer with sound, opened by an explicit click. HLS (hls.js, or Safari's own player),
 * the 9:16 cut on tall screens, and a curtain call with the next step when it ends. */
export function TrailerDialog({ onClose }: { onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [aspect] = useState<'landscape' | 'portrait'>(() => (innerHeight > innerWidth * 1.1 ? 'portrait' : 'landscape'));

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    let hls: { destroy(): void } | null = null, gone = false;
    const fallback = () => { if (!gone) { v.src = trailer.mp4[aspect]; void v.play().catch(() => {}); } };
    if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = trailer.hls[aspect];
      void v.play().catch(() => {});
    } else {
      import('hls.js').then(({ default: Hls }) => {
        if (gone) return;
        if (!Hls.isSupported()) return fallback();
        const h = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 30, startLevel: -1 });
        h.on(Hls.Events.ERROR, (_e, data) => { if (data.fatal) { h.destroy(); hls = null; fallback(); } });
        h.loadSource(trailer.hls[aspect]);
        h.attachMedia(v);
        hls = h;
        void v.play().catch(() => {});
      }).catch(fallback);
    }
    return () => { gone = true; hls?.destroy(); v.pause(); v.removeAttribute('src'); v.load(); };
  }, [aspect]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    const prev = document.activeElement as HTMLElement | null;
    close.current?.focus({ preventScroll: true });
    return () => { removeEventListener('keydown', key); prev?.focus?.({ preventScroll: true }); };
  }, [onClose]);

  const replay = () => { const v = video.current; if (!v) return; setEnded(false); v.currentTime = 0; void v.play(); };

  return (
    <div className={`hm-player ${aspect}`} role="dialog" aria-modal="true" aria-label="Trailer">
      <video ref={video} className="hm-player-video" controls playsInline autoPlay poster={trailer.still[aspect]}
        onEnded={() => setEnded(true)} onPlay={() => setEnded(false)} onError={() => setFailed(true)} />
      <button ref={close} className="hm-player-close" onClick={onClose} aria-label="Close the trailer">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="1.6" /></svg>
      </button>
      {failed && <p className="hm-player-error">The trailer couldn't load. Check your connection, then close and try again.</p>}
      {ended && (
        <div className="hm-player-end">
          <p className="hm-player-end-line">That was two minutes.<br /><em>The whole night is waiting.</em></p>
          <div className="hm-player-end-actions">
            <a className="hm-btn hm-btn-primary" href="#/show" onClick={onClose}>Watch the musical</a>
            <button className="hm-btn hm-btn-ghost" onClick={replay}>Play it again</button>
          </div>
        </div>
      )}
    </div>
  );
}
