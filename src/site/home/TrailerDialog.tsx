import { useEffect, useRef, useState } from 'react';
import { browserLang, LANGS, pickedLang, saveLang } from '../../i18n/langs.ts';
import { useInertOutside } from '../kit/modal.ts';
import { TRAILER_LANGS, trailerIn } from './media.ts';

/** Full-screen trailer with sound, opened by an explicit click. HLS (hls.js, or Safari's own player),
 * the 9:16 cut on tall screens, and a curtain call with the next step when it ends. The words (captions and cards)
 * come in the visitor's language: the one they picked for the read-along lyrics, else their browser's; a switch in
 * the player changes it (and remembers it for the lyrics too), carrying on from the same moment. */
export function TrailerDialog({ onClose }: { onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // the button that opened it, to give focus back on close (read before the page behind goes inert, which blurs it)
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  // a modal: the page behind can't take focus or clicks while it's open
  useInertOutside(box);
  const resumeAt = useRef(0);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [aspect] = useState<'landscape' | 'portrait'>(() => (innerHeight > innerWidth * 1.1 ? 'portrait' : 'landscape'));
  const [lang, setLang] = useState(() => {
    const l = pickedLang() ?? browserLang();
    return TRAILER_LANGS.includes(l) ? l : 'en';
  });
  const src = trailerIn(lang);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const t = trailerIn(lang);
    let hls: { destroy(): void } | null = null, gone = false;
    // a language switch mid-play picks up where the last cut was
    const resume = () => { if (resumeAt.current > 0) { v.currentTime = resumeAt.current; resumeAt.current = 0; } };
    v.addEventListener('loadedmetadata', resume);
    // the stream first; if it fails (Safari's own player too), the MP4; only if that fails, the message
    let onMp4 = false;
    const fallback = () => { if (!gone) { onMp4 = true; v.src = t.mp4[aspect]; void v.play().catch(() => {}); } };
    const broke = () => {
      if (gone) return;
      if (onMp4) setFailed(true);
      else if (v.src.endsWith('.m3u8')) fallback(); // native HLS (hls.js reports its own errors below)
    };
    const ok = () => setFailed(false);
    v.addEventListener('error', broke);
    v.addEventListener('playing', ok);
    if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = t.hls[aspect];
      void v.play().catch(() => {});
    } else {
      import('hls.js').then(({ default: Hls }) => {
        if (gone) return;
        if (!Hls.isSupported()) return fallback();
        const h = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 30, startLevel: -1 });
        h.on(Hls.Events.ERROR, (_e, data) => { if (data.fatal) { h.destroy(); hls = null; fallback(); } });
        h.loadSource(t.hls[aspect]);
        h.attachMedia(v);
        hls = h;
        void v.play().catch(() => {});
      }).catch(fallback);
    }
    return () => {
      gone = true;
      v.removeEventListener('loadedmetadata', resume);
      v.removeEventListener('error', broke);
      v.removeEventListener('playing', ok);
      hls?.destroy(); v.pause(); v.removeAttribute('src'); v.load();
    };
  }, [aspect, lang]);

  const pick = (id: string) => {
    if (id === lang) return;
    const v = video.current;
    resumeAt.current = v && !v.ended ? v.currentTime : 0;
    saveLang(id);
    setEnded(false);
    setFailed(false);
    setLang(id);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    close.current?.focus({ preventScroll: true });
    return () => { removeEventListener('keydown', key); opener?.focus?.({ preventScroll: true }); };
  }, [onClose, opener]);

  const replay = () => { const v = video.current; if (!v) return; setEnded(false); v.currentTime = 0; void v.play(); };

  return (
    <div ref={box} className={`hm-player ${aspect}`} role="dialog" aria-modal="true" aria-label="Trailer">
      <video ref={video} className="hm-player-video" controls playsInline autoPlay poster={src.still[aspect]}
        onEnded={() => setEnded(true)} onPlay={() => setEnded(false)} />
      {TRAILER_LANGS.length > 0 && <div className="hm-player-langs" role="radiogroup" aria-label="Subtitles">
        {LANGS.filter((l) => l.id === 'en' || TRAILER_LANGS.includes(l.id)).map((l) => (
          <button key={l.id} lang={l.id} role="radio" aria-checked={lang === l.id} className={lang === l.id ? 'on' : ''} onClick={() => pick(l.id)}>
            {l.label}
          </button>
        ))}
      </div>}
      <button ref={close} className="hm-player-close" onClick={onClose} aria-label="Close the trailer">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="1.6" /></svg>
      </button>
      {failed && <p className="hm-player-error">The trailer couldn't load. Check your connection, then close and try again.</p>}
      {ended && (
        <div className="hm-player-end">
          <p className="hm-player-end-line">That was two and a half minutes.<br /><em>The whole night is waiting.</em></p>
          <div className="hm-player-end-actions">
            <a className="k-btn k-btn-primary" href="/show" onClick={onClose}>Watch the musical</a>
            <button className="k-btn k-btn-ghost" onClick={replay}>Play it again</button>
          </div>
        </div>
      )}
    </div>
  );
}
