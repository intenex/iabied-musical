import { useEffect, useRef } from 'react';
import { Stage } from '../motion/stage.ts';
import { loadFonts } from '../motion/fonts.ts';
import { Growth, rectAttractors } from '../motion/growth.ts';
import { C, rgba, rgbf } from '../motion/palette.ts';
import { embers, orb } from '../motion/fx/particles.ts';
import { clamp, hash } from '../motion/math.ts';
import { Organism } from '../motion/fx/sdf.ts';

/**
 * The site's living backdrop, rendered by the same engine as the videos.
 * Night stock, a hairline specimen grid, and the growth, which spreads
 * further across the page the more of the show you've seen. A soft light
 * follows the cursor.
 */
export function Backdrop({ progress, intensity = 1, hero = false }: { progress: number; intensity?: number; hero?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const prog = useRef(progress);
  const inten = useRef(intensity);
  const heroRef = useRef(hero);
  prog.current = progress;
  inten.current = intensity;
  heroRef.current = hero;

  useEffect(() => {
    const cv = ref.current!;
    let stage: Stage;
    try {
      stage = new Stage(cv);
    } catch {
      return; // no WebGL2: the CSS background stands in
    }
    let raf = 0;
    let alive = true;
    const growth = new Growth({
      seed: 91,
      roots: [{ x: 0, y: 0 }],
      attractors: rectAttractors(4, 2600, -1000, -1000, 2000, 2000, (x, y) => Math.hypot(x, y) < 1000),
      step: 10,
      influence: 120,
      kill: 16,
      maxIter: 220,
    });
    const mouse = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5 };
    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX / innerWidth;
      mouse.y = e.clientY / innerHeight;
    };
    addEventListener('pointermove', onMove);
    const resize = () => {
      const scale = Math.min(1.25, devicePixelRatio) * 0.75;
      stage.resize(innerWidth * scale, innerHeight * scale);
    };
    addEventListener('resize', resize);
    resize();
    let shown = 0;
    let heroA = 0;
    let org: Organism | null = null;
    try {
      org = new Organism();
      org.scale = 0.5;
    } catch {
      org = null;
    }
    let last = 0;
    loadFonts('/fonts/').catch(() => {});
    const frame = (now: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      if (now - last < 1000 / 40) return; // ~40fps is plenty for ambience
      last = now;
      const t = now / 1000;
      shown += (prog.current - shown) * 0.02;
      mouse.sx += (mouse.x - mouse.sx) * 0.06;
      mouse.sy += (mouse.y - mouse.sy) * 0.06;
      stage.begin(t);
      stage.P.paper = rgbf(C.night);
      stage.P.night = 1;
      stage.P.paperTex = 0.4;
      stage.P.grain = 0.07;
      stage.P.vignette = 0.45;
      stage.P.bloom = 0.8;
      const { W, H } = stage;
      const hud = stage.hud.ctx;
      const glow = stage.glow.ctx;
      // specimen grid
      hud.strokeStyle = rgba(C.nightInk, 0.05);
      hud.lineWidth = 1;
      const step = 90;
      hud.beginPath();
      for (let x = (W / 2) % step; x < W; x += step) {
        hud.moveTo(x, 0);
        hud.lineTo(x, H);
      }
      for (let y = (H / 2) % step; y < H; y += step) {
        hud.moveTo(0, y);
        hud.lineTo(W, y);
      }
      hud.stroke();
      // crosshair ticks at intersections near the cursor
      const mx = mouse.sx * W;
      const my = mouse.sy * H;
      for (let x = (W / 2) % step; x < W; x += step)
        for (let y = (H / 2) % step; y < H; y += step) {
          const d = Math.hypot(x - mx, y - my);
          if (d > 360) continue;
          hud.globalAlpha = 0.4 * (1 - d / 360);
          hud.strokeStyle = C.nightInk;
          hud.beginPath();
          hud.moveTo(x - 4, y);
          hud.lineTo(x + 4, y);
          hud.moveTo(x, y - 4);
          hud.lineTo(x, y + 4);
          hud.stroke();
        }
      hud.globalAlpha = 1;
      // the growth: a seed at the bottom center, spreading with progress
      const R = Math.max(W, H) / 1000 * 0.75;
      const ox = W / 2;
      const oy = H * 1.02;
      const g = clamp(0.06 + shown * 0.94);
      const breathe = 0.85 + 0.15 * Math.sin(t * 0.8);
      const xf = (x: number, y: number): [number, number] => [ox + x * R, oy + y * R];
      growth.draw(glow, g, { color: rgba(C.cherenkovDeep, 0.35 * breathe * inten.current), widthFn: (th) => 1 + th * 9, transform: xf });
      growth.draw(glow, g, { color: rgba(C.cherenkov, 0.6 * breathe * inten.current), widthFn: (th) => 0.5 + th * 2.5, transform: xf });
      const tips = growth.tips(g, 0.03);
      for (let i = 0; i < tips.length; i += 3) {
        const [x, y] = xf(tips[i].x, tips[i].y);
        glow.fillStyle = rgba(C.cherenkovHot, (0.4 + 0.6 * hash(i, Math.floor(t * 4))) * inten.current);
        glow.fillRect(x - 1, y - 1, 2, 2);
      }
      // hero: the grown organism turns slowly behind the title, following the pointer
      heroA += ((heroRef.current ? 1 : 0) - heroA) * 0.04;
      if (org && heroA > 0.01) {
        const size = Math.min(W, H) * 1.05;
        org.draw(
          stage,
          { t, grow: 0.55 + 0.25 * Math.sin(t * 0.25), pulse: 0.25 + 0.25 * Math.sin(t * 2.1), rotY: t * 0.12 + (mouse.sx - 0.5) * 1.2, rotX: 0.3 + (mouse.sy - 0.5) * 0.8, arms: 12, glowGain: 0.45, ink: rgbf('#28324a'), glow: rgbf(C.cherenkov) },
          { x: W / 2 - size / 2, y: H / 2 - size / 2, w: size, h: size },
          heroA * 0.85,
        );
      }
      orb(glow, mx, my, 3, 0.35);
      embers(glow, t, { x: 0, y: 0, w: W, h: H, n: 50, alpha: 0.35, rise: 14 });
      stage.end();
    };
    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', onMove);
      removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={ref} className="backdrop" aria-hidden="true" />;
}
