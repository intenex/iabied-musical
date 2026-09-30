import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { Stage } from '../motion/stage.ts';
import { loadFonts } from '../motion/fonts.ts';
import { loadVideo, type LoadedVideo } from '../motion/video.ts';
import { VIDEOS } from '../videos/index.ts';

export interface PlayerHandle {
  play(): void;
  pause(): void;
  toggle(): void;
  seek(t: number): void;
}

export interface PlayerState {
  t: number;
  duration: number;
  playing: boolean;
  sections: { t0: number; label: string }[];
  ready: boolean;
}

/**
 * Live player: renders a code music video in real time, composed natively
 * for whatever shape its container is (a phone held upright gets a vertical
 * composition, not a letterbox).
 */
export const Player = forwardRef<PlayerHandle, { videoId: string; onState?: (s: PlayerState) => void; onEnded?: () => void; autoPlay?: boolean }>(
  function Player({ videoId, onState, onEnded, autoPlay }, ref) {
    const cv = useRef<HTMLCanvasElement>(null);
    const box = useRef<HTMLDivElement>(null);
    const audio = useRef<HTMLAudioElement | null>(null);
    const st = useRef<PlayerState>({ t: 0, duration: 1, playing: false, sections: [], ready: false });
    const [err, setErr] = useState<string | null>(null);
    const cbs = useRef({ onState, onEnded });
    cbs.current = { onState, onEnded };

    useImperativeHandle(ref, () => ({
      play: () => {
        const a = audio.current;
        if (!a) return;
        a.play().catch(() => {});
      },
      pause: () => audio.current?.pause(),
      toggle: () => {
        const a = audio.current;
        if (!a) return;
        if (a.paused) a.play().catch(() => {});
        else a.pause();
      },
      seek: (t: number) => {
        const a = audio.current;
        if (a) a.currentTime = Math.max(0, Math.min(st.current.duration, t));
        st.current.t = t;
      },
    }));

    useEffect(() => {
      let alive = true;
      let raf = 0;
      let lv: LoadedVideo | null = null;
      let stage: Stage | null = null;
      const a = new Audio();
      a.preload = 'auto';
      audio.current = a;
      (window as any).__audio = a; // debugging aid
      const ro = new ResizeObserver(() => resize());
      function resize() {
        if (!stage || !box.current) return;
        const r = box.current.getBoundingClientRect();
        const dpr = Math.min(1.75, devicePixelRatio);
        stage.resize(r.width * dpr, r.height * dpr);
      }
      (async () => {
        try {
          await loadFonts('/fonts/');
          const loader = VIDEOS[videoId];
          if (!loader) throw new Error('no video');
          const def = await loader();
          lv = await loadVideo(def);
          if (!alive) return;
          stage = new Stage(cv.current!);
          a.src = def.audio.src;
          a.onended = () => cbs.current.onEnded?.();
          st.current.duration = lv.duration;
          st.current.sections = def.score.sections.map((s) => ({ t0: lv!.clock.T(s.bar), label: s.label }));
          st.current.ready = true;
          ro.observe(box.current!);
          resize();
          if (autoPlay) a.play().catch(() => {});
          const loop = () => {
            if (!alive || !lv || !stage) return;
            raf = requestAnimationFrame(loop);
            // follow the audio clock even while paused, so any seek shows immediately
            const t = a.readyState > 0 ? a.currentTime : st.current.t;
            st.current.t = t;
            st.current.playing = !a.paused;
            lv.clock.at(t);
            stage.begin(t);
            def.render(stage, lv.clock, lv.ctx);
            stage.end();
            cbs.current.onState?.({ ...st.current });
          };
          loop();
        } catch (e) {
          setErr(String((e as Error).message ?? e));
        }
      })();
      return () => {
        alive = false;
        cancelAnimationFrame(raf);
        ro.disconnect();
        a.pause();
        a.src = '';
      };
    }, [videoId]);

    return (
      <div ref={box} style={{ position: 'absolute', inset: 0 }}>
        <canvas ref={cv} className="video" />
        {err && <div className="mono" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>video unavailable: {err}</div>}
      </div>
    );
  },
);
