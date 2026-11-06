import { useEffect, useRef, useState } from 'react';
import { currentLang, LANGS } from '../../i18n/langs.ts';
import { TRAILER } from '../copy/home.ts';
import { chooseLang } from '../copy/i18n.ts';
import { keyboardOnControl } from '../kit/keys.ts';
import { useInertOutside } from '../kit/modal.ts';
import { playsHlsNatively, startHls, watchPlayback, type HlsPlayer } from '../stream.ts';
import { TRAILER_LANGS, trailerIn } from './media.ts';

const shape = (): 'landscape' | 'portrait' => (innerHeight > innerWidth * 1.1 ? 'portrait' : 'landscape');

/** Full-screen trailer with sound, opened by an explicit click. HLS (hls.js, or Safari's own player),
 * the 9:16 cut on tall screens (a phone turned round changes cut at the same moment), and a curtain call with the next step when it ends. Keys: space or K, the arrows, F, Esc. The words (captions and cards)
 * come in the site's language (src/i18n/langs.ts currentLang); a switch in the player changes it for the whole site,
 * carrying on from the same moment. */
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
  const [aspect, setAspect] = useState(shape);
  const [lang, setLang] = useState(() => {
    const l = currentLang();
    return TRAILER_LANGS.includes(l) ? l : 'en';
  });
  const src = trailerIn(lang);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const t = trailerIn(lang);
    let hls: HlsPlayer | null = null, gone = false;
    // a language switch mid-play picks up where the last cut was
    const resume = () => { if (resumeAt.current > 0) { v.currentTime = resumeAt.current; resumeAt.current = 0; } };
    v.addEventListener('loadedmetadata', resume);
    // the stream first; if it fails (Safari's own player too), the MP4; only if that fails, the message
    let onMp4 = false;
    const fallback = () => { if (!gone) { hls?.destroy(); hls = null; onMp4 = true; v.src = t.mp4[aspect]; void v.play().catch(() => {}); } };
    const broke = () => {
      if (gone) return;
      if (onMp4) setFailed(true);
      else if (v.src.endsWith('.m3u8')) fallback(); // native HLS (hls.js reports its own errors through giveUp)
    };
    const ok = () => setFailed(false);
    v.addEventListener('error', broke);
    v.addEventListener('playing', ok);
    v.setAttribute('x-webkit-airplay', 'allow');
    if (playsHlsNatively(v)) {
      v.src = t.hls[aspect];
      void v.play().catch(() => {});
    } else {
      import('hls.js').then(({ default: Hls }) => {
        if (gone) return;
        if (!Hls.isSupported()) return fallback();
        hls = startHls(Hls, v, t.hls[aspect], { startPosition: resumeAt.current, giveUp: fallback });
        void v.play().catch(() => {});
      }).catch(fallback);
    }
    const stopWatch = watchPlayback(v, { hls: () => hls });
    return () => {
      gone = true;
      stopWatch();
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
    void chooseLang(id);
    setEnded(false);
    setFailed(false);
    setLang(id);
  };

  // a phone turned round: the other cut, from the same moment
  useEffect(() => {
    const on = () => {
      const a = shape();
      setAspect((x) => {
        if (x !== a) resumeAt.current = video.current && !video.current.ended ? video.current.currentTime : 0;
        return a;
      });
    };
    addEventListener('resize', on);
    return () => removeEventListener('resize', on);
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose();
      const v = video.current;
      if (!v || e.metaKey || e.ctrlKey || e.altKey) return;
      // (Space on the film itself, focused by a click on its controls, is the browser's own: it acts on the key's release)
      if ((e.key === ' ' && e.target !== v && !keyboardOnControl(e.target as Element)) || e.key === 'k') {
        e.preventDefault();
        if (v.paused) void v.play().catch(() => {});
        else v.pause();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        v.currentTime = Math.max(0, v.currentTime + (e.key === 'ArrowLeft' ? -5 : 5));
      } else if (e.key === 'f') {
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
        else void v.requestFullscreen?.().catch(() => {});
      }
    };
    addEventListener('keydown', key);
    // (focus on the dialog, not on the close button, where the first Space to pause the film closed it)
    box.current?.focus({ preventScroll: true });
    return () => { removeEventListener('keydown', key); opener?.focus?.({ preventScroll: true }); };
  }, [onClose, opener]);

  const replay = () => { const v = video.current; if (!v) return; setEnded(false); v.currentTime = 0; void v.play(); };

  return (
    <div ref={box} className={`hm-player ${aspect}`} role="dialog" aria-modal="true" aria-label={TRAILER.label} tabIndex={-1}>
      <video ref={video} className="hm-player-video" controls playsInline autoPlay poster={src.still[aspect]}
        onEnded={() => setEnded(true)} onPlay={() => setEnded(false)} />
      {TRAILER_LANGS.length > 0 && <div className="hm-player-langs" role="radiogroup" aria-label={TRAILER.subtitles}>
        {LANGS.filter((l) => l.id === 'en' || TRAILER_LANGS.includes(l.id)).map((l) => (
          <button key={l.id} lang={l.id} role="radio" aria-checked={lang === l.id} className={lang === l.id ? 'on' : ''} onClick={() => pick(l.id)}>
            {l.label}
          </button>
        ))}
      </div>}
      <button ref={close} className="hm-player-close" onClick={onClose} aria-label={TRAILER.close}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="1.6" /></svg>
      </button>
      {failed && <p className="hm-player-error">{TRAILER.failed}</p>}
      {ended && (
        <div className="hm-player-end">
          <p className="hm-player-end-line">{TRAILER.endLine[0]}<br /><em>{TRAILER.endLine[1]}</em></p>
          <div className="hm-player-end-actions">
            <a className="k-btn k-btn-primary" href="/show" onClick={onClose}>{TRAILER.watch}</a>
            <button className="k-btn k-btn-ghost" onClick={replay}>{TRAILER.again}</button>
          </div>
        </div>
      )}
    </div>
  );
}
