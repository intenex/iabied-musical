import { C, rgba, rgbf } from '../../../motion/palette.ts';
import { clamp, decay, ease, hash, lerp, seg, spring } from '../../../motion/math.ts';
import { drawRun, measure, setFont, type FontSpec } from '../../../motion/type.ts';
import { drawOnText, flyText, scramble } from '../../../motion/fx/kinetic.ts';
import { embers, flare, orb, rays, shockwave, sparks } from '../../../motion/fx/particles.ts';
import { withCam } from '../../../motion/fx/camera2d.ts';
import { probPanel, typewriter } from '../../../motion/kit/instruments.ts';
import type { F } from '../shared.ts';
import { charsShown } from '../scenes-a.ts';
import { L, flashOn, hit, organism, stock } from './kit.ts';

const TYPED = 'Once upon a ti';

/** the take opens on the spoken prompt, samples the m, then the title grows out of it */
const TITLE_AT = 2.9;
export function intro(F: F) {
  if (F.c.bar < TITLE_AT) typeShot(F);
  else titleShot(F);
}

// bars 0 - 3.75 : ignition + title over the organism
function titleShot(F: F) {
  const { s, c, glow, hud, ink } = F;
  const t = c.t;
  // its authored timeline (virtual bars 0.9 - 3.75) squeezed into the bars left after the m
  const k = (5 - TITLE_AT) / (3.75 - 0.9);
  const b = (c.bar - TITLE_AT) / k + 0.9;
  const T = (vb: number) => c.T(TITLE_AT + (vb - 0.9) * k);
  stock(F, 'night');
  const cx = s.cx;
  const cy = s.cy;
  // camera: slow push, tiny roll
  withCam(s, { zoom: 1 + 0.07 * ease.inOutCubic(seg(b, 0, 3.75)), rot: -0.01 + 0.02 * seg(b, 0, 3.75) }, t, () => {
    // the organism, growing behind the title
    const og = seg(b, 0.6, 3.6);
    if (og > 0) {
      const size = Math.min(s.W, s.H) * 1.05;
      organism().draw(
        s,
        {
          t,
          grow: 0.15 + 0.6 * ease.outCubic(og),
          pulse: c.audio.kickP(t, 0.2),
          rotY: t * 0.35,
          rotX: 0.35 + Math.sin(t * 0.3) * 0.1,
          arms: 11,
          zoom: 1.0,
          glowGain: 0.55,
          ink: rgbf('#39455c'),
          glow: rgbf(C.cherenkov),
        },
        { x: cx - size / 2, y: cy - size / 2, w: size, h: size },
        clamp(og * 2) * (1 - seg(b, 3.45, 3.75)),
      );
    }
    rays(glow, cx, cy, t, { alpha: 0.12 * seg(b, 0.5, 1.5) * (1 - seg(b, 3.4, 3.75)), len: 1400 });
    // ignition orb + anamorphic flare
    const ign = seg(b, 0.1, 0.9);
    orb(glow, cx, cy, 6 + 30 * ign * (1 - seg(b, 1, 1.6)), 1 - seg(b, 3.5, 3.75));
    flare(glow, cx, cy, cx, cy, ign * (1 - seg(b, 1.2, 2.2)) * 0.9);
  });
  // title
  const tsz = s.portrait ? 190 : 260;
  const tf: FontSpec = { family: 'Fraunces', size: tsz, weight: 800, tracking: -0.02 };
  const tY = s.portrait ? cy - 20 : cy + tsz * 0.12;
  const t0 = T(1);
  const exit = T(3.7);
  flyText(hud, tf, 'Grown,', cx, tY, t, t0, { color: C.cherenkovHot, from: 'camera', trails: 5, weightFrom: 150, weightTo: 800, stagger: 0.05, dur: 0.7, t1: exit, exitTo: 'scatter', exitDur: 0.35 });
  flyText(glow, tf, 'Grown,', cx, tY, t, t0, { color: C.cherenkov, from: 'camera', trails: 0, alpha: 0.45, weightFrom: 150, weightTo: 800, stagger: 0.05, dur: 0.7, t1: exit, exitTo: 'scatter', exitDur: 0.35 });
  const nc: FontSpec = { family: 'Fraunces', size: tsz * 0.62, weight: 250, italic: true };
  const dp = seg(b, 1.9, 3.2) * (1 - seg(b, 3.5, 3.72));
  drawOnText(hud, nc, 'not crafted', cx, tY + tsz * 0.78, dp, { color: C.nightInk, width: 2.2, fill: seg(b, 3, 3.4) * 0.12 });
  // kicker / credits type in with decode
  const kf: FontSpec = { family: 'Martian Mono', size: s.portrait ? 16 : 18, weight: 400, tracking: 0.28 };
  hud.fillStyle = C.nightDim;
  const kp = seg(b, 0.4, 1.4) * (1 - seg(b, 3.4, 3.7));
  if (kp > 0) {
    hud.globalAlpha = clamp(kp * 3) * (1 - seg(b, 3.4, 3.7));
    drawRun(hud, kf, scramble('NO. 03  ·  ACT I  ·  NONHUMAN MINDS', kp, t, 2), cx, tY - tsz * 0.95, { align: 'center' });
    drawRun(hud, { ...kf, size: kf.size * 0.8 }, scramble('IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL', seg(b, 2.2, 3), t, 5), cx, tY + tsz * 1.45, { align: 'center' });
    hud.globalAlpha = 1;
  }
  embers(glow, t, { x: 0, y: 0, w: s.W, h: s.H, n: 90, alpha: 0.5 * seg(b, 0.8, 2) });
  // explosion into the cut
  const boom = T(3.75);
  sparks(glow, cx, tY - tsz * 0.3, t, boom, { n: 160, speed: 1800, life: 0.6 });
  shockwave(glow, cx, cy, t, boom, { r: 1400, dur: 0.4, width: 10 });
  flashOn(F, boom, 0.9, 0.06);
  void ink;
  void hash;
  void lerp;
  void spring;
  void measure;
  void setFont;
  void decay;
  void rgba;
}

// bars 3.75 - 8 : macro typewriter on paper, the sampled m
function typeShot(F: F) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  const b = c.bar;
  const th = stock(F, 'paper');
  const L0 = L(F, 'intro', 0);
  const L1 = L(F, 'intro', 1);
  const size = s.portrait ? 96 : 140;
  const f: FontSpec = { family: 'Martian Mono', size, weight: 300 };
  const shown = charsShown(L0, t, TYPED);
  const mOn = t >= L1.t0;
  s.P.fade = 1 - ease.outCubic(seg(t, 0, 1.2));
  const full = TYPED + 'm';
  const totalW = measure(ink, f, full);
  // the camera tracks the cursor while typing, then pulls back hard on the m
  const typedW = measure(ink, f, TYPED.slice(0, Math.max(0, shown)));
  const x0 = s.portrait ? s.W * 0.08 : s.W * 0.1;
  const y0 = s.cy + size * 0.3;
  const trackX = Math.min(0, s.W * 0.74 - (x0 + typedW));
  const pull = ease.inOutCubic(seg(t, L1.t0 + 0.35, c.T(TITLE_AT)));
  const zoom = lerp(1, s.portrait ? 0.42 : 0.34, pull);
  // keystroke punch
  let key = 0;
  for (const w of L0.words) key = Math.max(key, hit(F, w.t0, 0.06));
  const px = x0 + (mOn ? totalW - measure(ink, f, 'm') / 2 : typedW);
  withCam(s, { x: lerp(trackX, 0, pull), zoom: zoom * (1 + key * 0.012) + hit(F, L1.t0, 0.1) * 0.03, px, py: y0 - size * 0.3, shake: hit(F, L1.t0, 0.2) * 14 }, t, () => {
    // a page of training text around the line, revealed by the pull back
    if (pull > 0) corpus(F, x0, y0, size, pull);
    typewriter(ink, f, TYPED, x0, y0, Math.max(0, shown), {
      color: th.ink,
      cursor: !mOn,
      cursorBlink: c.phase < 0.5 ? 1 : 0,
      seed: 3,
      jitter: 1.4,
    });
    // ink splats on keystrokes
    for (const w of L0.words) {
      const a = hit(F, w.t0, 0.25);
      if (a < 0.02) continue;
      ink.save();
      ink.fillStyle = th.ink;
      for (let k = 0; k < 7; k++) {
        const r = hash(w.t0 * 100, k) * 5 + 1;
        ink.globalAlpha = a * 0.35;
        ink.beginPath();
        ink.arc(x0 + measure(ink, f, TYPED.slice(0, Math.min(TYPED.length, L0.text.indexOf(w.text) + w.text.length))) + (hash(k, 3) - 0.5) * 60, y0 - size * 0.4 + (hash(k, 5) - 0.5) * 80, r, 0, Math.PI * 2);
        ink.fill();
      }
      ink.restore();
    }
    if (mOn) {
      const age = t - L1.t0;
      const mx = x0 + measure(ink, f, TYPED);
      const mw = measure(ink, f, 'm');
      const sc = 1 + 0.35 * decay(age, 0.12);
      ink.save();
      setFont(ink, f);
      ink.translate(mx + mw / 2, y0);
      ink.scale(sc, sc);
      ink.fillStyle = C.cherenkovDeep;
      ink.fillText('m', -mw / 2, 0);
      ink.restore();
      glow.save();
      setFont(glow, f);
      glow.globalAlpha = 0.9;
      glow.fillStyle = C.cherenkov;
      glow.fillText('m', mx, y0);
      glow.restore();
      const sx = mx + mw / 2;
      const sy = y0 - size * 0.32;
      orb(glow, sx, sy + size * 0.55, 10 + 40 * decay(age, 0.3) + 6 * c.audio.kickP(t, 0.2));
      shockwave(glow, sx, sy, t, L1.t0, { r: 900, dur: 0.8, width: 8 });
      shockwave(glow, sx, sy, t, L1.t0 + 0.12, { r: 600, dur: 0.7, width: 4 });
      sparks(glow, sx, sy, t, L1.t0, { n: 90, speed: 1100, gravity: 1400 });
      flashOn(F, L1.t0, 0.25, 0.06);
    }
  });
  // p(next | context) panel (screen space, big)
  const pr = seg(t, L0.t1 + 0.1, L0.t1 + 0.5) * (1 - seg(t, L1.t0 + 0.05, L1.t0 + 0.35));
  if (pr > 0) {
    const pw = s.portrait ? s.W * 0.8 : 560;
    const ppx = s.portrait ? s.cx - pw / 2 : s.W * 0.64;
    const ppy = s.portrait ? s.H * 0.58 : s.H * 0.14;
    hud.save();
    const sl = (1 - ease.outCubic(seg(t, L0.t1 + 0.1, L0.t1 + 0.45))) * 80 + ease.inCubic(seg(t, L1.t0 + 0.05, L1.t0 + 0.35)) * 300;
    hud.translate(sl, 0);
    probPanel(hud, th, ppx, ppy, pw, [
      { label: 'm', p: 0.964 },
      { label: 'n', p: 0.012 },
      { label: 'c', p: 0.006 },
      { label: 'e', p: 0.004 },
      { label: 'd', p: 0.002 },
    ], { reveal: pr, pick: seg(t, L1.t0 - 0.6, L1.t0), chosen: 0, chosenColor: C.cherenkovDeep, scale: 1.35, title: 'p( next │ "Once upon a ti" )' });
    hud.restore();
  }

}

/** the corpus: thousands of typed lines around the one we care about */
function corpus(F: F, x0: number, y0: number, size: number, p: number) {
  const { ink, th } = F;
  const lines = [
    'Four score and seven years ago our fathers brought forth',
    'It was the best of times, it was the worst of times',
    'In the beginning God created the heaven and the earth',
    'Call me Ishmael. Some years ago, never mind how long',
    'The patient was given 0.3mg epinephrine and then',
    'def main(): return sum(x for x in range(10))',
    'Once upon a time there was a princess who lived',
    'User: What is the capital of Spain? Assistant: Madrid.',
    'We hold these truths to be self-evident, that all',
  ];
  const f: FontSpec = { family: 'Martian Mono', size, weight: 300 };
  setFont(ink, f);
  ink.save();
  ink.fillStyle = th.ink;
  for (let r = -9; r <= 9; r++) {
    if (r === 0) continue;
    const txt = lines[(r + 90) % lines.length] + '  ' + lines[(r * 7 + 91) % lines.length];
    const a = p * (0.12 + 0.18 * hash(r, 2)) * (1 - Math.abs(r) / 11);
    ink.globalAlpha = a;
    ink.fillText(txt, x0 - size * 6 * hash(r, 4), y0 + r * size * 1.35);
  }
  ink.restore();
}
