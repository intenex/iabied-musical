import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createMusicalMediaRequestScope, createMusicalPreviewLifecycle, createMusicalTrailerBoundary, musicalPreviewPolicy, previewIntentAfterMotionChange, type PreviewEnvironment, type PreviewIntent } from './musical-preview-model.ts';
import './musical-invitation.css';

const PREVIEW = '/landing/musical-preview.mp4';
const TRAILER = '/landing/musical-trailer.mp4';
const POSTER = '/landing/musical-preview.jpg';
type MediaMode = 'preview' | 'trailer';

/** The local invitation owns one media element. Audible playback can only
 * begin with an explicit gesture; it never calls the musical's player. */
export function MusicalInvitation() {
  const screen = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null);
  const watchTrailerButton = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<'video' | 'watch' | null>(null);
  const [focusRevision, setFocusRevision] = useState(0);
  const controller = useRef<ReturnType<typeof createMusicalPreviewLifecycle> | null>(null);
  const trailerBoundary = useRef<ReturnType<typeof createMusicalTrailerBoundary> | null>(null);
  const requestScope = useRef<ReturnType<typeof createMusicalMediaRequestScope> | null>(null);
  const mounted = useRef(false), modeRef = useRef<MediaMode>('preview');
  const [mode, setMode] = useState<MediaMode>('preview');
  const [inView, setInView] = useState(false);
  const [documentVisible, setDocumentVisible] = useState(() => document.visibilityState === 'visible');
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [intent, setIntent] = useState<PreviewIntent>('auto');
  const [playing, setPlaying] = useState(false), [frameReady, setFrameReady] = useState(false), [unavailable, setUnavailable] = useState(false);
  const [trailerMuted, setTrailerMuted] = useState(false), [trailerEnded, setTrailerEnded] = useState(false);
  const environment = useRef<PreviewEnvironment>({ inView, documentVisible, reducedMotion, intent });
  environment.current = { inView, documentVisible, reducedMotion, intent };

  function requestMediaFocus(target: 'video' | 'watch') {
    pendingFocus.current = target;
    setFocusRevision(value => value + 1);
  }

  useLayoutEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    // React has now committed controls/tabIndex and the restored button ref.
    // Consume the request once; native playback/volume events never move focus.
    pendingFocus.current = null;
    if (target === 'video' && mode === 'trailer') video.current?.focus({ preventScroll: true });
    else if (target === 'watch' && mode === 'preview') watchTrailerButton.current?.focus({ preventScroll: true });
  }, [focusRevision, mode]);

  function guardedPlay(expectedMode: MediaMode) {
    const media = video.current, isCurrent = requestScope.current?.begin();
    if (!media || !isCurrent) return;
    const failed = () => { if (mounted.current && isCurrent() && modeRef.current === expectedMode) setPlaying(false); };
    try { void media.play().catch(failed); } catch { failed(); }
  }

  useEffect(() => {
    const media = video.current, element = screen.current;
    if (!media || !element) return;
    mounted.current = true;
    requestScope.current = createMusicalMediaRequestScope();
    const owner = createMusicalPreviewLifecycle({
      attachSource() {
        requestScope.current?.invalidate();
        media.muted = true; media.defaultMuted = true; media.controls = false; media.loop = true;
        media.src = PREVIEW; media.load();
      },
      detachSource() {
        requestScope.current?.invalidate(); media.removeAttribute('src'); media.load();
        if (mounted.current) setFrameReady(false);
      },
      pause() { media.pause(); },
      play() { guardedPlay('preview'); },
    });
    const audible = createMusicalTrailerBoundary({ pause() { media.pause(); } });
    controller.current = owner; trailerBoundary.current = audible;
    const visibility = () => {
      const visible = document.visibilityState === 'visible';
      audible.update({ inView: environment.current.inView, documentVisible: visible });
      setDocumentVisible(visible);
    };
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const motion = () => { setReducedMotion(preference.matches); setIntent(previewIntentAfterMotionChange); };
    const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
      const entry = entries[0], visible = Boolean(entry?.isIntersecting && entry.intersectionRatio >= .15);
      audible.update({ inView: visible, documentVisible: document.visibilityState === 'visible' });
      setInView(visible);
    }, { threshold: [0, .15] }) : null;
    if (observer) observer.observe(element); else setInView(true);
    document.addEventListener('visibilitychange', visibility);
    preference.addEventListener('change', motion);
    visibility();
    return () => {
      mounted.current = false; pendingFocus.current = null; requestScope.current?.dispose(); observer?.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      preference.removeEventListener('change', motion);
      owner.dispose(); audible.dispose();
      // The preview owner may have handed its source to the audible mode.
      // Release that final source too; no hidden audio survives route changes.
      media.pause(); media.removeAttribute('src'); media.load();
      controller.current = null; trailerBoundary.current = null;
    };
  }, []);

  useEffect(() => {
    if (mode === 'preview') controller.current?.update({ inView, documentVisible, reducedMotion, intent: unavailable ? 'pause' : intent });
    else trailerBoundary.current?.update({ inView, documentVisible });
  }, [mode, inView, documentVisible, reducedMotion, intent, unavailable]);

  function togglePreview() {
    if (modeRef.current !== 'preview') return;
    if (playing) { setIntent('pause'); video.current?.pause(); }
    else {
      setUnavailable(false); setIntent('play');
      if (unavailable && inView && documentVisible) video.current?.load();
      controller.current?.update({ inView, documentVisible, reducedMotion, intent: 'play' }, true);
    }
  }

  function watchTrailer() {
    const media = video.current;
    if (!media || !mounted.current) return;
    // All source, mute and play changes below stay inside this user gesture.
    controller.current?.suspend(); requestScope.current?.invalidate();
    modeRef.current = 'trailer'; setMode('trailer');
    requestMediaFocus('video');
    setPlaying(false); setFrameReady(false); setUnavailable(false); setTrailerEnded(false);
    media.controls = true; media.loop = false; media.muted = false; media.defaultMuted = false;
    media.src = TRAILER; media.load(); media.currentTime = 0;
    setTrailerMuted(media.muted || media.volume === 0);
    if (trailerBoundary.current?.enter(environment.current)) guardedPlay('trailer');
  }

  function backToPreview() {
    const media = video.current;
    if (!media) return;
    requestScope.current?.invalidate(); trailerBoundary.current?.leave();
    media.pause(); media.muted = true; media.defaultMuted = true; media.controls = false; media.loop = true;
    media.removeAttribute('src'); media.load();
    modeRef.current = 'preview'; setMode('preview');
    requestMediaFocus('watch');
    setPlaying(false); setFrameReady(false); setUnavailable(false); setTrailerEnded(false);
    // Preserve the silent preview's earlier user intent, including Pause and
    // its reduced-motion poster. The existing lifecycle decides any resume.
  }

  function replayTrailer() {
    const media = video.current;
    if (!media || modeRef.current !== 'trailer') return;
    requestScope.current?.invalidate();
    media.currentTime = 0; setTrailerEnded(false);
    requestMediaFocus('video');
    if (trailerBoundary.current?.allowNativePlay()) guardedPlay('trailer');
  }

  function onPlay() {
    requestScope.current?.invalidate();
    if (video.current?.paused) { setPlaying(false); return; }
    if (modeRef.current === 'trailer') {
      if (!trailerBoundary.current?.allowNativePlay()) { setPlaying(false); return; }
      setTrailerEnded(false);
    } else if (!musicalPreviewPolicy(environment.current).shouldPlay) {
      video.current?.pause(); setPlaying(false); return;
    }
    setPlaying(true);
  }

  return <figure className="mi-preview" data-preview-playing={playing} data-preview-unavailable={unavailable} data-media-mode={mode} data-trailer-ended={trailerEnded} aria-labelledby="mi-caption">
    <div ref={screen} className="mi-screen">
      <img className="mi-poster" src={POSTER} width="1280" height="720" alt="" decoding="async"/>
      <video ref={video} className={frameReady && !unavailable ? 'mi-video mi-video-ready' : 'mi-video'} poster={POSTER} width="1280" height="720" muted={mode === 'preview'} controls={mode === 'trailer'} loop={mode === 'preview'} playsInline preload="none" tabIndex={mode === 'trailer' ? 0 : -1} aria-label={mode === 'trailer' ? 'Official musical trailer' : 'Silent preview of scenes from the musical'}
        onLoadedData={event => {
          const media = event.currentTarget, expected = modeRef.current === 'trailer' ? TRAILER : PREVIEW;
          if (media.readyState >= 2 && media.currentSrc === new URL(expected, document.baseURI).href) setFrameReady(true);
        }} onPlay={onPlay} onPause={() => { requestScope.current?.invalidate(); setPlaying(false); }}
        onVolumeChange={event => setTrailerMuted(event.currentTarget.muted || event.currentTarget.volume === 0)}
        onEnded={() => { if (modeRef.current === 'trailer') { setTrailerEnded(true); setPlaying(false); } }}
        onError={() => { if (video.current?.error && video.current.getAttribute('src')) { setUnavailable(true); setPlaying(false); } }}/>
      <span className="mi-frame-corner mi-frame-corner-a" aria-hidden="true"/><span className="mi-frame-corner mi-frame-corner-b" aria-hidden="true"/>
    </div>
    <figcaption id="mi-caption" className="mi-caption"><span className="mi-caption-copy"><span className="mi-caption-mark" aria-hidden="true">✦</span><span>From the musical<small>{mode === 'trailer' ? `Trailer · ${trailerMuted ? 'sound off' : 'sound on'}` : 'Silent preview'}</small></span></span>{mode === 'preview' ? <button className="mi-preview-control" type="button" onClick={togglePreview} aria-label={playing ? 'Pause preview' : 'Play preview'}><span aria-hidden="true">{playing ? 'Ⅱ' : '▶'}</span>{playing ? 'Pause preview' : 'Play preview'}</button> : <button className="mi-preview-control mi-back-control" type="button" onClick={backToPreview}>Back to silent preview</button>}</figcaption>
    <div className="mi-trailer-actions">{mode === 'preview' ? <button ref={watchTrailerButton} className="mi-trailer-link" type="button" onClick={watchTrailer}><span aria-hidden="true">▷</span> Watch trailer with sound <small>· 44 sec</small></button> : trailerEnded ? <button className="mi-trailer-link" type="button" onClick={replayTrailer}><span aria-hidden="true">↻</span> Replay trailer</button> : unavailable ? <button className="mi-trailer-link" type="button" onClick={watchTrailer}>Try trailer again</button> : null}</div>
    {unavailable ? <p className="mi-media-note" role="status">The {mode === 'trailer' ? 'trailer' : 'preview'} couldn’t load. You can still watch the musical.</p> : null}
  </figure>;
}
