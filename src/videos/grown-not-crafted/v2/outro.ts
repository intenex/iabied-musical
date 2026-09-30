import { C, rgbf } from '../../../motion/palette.ts';
import { clamp, decay, seg } from '../../../motion/math.ts';
import { drawRun, measure, setFont, type FontSpec } from '../../../motion/type.ts';
import { scramble } from '../../../motion/fx/kinetic.ts';
import { embers, orb } from '../../../motion/fx/particles.ts';
import { typewriter } from '../../../motion/kit/instruments.ts';
import type { F } from '../shared.ts';
import { organism, stock } from './kit.ts';

export function outro(F: F) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  const lb = c.rel('outro');
  stock(F, 'night');
  // the organism dims to embers
  // four bars in the take; the recording ends just after the last m
  const dim = 1 - seg(lb, 0, 3.2);
  if (dim > 0) {
    const size = Math.min(s.W, s.H) * 1.1;
    organism().draw(s, { t, grow: 1, pulse: 0.2 * dim, rotY: t * 0.2, rotX: 0.3, arms: 14, glowGain: 0.35 * dim, ink: rgbf('#2A3448'), glow: rgbf(C.cherenkov) }, { x: s.cx - size / 2, y: s.cy - size / 2, w: size, h: size }, dim);
  }
  embers(glow, t, { x: 0, y: 0, w: s.W, h: s.H, n: 60, alpha: 0.4 * (1 - seg(lb, 2.8, 3.9)), rise: 20 });
  const lines = c.linesIn('outro');
  const size = s.portrait ? 60 : 76;
  const f: FontSpec = { family: 'Martian Mono', size, weight: 300 };
  const text = 'Nobody knows';
  const w = measure(ink, f, text);
  const fade = 1 - seg(lb, 3.72, 3.92);
  lines.forEach((L, i) => {
    if (L.voice === 'robot' || t < L.t0) return;
    const shown = Math.floor(clamp((t - L.t0) / Math.max(0.1, L.t1 - L.t0)) * text.length);
    ink.save();
    ink.globalAlpha = fade;
    typewriter(ink, f, text, s.cx - w / 2, s.cy - 60 + i * size * 1.6, shown, { color: C.nightInk, seed: 20 + i, cursor: i === 1 && t < lines[2].t0, cursorBlink: c.phase < 0.5 ? 1 : 0 });
    ink.restore();
  });
  const mL = lines.find((l) => l.voice === 'robot');
  if (mL && t >= mL.t0) {
    const age = t - mL.t0;
    const y = s.cy - 60 + 2 * size * 1.6;
    const mw = measure(ink, f, 'm');
    glow.save();
    setFont(glow, f);
    glow.globalAlpha = fade * (0.7 + 0.3 * decay(age, 0.4));
    glow.fillStyle = C.cherenkov;
    glow.fillText('m', s.cx - mw / 2, y);
    glow.restore();
    orb(glow, s.cx, y + 30, 4 * fade);
  }
  const card = seg(lb, 1.3, 2.0) * fade;
  if (card > 0) {
    hud.save();
    hud.globalAlpha = card;
    const mono: FontSpec = { family: 'Martian Mono', size: 15, weight: 400, tracking: 0.2 };
    drawRun(hud, mono, scramble('IF ANYONE BUILDS IT, EVERYONE DIES · THE INTERACTIVE MUSICAL', card, t, 4), s.cx, s.H * 0.84, { align: 'center', color: C.nightDim });
    drawRun(hud, mono, 'NO. 03 · GROWN, NOT CRAFTED · BOOK CH. 2', s.cx, s.H * 0.84 + 28, { align: 'center', color: C.nightDim });
    hud.restore();
  }
  s.P.fade = seg(lb, 3.72, 3.92);
}
