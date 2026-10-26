import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { HomeCinema, CinemaState } from './home-cinema/renderer.ts';
import { restoreFallbackTimeline, shouldSettleFallback, type ChapterCompletion, type ChapterProgress, type CinemaReadiness, type FallbackScene } from './human-future-tour-clock.ts';
import './human-future-cinema.css';

/** Progressive enhancement: a complete readable scene remains if WebGL is unavailable. */
export function HumanFutureCinema({ chapter, motion, stopRequested, revision = 0, tour = false, description, fallback, onReady, onChapterComplete }: CinemaState & {
  description: string;
  fallback: ReactNode;
  onReady?: (kind: Exclude<CinemaReadiness, 'loading'>, progress?: ChapterProgress) => void;
  onChapterComplete?: (scene: ChapterCompletion) => boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null), engine = useRef<HomeCinema | null>(null);
  const fallbackElement = useRef<HTMLDivElement>(null);
  const ready = useRef(onReady);
  ready.current = onReady;
  const completed = useRef(onChapterComplete);
  completed.current = onChapterComplete;
  const latest = useRef({ chapter, motion, stopRequested, revision, tour });
  latest.current = { chapter, motion, stopRequested, revision, tour };
  const [status, setStatus] = useState<CinemaReadiness>('loading');
  const previousFallback = useRef<FallbackScene>({ chapter, revision, kind: 'loading', stopRequested, tour });
  const fallbackHandoff = useRef<ChapterProgress | null>(null);
  useEffect(() => {
    let cancelled = false, announced: Exclude<CinemaReadiness, 'loading'> | undefined;
    const element = canvas.current;
    if (!element) return;
    const finish = (next: 'ready' | 'fallback', progress?: ChapterProgress) => {
      if (cancelled || announced === next || (announced === 'fallback' && next === 'ready')) return;
      fallbackHandoff.current = next === 'fallback' && announced === 'ready' ? progress ?? null : null;
      announced = next;
      setStatus(next);
      ready.current?.(next, progress);
    };
    const fail = () => {
      if (cancelled) return;
      const current = latest.current;
      const sameDrawnScene = Number(element.dataset.chapter) === current.chapter && Number(element.dataset.revision) === current.revision;
      const elapsed = sameDrawnScene ? Number(element.dataset.elapsed) : 0;
      engine.current?.dispose(); engine.current = null;
      finish('fallback', { chapter: current.chapter, revision: current.revision, elapsed: Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0 });
    };
    import('./home-cinema/renderer.ts').then(({ createHomeCinema }) => {
      if (cancelled) return;
      try {
        engine.current = createHomeCinema(element, fail, () => finish('ready'), scene => {
          const current = latest.current;
          if (!cancelled && announced === 'ready' && scene.chapter === current.chapter && scene.revision === current.revision) return completed.current?.(scene) ?? false;
          return false;
        });
        engine.current.update(latest.current);
      } catch { fail(); }
    }).catch(fail);
    return () => { cancelled = true; engine.current?.dispose(); engine.current = null; };
  }, []);
  useEffect(() => { engine.current?.update({ chapter, motion, stopRequested, revision, tour }); }, [chapter, motion, stopRequested, revision, tour]);
  useLayoutEffect(() => {
    const current = { chapter, revision, kind: status, stopRequested, tour };
    const previous = previousFallback.current;
    previousFallback.current = current;
    if (status !== 'fallback') return;
    const animations = fallbackElement.current?.getAnimations({ subtree: true }) ?? [];
    const restored = restoreFallbackTimeline(previous, current, motion, fallbackHandoff.current, animations);
    fallbackHandoff.current = null;
    if (restored || !shouldSettleFallback(previous, current, motion)) return;
    // Displaying the fallback restarts its CSS animations. A restored still must
    // include the completed building entrances even when motion is paused.
    for (const animation of animations) {
      const endTime = animation.effect?.getComputedTiming().endTime;
      if (typeof endTime === 'number' && Number.isFinite(endTime)) animation.finish();
      else animation.pause();
    }
  }, [status, motion, chapter, revision, stopRequested, tour]);
  return <div className="hfs-cinema" data-cinema={status}>
    <div key={revision} ref={fallbackElement} className="hfs-cinema-fallback" hidden={status === 'ready'} aria-hidden={status === 'ready'}>{fallback}</div>
    <canvas ref={canvas} className="hfs-cinema-canvas" role="img" aria-label={description} aria-hidden={status !== 'ready'}/>
    {status === 'ready' && <div className="hfs-cinema-edge" aria-hidden="true"/>}
  </div>;
}
