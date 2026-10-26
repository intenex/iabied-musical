import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { HomeCinema, CinemaState } from './home-cinema/renderer.ts';
import './human-future-cinema.css';

/** Progressive enhancement: a complete readable scene remains if WebGL is unavailable. */
export function HumanFutureCinema({ chapter, motion, stopRequested, description, fallback, onReady }: CinemaState & { description: string; fallback: ReactNode; onReady?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), engine = useRef<HomeCinema | null>(null);
  const fallbackElement = useRef<HTMLDivElement>(null);
  const ready = useRef(onReady);
  ready.current = onReady;
  const latest = useRef({ chapter, motion, stopRequested });
  latest.current = { chapter, motion, stopRequested };
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  useEffect(() => {
    let cancelled = false, announced = false;
    const element = canvas.current;
    if (!element) return;
    const finish = (next: 'ready' | 'fallback') => {
      if (cancelled) return;
      setStatus(next);
      if (!announced) { announced = true; ready.current?.(); }
    };
    const fail = () => {
      if (cancelled) return;
      engine.current?.dispose(); engine.current = null;
      finish('fallback');
    };
    import('./home-cinema/renderer.ts').then(({ createHomeCinema }) => {
      if (cancelled) return;
      try {
        engine.current = createHomeCinema(element, fail, () => finish('ready'));
        engine.current.update(latest.current);
      } catch { fail(); }
    }).catch(fail);
    return () => { cancelled = true; engine.current?.dispose(); engine.current = null; };
  }, []);
  useEffect(() => { engine.current?.update({ chapter, motion, stopRequested }); }, [chapter, motion, stopRequested]);
  useEffect(() => {
    if (status !== 'fallback' || motion) return;
    // Displaying the fallback restarts its CSS animations. A restored still must
    // include the completed building entrances even when motion is paused.
    for (const animation of fallbackElement.current?.getAnimations({ subtree: true }) ?? []) {
      const endTime = animation.effect?.getComputedTiming().endTime;
      if (typeof endTime === 'number' && Number.isFinite(endTime)) animation.finish();
      else animation.pause();
    }
  }, [status, motion, chapter, stopRequested]);
  return <div className="hfs-cinema" data-cinema={status}>
    <div ref={fallbackElement} className="hfs-cinema-fallback" hidden={status === 'ready'} aria-hidden={status === 'ready'}>{fallback}</div>
    <canvas ref={canvas} className="hfs-cinema-canvas" role="img" aria-label={description} aria-hidden={status !== 'ready'}/>
    {status === 'ready' && <div className="hfs-cinema-edge" aria-hidden="true"/>}
  </div>;
}
