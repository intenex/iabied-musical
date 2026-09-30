import type { VideoDef } from '../../motion/video.ts';
import type { Score } from '../../score/types.ts';
import { C, rgbf } from '../../motion/palette.ts';
import { applyTheme, theme } from '../../motion/kit/theme.ts';
import { Organism } from '../../motion/fx/sdf.ts';
import { drawOnText, extrudeText, flyText, glitchText, maskedText, scramble, typeWall } from '../../motion/fx/kinetic.ts';
import { embers, flare, rays, shockwave, sparks } from '../../motion/fx/particles.ts';
import { drawRun, type FontSpec } from '../../motion/type.ts';
import { hash } from '../../motion/math.ts';

// FX test bed: each 4-second slot shows one effect.
const score: Score = { id: 'lab', title: 'FX Lab', bpm: 120, beatsPerBar: 4, key: 'C', leadIn: 0, bars: 16, sections: [{ id: 'a', kind: 'verse', label: 'Lab', bar: 0, bars: 16, energy: 0.5, chords: ['C'] }], lines: [] };

let org: Organism | null = null;

const video: VideoDef = {
  id: 'lab',
  title: 'FX Lab',
  score,
  audio: { src: '' },
  render(s, c) {
    const t = c.t;
    const slot = Math.floor(t / 4);
    const lt = t - slot * 4;
    applyTheme(s, theme(1));
    const ink = s.ink.ctx, glow = s.glow.ctx, hud = s.hud.ctx;
    const big: FontSpec = { family: 'Fraunces', size: 220, weight: 800 };
    if (slot === 0) {
      org ??= new Organism();
      org.draw(s, { t, grow: Math.min(1, lt / 3), pulse: 0.5 + 0.5 * Math.sin(t * 8), rotY: t * 0.4, rotX: 0.3, ink: rgbf(C.nightInk), glow: rgbf(C.cherenkov) }, { x: s.cx - 600, y: s.cy - 540, w: 1200, h: 1080 });
    } else if (slot === 1) {
      flyText(hud, big, 'GROWN', s.cx, s.cy + 70, t, 4.2, { color: C.cherenkovHot, from: 'camera', trails: 6, weightFrom: 200, weightTo: 900 });
      flyText(glow, big, 'GROWN', s.cx, s.cy + 70, t, 4.2, { color: C.cherenkov, from: 'camera', trails: 0, alpha: 0.5, weightFrom: 200, weightTo: 900 });
      sparks(glow, s.cx, s.cy, t, 4.6, { n: 120 });
      shockwave(glow, s.cx, s.cy, t, 4.6);
    } else if (slot === 2) {
      typeWall(ink, t, { x: 0, y: 0, w: s.W, h: s.H, text: 'GROWN NOT CRAFTED', f: { family: 'Big Shoulders Display', size: 150, weight: 900 }, color: '#2a3140', alt: '#1a2030', outlineRows: (r) => r % 2 === 1, highlight: (r, col) => (r === 3 && col === 2 ? C.cherenkov : undefined) });
      drawOnText(hud, { family: 'Fraunces', size: 260, weight: 300, italic: true }, 'not crafted', s.cx, s.cy + 90, lt / 3, { color: C.nightInk, width: 2.5 });
    } else if (slot === 3) {
      maskedText(s, ink, { family: 'Big Shoulders Display', size: 420, weight: 900 }, 'WEIGHTS', s.cx, s.cy + 150, (m) => {
        m.fillStyle = '#0c111b';
        m.fillRect(0, 0, s.W, s.H);
        m.font = '400 22px "Martian Mono"';
        for (let r = 0; r < 40; r++) for (let k = 0; k < 20; k++) {
          m.fillStyle = hash(r, k, Math.floor(t * 12)) > 0.85 ? C.cherenkov : C.nightInk;
          m.fillText((hash(r, k, Math.floor(t * 8)) - 0.5).toFixed(3), k * 100 - ((t * 60 * (r % 2 ? 1 : -1)) % 100), r * 28);
        }
      });
      drawRun(hud, { family: 'Martian Mono', size: 22, weight: 400 }, scramble('CALL EM WEIGHTS AND LET EM BE', lt / 2, t, 4), s.cx, s.H * 0.85, { align: 'center', color: C.nightInk });
    } else if (slot === 4) {
      extrudeText(ink, { family: 'Fraunces', size: 300, weight: 900 }, 'MADE', s.cx, s.cy + 100, { depth: 40, dx: 1.2, dy: 1.2, front: C.nightInk, side: '#1b2a4a', align: 'center' });
      rays(glow, s.cx, s.cy, t, { alpha: 0.25 });
      flare(glow, s.cx + 300, s.cy - 200, s.cx, s.cy, 0.8);
    } else {
      glitchText(hud, { family: 'Inter Tight', size: 90, weight: 700 }, 'and destroy you.', s.cx, s.cy, t, 0.8, { align: 'center', color: C.red });
      embers(glow, t, { x: 0, y: 0, w: s.W, h: s.H, n: 200 });
    }
  },
};
export default video;
