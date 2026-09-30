import type { TimedLine } from '../../score/timemap.ts';
import { C, rgba } from '../../motion/palette.ts';
import { clamp, decay, ease, hash, lerp, seg, smoothstep, spring } from '../../motion/math.ts';
import { drawRun, glyphs, measure, setFont, type FontSpec } from '../../motion/type.ts';
import { annotate, knockout, stamp } from '../../motion/kit/plate.ts';
import { odometer, probPanel, typewriter } from '../../motion/kit/instruments.ts';
import { captionLyrics } from '../../motion/kit/lyrics.ts';
import { Camera, polyline3, type Vec3 } from '../../motion/lattice.ts';
import type { F } from './shared.ts';

// ---------------------------------------------------------------------------
// helpers

/** characters of a line revealed by its word timing (typewriter sync) */
export function charsShown(L: TimedLine, t: number, text = L.text): number {
  let idx = 0;
  let shown = 0;
  for (const w of L.words) {
    const start = text.indexOf(w.text.replace(/[—]$/, ''), idx);
    if (start < 0) continue;
    const len = w.text.replace(/[—]$/, '').length;
    if (t < w.t0) return shown;
    const p = clamp((t - w.t0) / Math.max(0.05, (w.t1 - w.t0) * 0.85));
    shown = start + Math.round(len * p);
    idx = start + len;
    if (p >= 1) shown = Math.min(text.length, idx + 1);
  }
  return shown;
}

const TYPED = 'Once upon a ti';
const NUMS = [15, 14, 3, 5, -1, 21, 16, 15, 14, -1, 1, -1, 20, 9, 13];

/** layout of the typed line, shared by intro + verse 1 */
function typedLayout(F: F) {
  const { s } = F;
  const size = s.portrait ? 58 : 66;
  const f: FontSpec = { family: 'Martian Mono', size, weight: 300 };
  const full = TYPED + 'm';
  const w = measure(F.ink, f, full);
  const x = s.portrait ? s.cx - w / 2 : s.cx - w / 2 - (F.c.bar < 8 ? 190 : 0) * ease.inOutCubic(1 - seg(F.c.bar, 7, 8));
  const y = s.portrait ? s.H * 0.36 : s.cy - 10;
  return { f, x, y, w };
}

// ---------------------------------------------------------------------------
// INTRO: bars 0-8

export function intro(F: F) {
  const { s, c, th, ink, glow, hud } = F;
  const b = c.bar;
  const t = c.t;
  s.P.fade = 1 - ease.outCubic(seg(b, 0, 1.6));
  const L0 = c.lines[0];
  const L1 = c.lines[1];
  const { f, x, y } = typedLayout(F);

  // cursor blinks on the beat before typing
  const shown = charsShown(L0, t, TYPED);
  const blink = shown < TYPED.length || t < L1.t0 ? (c.phase < 0.5 ? 1 : 0) : 0;
  const mOn = t >= L1.t0;
  const endX = typewriter(ink, f, TYPED, x, y, b < 3.9 ? 0 : shown, {
    color: th.ink,
    cursor: b > 3.7 && !mOn,
    cursorBlink: blink,
    seed: 3,
  });

  // the m: sampled, printed in light
  if (mOn) {
    const age = t - L1.t0;
    const mw = measure(ink, f, 'm');
    ink.save();
    setFont(ink, f);
    ink.fillStyle = C.cherenkovDeep;
    ink.fillText('m', endX, y);
    ink.restore();
    glow.save();
    setFont(glow, f);
    const k = c.audio.kickP(t, 0.18);
    glow.globalAlpha = 0.55 + 0.45 * decay(age, 0.5) + 0.3 * k;
    glow.fillStyle = C.cherenkov;
    glow.fillText('m', endX, y);
    // the seed of light
    const sx = endX + mw / 2;
    const sy = y + 26;
    const r = 5 + 60 * decay(age, 0.25) + 5 * k;
    const g = glow.createRadialGradient(sx, sy, 0, sx, sy, r * 3);
    g.addColorStop(0, rgba(C.cherenkovHot, 1));
    g.addColorStop(0.2, rgba(C.cherenkov, 0.8));
    g.addColorStop(1, rgba(C.cherenkovDeep, 0));
    glow.fillStyle = g;
    glow.globalAlpha = 1;
    glow.beginPath();
    glow.arc(sx, sy, r * 3, 0, Math.PI * 2);
    glow.fill();
    glow.restore();
    s.P.flash = 0.08 * decay(age, 0.12);
    annotate(hud, th, sx, sy + 10, sx + (s.portrait ? 60 : 150), sy + 90, 'fig. 1 — the next letter, sampled', seg(b, 6.3, 7.3), { size: 14 });
  }

  // p(next | context) panel
  const pr = seg(b, 5.0, 5.7) * (1 - seg(b, 6.6, 7.2));
  if (pr > 0) {
    const pw = s.portrait ? 520 : 420;
    const px = s.portrait ? s.cx - pw / 2 : endX + 120;
    const py = s.portrait ? y + 60 : y - 120;
    probPanel(hud, th, px, py, pw, [
      { label: 'm', p: 0.964 },
      { label: 'n', p: 0.012 },
      { label: 'c', p: 0.006 },
      { label: 'e', p: 0.004 },
      { label: 'd', p: 0.002 },
    ], { reveal: pr, pick: seg(b, 5.7, 6.0), chosen: 0, chosenColor: C.cherenkovDeep });
  }

  // title card over a cyanotype watermark of what's coming
  const card = seg(b, 0.5, 1.5) * (1 - seg(b, 3.3, 3.9));
  if (card > 0) {
    const wm = seg(b, 0, 2.5) * (1 - seg(b, 3.2, 4.2));
    const xf = growthXfLocal(F, 0.9);
    F.cache.growthA.draw(glow, 0.25 + 0.35 * seg(b, 0, 3.5), {
      color: rgba(C.cherenkov, 0.13 * wm),
      widthFn: (th2) => 0.8 + th2 * 10,
      transform: xf,
    });
    const tsz = s.portrait ? 120 : 150;
    knockout(glow, s.cx, s.portrait ? s.H * 0.4 + tsz * 0.2 : s.cy + tsz * 0.1, s.portrait ? s.W * 0.5 : 520, tsz * 1.6, 0.95 * card);
    const tf: FontSpec = { family: 'Fraunces', size: tsz, weight: 300 };
    const wv = 120 + 380 * ease.outCubic(seg(b, 0.6, 2.4));
    const y0 = s.portrait ? s.H * 0.4 : s.cy - tsz * 0.35;
    ink.save();
    ink.globalAlpha = card;
    ink.fillStyle = th.ink;
    drawRun(ink, { ...tf, weight: wv }, 'Grown,', s.cx, y0, { align: 'center' });
    // "not crafted": outlined, left empty
    setFont(ink, { ...tf, weight: 200, italic: true });
    ink.strokeStyle = th.ink;
    ink.lineWidth = 1.4;
    ink.textAlign = 'center';
    ink.strokeText('not crafted', s.cx, y0 + tsz * 0.98);
    ink.restore();
    hud.save();
    hud.globalAlpha = card;
    hud.fillStyle = th.dim;
    const mono: FontSpec = { family: 'Martian Mono', size: 15, weight: 400, tracking: 0.18 };
    drawRun(hud, mono, 'NO. 03', s.cx, y0 - tsz * 0.95, { align: 'center' });
    hud.fillRect(s.cx - 40 * card, y0 - tsz * 0.82, 80 * card, 1);
    drawRun(hud, mono, 'ACT I · NONHUMAN MINDS · BOOK CH. 2', s.cx, y0 + tsz * 1.55, { align: 'center' });
    hud.restore();
  }
}

function growthXfLocal(F: F, zoom: number) {
  const R = (Math.max(F.s.W, F.s.H) / 2 / 1000) * 1.05 * zoom;
  return (x: number, y: number): [number, number] => [F.s.cx + x * R, F.s.cy + y * R];
}

// ---------------------------------------------------------------------------
// VERSE 1: bars 8-16

function numLayout(F: F, f: FontSpec, y: number) {
  const nf: FontSpec = { ...f, size: f.size * 0.82 };
  const toks = NUMS.map((n) => (n < 0 ? '·' : String(n)));
  const gap = nf.size * 0.55;
  const widths = toks.map((tk) => measure(F.ink, nf, tk));
  const total = widths.reduce((a, b) => a + b, 0) + gap * (toks.length - 1);
  let x = F.s.cx - total / 2;
  return toks.map((tk, i) => {
    const r = { tk, x, w: widths[i] };
    x += widths[i] + gap;
    return r;
  });
}

export function verse1(F: F) {
  const { s, c, th, ink, glow, hud } = F;
  const b = c.bar;
  const t = c.t;
  const lines = c.linesIn('v1');
  const { f, x, y } = typedLayout(F);
  const topY = s.portrait ? s.H * 0.2 : s.H * 0.2;
  // the typed line rises to the top as the page fills
  const rise = ease.inOutCubic(seg(b, 9.6, 10.4));
  const lineY = lerp(y, topY, rise);
  const gs = glyphs(ink, f, TYPED + 'm');
  const nl = numLayout(F, f, lineY);
  const flipT0 = c.T(8, 0.5);
  const nf: FontSpec = { ...f, size: f.size * 0.82, weight: 400 };
  // highlight 15,14,3 as "Fifteen, fourteen, three" are sung
  const L9 = lines[1];
  const hi = [0, 1, 2].map((k) => (L9 && L9.words[k] ? clamp((t - L9.words[k].t0) / 0.12) : 0));
  const fadeTop = 1 - seg(b, 11.2, 11.9);
  for (let i = 0; i < gs.length; i++) {
    const g = gs[i];
    const p = ease.inOutCubic(clamp((t - flipT0 - i * 0.055) / 0.28));
    const sy = Math.abs(Math.cos(p * Math.PI)); // split-flap squash
    const showNum = p > 0.5;
    const tx = lerp(x + g.x, nl[i].x, ease.inOutCubic(p));
    const isM = i === gs.length - 1;
    ink.save();
    ink.globalAlpha = fadeTop;
    ink.translate(tx, lineY);
    ink.scale(1, Math.max(0.02, sy));
    if (!showNum) {
      setFont(ink, f);
      ink.fillStyle = isM ? C.cherenkovDeep : th.ink;
      ink.fillText(g.ch, 0, 0);
    } else {
      setFont(ink, nf);
      const h = i < 3 ? hi[i] : 0;
      ink.fillStyle = h > 0 ? C.cherenkovDeep : th.ink;
      ink.fillText(nl[i].tk, 0, 0);
      if (h > 0) {
        ink.fillRect(0, 12, nl[i].w * h, 3);
      }
    }
    ink.restore();
  }
  annotate(hud, th, s.cx - (s.portrait ? 200 : 360), lineY + 30, s.cx - (s.portrait ? 150 : 420), lineY + 110, 'input  ·  A=1, B=2, C=3 …', seg(b, 8.6, 9.4) * fadeTop, { size: 14 });

  // weight sheet (bars 10-12) + lattice of sheets (from 11.5)
  sheets(F, b, t);

  // multiply / add / relu diagram (bars 12-14)
  const dg = seg(b, 12, 12.5) * (1 - seg(b, 14.6, 15.2));
  if (dg > 0) neuron(F, dg, b, t);

  // wrong guess (bars 14-16)
  const pr = seg(b, 14, 14.6);
  if (pr > 0) {
    const pw = s.portrait ? 560 : 440;
    const px = s.portrait ? s.cx - pw / 2 : s.W * 0.62;
    const py = s.portrait ? s.H * 0.52 : s.H * 0.3;
    probPanel(hud, th, px, py, pw, [
      { label: 'b', p: 0.652 },
      { label: 'q', p: 0.114 },
      { label: 'x', p: 0.071 },
      { label: 'm', p: 0.011 },
    ], { reveal: pr * (1 - seg(b, 15.8, 16)), pick: seg(b, 14.6, 14.9), chosen: 0, chosenColor: C.red, title: 'p( next │ "Once upon a ti" )' });
    const wrongL = lines[7];
    if (wrongL) {
      const sp = clamp((t - wrongL.words[0].t0) / 0.6);
      stamp(hud, px + pw * 0.62, py + 110, 'WRONG', sp * (1 - seg(b, 15.8, 16)), { size: 70, color: C.red, rot: -0.12 });
    }
    // the hero: a gradient ∇ arrives
    const heroP = seg(b, 15.4, 15.9);
    if (heroP > 0) {
      const hx = s.portrait ? s.cx : s.W * 0.3;
      const hy = s.portrait ? s.H * 0.75 : s.H * 0.55;
      const sc = spring(t - c.T(15, 1.6), 2, 0.5);
      glow.save();
      setFont(glow, { family: 'Fraunces', size: 220 * sc, weight: 300 });
      glow.fillStyle = C.cherenkov;
      glow.textAlign = 'center';
      glow.globalAlpha = heroP;
      glow.fillText('∇', hx, hy + 70);
      glow.restore();
      annotate(hud, th, hx + 60, hy - 40, hx + 170, hy - 110, 'the gradient', heroP, { size: 15 });
    }
  }

  // captions
  captionLyrics(ink, th, lines, t, {
    x: s.portrait ? s.W * 0.08 : s.W * 0.075,
    y: s.portrait ? s.H * 0.9 : s.H * 0.86,
    maxW: s.portrait ? s.W * 0.84 : s.W * 0.5,
    size: s.portrait ? 50 : 54,
    history: 1,
  });
}

/** a page of weights that fills, then becomes one sheet in an infinite stack */
function sheets(F: F, b: number, t: number) {
  const { s, c, th, ink, hud } = F;
  const fillP = seg(b, 10, 11.1);
  if (fillP <= 0) return;
  const pull = ease.inOutCubic(seg(b, 11.5, 13.5));
  const cols = s.portrait ? 9 : 14;
  const rows = s.portrait ? 12 : 8;
  const cw = s.portrait ? 104 : 92;
  const rh = 36;
  const gw = cols * cw;
  const gh = rows * rh;
  const cam = new Camera().set({
    eye: [0, lerp(0, 3.5, pull), lerp(-7, -26, pull)],
    target: [0, 0, lerp(0, 8, pull)],
    fov: 42,
    cx: s.cx,
    cy: s.cy + 10,
    h: s.H,
  });
  // world scale: the focus sheet is ~ gw units wide at z=0 -> 1 world unit = gw/6 px at start
  const sheetW = 6;
  const sheetH = (sheetW * gh) / gw;
  const mono: FontSpec = { family: 'Martian Mono', size: 15, weight: 400 };
  const negZero = seg(b, 13, 13.6);
  const fadeOut = 1 - seg(b, 15.5, 16);
  // distant sheets (drawn back to front)
  if (pull > 0) {
    const pts: { x: number; y: number; z: number }[] = [];
    const R = 6;
    for (let zi = 8; zi >= 0; zi--)
      for (let yi = -3; yi <= 3; yi++)
        for (let xi = -R; xi <= R; xi++) {
          if (xi === 0 && yi === 0 && zi === 0) continue;
          pts.push({ x: xi * sheetW * 1.18, y: yi * sheetH * 1.3, z: zi * 7 });
        }
    for (const p of pts) {
      const o = cam.project([p.x - sheetW / 2, p.y + sheetH / 2, p.z]);
      const q = cam.project([p.x + sheetW / 2, p.y - sheetH / 2, p.z]);
      if (!o.ok || !q.ok) continue;
      const a = pull * clamp(1 - p.z / 60) * 0.9 * fadeOut;
      if (a < 0.02) continue;
      const w = q.x - o.x;
      const h = q.y - o.y;
      ink.globalAlpha = a * 0.5;
      ink.fillStyle = 'rgba(40,32,20,0.18)';
      ink.fillRect(o.x + w * 0.03, o.y + h * 0.06, w, h);
      ink.globalAlpha = a;
      ink.fillStyle = '#F6F2E8';
      ink.fillRect(o.x, o.y, w, h);
      ink.strokeStyle = th.hair;
      ink.lineWidth = 0.8;
      ink.strokeRect(o.x, o.y, w, h);
      // text lines, like rows of tiny numbers
      ink.fillStyle = th.inkSoft;
      const lines = 8;
      for (let li = 0; li < lines; li++) {
        const ly = o.y + h * (0.12 + (li / lines) * 0.82);
        for (let ci = 0; ci < 6; ci++) {
          const seedw = hash(p.x * 10 + p.y + ci, li, p.z);
          ink.globalAlpha = a * (0.35 + 0.3 * seedw);
          ink.fillRect(o.x + w * (0.06 + ci * 0.15), ly, w * 0.1, Math.max(0.6, h * 0.035));
        }
      }
    }
    ink.globalAlpha = 1;
  }
  // the focus sheet with real numbers
  const o = cam.project([-sheetW / 2, sheetH / 2, 0]);
  const q = cam.project([sheetW / 2, -sheetH / 2, 0]);
  if (!o.ok || !q.ok) return;
  const k = (q.x - o.x) / gw;
  ink.save();
  ink.translate(o.x, o.y);
  ink.scale(k, k);
  ink.globalAlpha = fadeOut;
  ink.strokeStyle = th.ink;
  ink.lineWidth = 1 / k;
  ink.strokeRect(-20, -20, gw + 40, gh + 30);
  setFont(ink, mono);
  const n = cols * rows;
  for (let i = 0; i < n; i++) {
    const cx = i % cols;
    const cy = Math.floor(i / cols);
    const order = (cx + cy * 1.7) / (cols + rows * 1.7);
    const appear = clamp((fillP - order * 0.8) / 0.2);
    if (appear <= 0) continue;
    let w = F.cache.weights[i];
    const neg = w.startsWith('−');
    const zeroed = neg && negZero > hash(i, 9) ;
    if (zeroed) w = ' 0.000';
    ink.globalAlpha = fadeOut * appear * (zeroed ? 0.35 : 1);
    ink.fillStyle = zeroed ? th.dim : th.ink;
    // random flicker while filling
    const txt = appear < 1 ? (hash(i, Math.floor(t * 30)) > 0.5 ? '+' : '−') + hash(i, Math.floor(t * 30), 3).toFixed(3) : w;
    ink.fillText(txt, cx * cw, cy * rh + 18);
  }
  ink.restore();
  if (pull < 0.3) {
    annotate(hud, th, o.x + (q.x - o.x) * 0.98, o.y - 10, o.x + (q.x - o.x) * 0.98 + 60, o.y - 60, 'weights · random, to start', seg(b, 10.6, 11.2) * (1 - seg(b, 11.5, 11.9)), { size: 14 });
  }
  // parameter counter
  const cp = seg(b, 11, 11.4) * fadeOut;
  if (cp > 0) {
    hud.save();
    hud.globalAlpha = cp;
    hud.fillStyle = th.dim;
    const lab: FontSpec = { family: 'Martian Mono', size: 14, weight: 400, tracking: 0.1 };
    const rx = s.portrait ? s.W * 0.08 : s.W * 0.075;
    const ry = s.portrait ? s.H * 0.14 : s.H * 0.13;
    drawRun(hud, lab, 'PARAMETERS', rx, ry);
    hud.fillStyle = th.ink;
    const v = 4e12 * ease.outExpo(seg(b, 11, 12.5));
    odometer(hud, { family: 'Martian Mono', size: 30, weight: 300 }, rx, ry + 40, v, { digits: 13, group: true, color: th.ink });
    hud.restore();
  }
}

/** a single artificial neuron: multiply, add, zero-out negatives */
function neuron(F: F, a: number, b: number, t: number) {
  const { s, th, hud, glow } = F;
  const ox = s.portrait ? s.cx - 260 : s.W * 0.585;
  const oy = s.portrait ? s.H * 0.6 : s.H * 0.53;
  const sc = s.portrait ? 1 : 1;
  hud.save();
  hud.globalAlpha = a;
  // pinned card
  const cx0 = ox - 60;
  const cy0 = oy - 175;
  const cw0 = 620;
  const ch0 = 330;
  hud.fillStyle = 'rgba(40,32,20,0.16)';
  hud.fillRect(cx0 + 8, cy0 + 10, cw0, ch0);
  hud.fillStyle = '#F4EFE4';
  hud.fillRect(cx0, cy0, cw0, ch0);
  hud.strokeStyle = th.hair;
  hud.lineWidth = 1;
  hud.strokeRect(cx0, cy0, cw0, ch0);
  hud.strokeStyle = th.ink;
  hud.fillStyle = th.ink;
  hud.lineWidth = 1.2;
  const ins = [-90, 0, 90];
  const sum = { x: ox + 250 * sc, y: oy };
  const outp = { x: ox + 460 * sc, y: oy };
  const mono: FontSpec = { family: 'Martian Mono', size: 14, weight: 400 };
  const vals = ['15', '14', '3'];
  const wts = ['+0.38', '−1.07', '+0.51'];
  ins.forEach((dy, i) => {
    const ix = ox;
    const iy = oy + dy;
    hud.beginPath();
    hud.arc(ix, iy, 16, 0, Math.PI * 2);
    hud.stroke();
    drawRun(hud, mono, vals[i], ix, iy + 5, { align: 'center' });
    hud.beginPath();
    hud.moveTo(ix + 16, iy);
    hud.lineTo(sum.x - 24, sum.y + dy * 0.12);
    hud.stroke();
    drawRun(hud, { ...mono, size: 12 }, '× ' + wts[i], ix + 70, iy + dy * -0.05 - 8);
    // signal dot
    const ph = (t * 1.4 + i * 0.2) % 1;
    const dx = ix + 16 + (sum.x - 24 - ix - 16) * ph;
    const dyy = iy + (sum.y + dy * 0.12 - iy) * ph;
    glow.save();
    glow.globalAlpha = a * 0.9;
    glow.fillStyle = C.cherenkov;
    glow.beginPath();
    glow.arc(dx, dyy, 4, 0, Math.PI * 2);
    glow.fill();
    glow.restore();
  });
  hud.beginPath();
  hud.arc(sum.x, sum.y, 24, 0, Math.PI * 2);
  hud.stroke();
  drawRun(hud, { family: 'Fraunces', size: 30, weight: 400 }, '+', sum.x, sum.y + 10, { align: 'center' });
  // relu box
  const rp = seg(b, 13, 13.5);
  hud.beginPath();
  hud.moveTo(sum.x + 24, sum.y);
  hud.lineTo(outp.x - 60, outp.y);
  hud.stroke();
  const bx = outp.x - 60;
  hud.strokeRect(bx, oy - 40, 90, 80);
  if (rp > 0) {
    hud.save();
    hud.globalAlpha = a * rp;
    hud.lineWidth = 2;
    hud.beginPath();
    hud.moveTo(bx + 8, oy + 20);
    hud.lineTo(bx + 45, oy + 20);
    hud.lineTo(bx + 45 + 37 * ease.outCubic(rp), oy + 20 - 50 * ease.outCubic(rp));
    hud.stroke();
    hud.restore();
    drawRun(hud, { ...mono, size: 11 }, 'max(0, x)', bx + 45, oy + 58, { align: 'center' });
  }
  drawRun(hud, { ...mono, size: 12, tracking: 0.08 }, 'FIG. 1b · ONE ARTIFICIAL NEURON', ox - 30, oy - 140);
  drawRun(hud, { ...mono, size: 12 }, 'multiply · add · zero the negatives', ox - 30, oy + 135);
  hud.restore();
}

// ---------------------------------------------------------------------------
// PRE-CHORUS: bars 16-24 : descending the loss landscape

/** how many descent steps have been taken at bar b */
function stepsAt(b: number): number {
  // a single deliberate step on each "a little bigger / smaller"
  if (b < 16.5) return 0;
  if (b < 17.5) return 1 + Math.floor((b - 16.5) * 0) + (b >= 16.5 ? 0 : 0);
  if (b < 18) return 2;
  if (b < 19) return 2 + Math.floor((b - 18) * 4); // per beat
  if (b < 20) return 6 + Math.floor((b - 19) * 8); // 8ths
  if (b < 22) return 14 + Math.floor((b - 20) * 16 * (1 + (b - 20) * 3)); // accelerating
  return 14 + 16 * 2 * 7 + Math.floor((b - 22) * 200);
}

export function pre(F: F, id: 'pre1') {
  const { s, c, th, ink, glow, hud } = F;
  const b = c.bar;
  const t = c.t;
  const A = F.cache;
  const { field, path } = A;
  const lb = b - 16; // 0..8
  const draw = ease.inOutCubic(seg(lb, 0, 1.2));
  const dissolve = seg(lb, 6.0, 7.2);
  const collapse = seg(lb, 7.0, 7.75);
  const orbit = lerp(-0.35, 0.25, seg(lb, 0, 8)) + Math.sin(t * 0.3) * 0.02;
  const nSteps = Math.min(path.length - 1, stepsAt(b));
  const cur = path[nSteps];
  // world: field u,v in [0,1] -> x,z in [-6,6] x [-4,4], height h -> y
  const hs = 5.5;
  const toW = (u: number, v: number, h: number): Vec3 => [(u - 0.5) * 12, h * hs - 1.2, (v - 0.5) * 8];
  const focus = toW(cur.u, cur.v, cur.h);
  const push = ease.inCubic(seg(lb, 5, 7.9));
  const dist = lerp(15, 5.5, push);
  const tgt: Vec3 = [lerp(0, focus[0], push), lerp(-0.5, focus[1], push), lerp(0, focus[2], push)];
  const cam = new Camera().set({
    eye: [tgt[0] + Math.sin(orbit) * dist, tgt[1] + dist * 0.62, tgt[2] - Math.cos(orbit) * dist],
    target: tgt,
    fov: s.portrait ? 55 : 42,
    cx: s.cx,
    cy: s.cy + (s.portrait ? -40 : 30),
    h: s.H,
  });
  // engraved contours, lifted into 3D
  const alpha = (1 - dissolve * 0.85) * (1 - collapse);
  if (alpha > 0.01) {
    const shake = c.audio.snareP(t, 0.08) * seg(lb, 6, 7.8) * 0.02;
    field.sets.forEach((set, li) => {
      const drawn = clamp(draw * field.sets.length * 1.2 - li * 0.9);
      if (drawn <= 0) return;
      const index = li % 5 === 0;
      const segs = set.segs;
      ink.save();
      ink.strokeStyle = th.ink;
      ink.globalAlpha = alpha * (index ? 0.85 : 0.5) * drawn;
      ink.lineWidth = index ? 1.5 : 0.8;
      ink.beginPath();
      const hh = set.level;
      for (let i = 0; i < segs.length; i += 4) {
        const u0 = segs[i] / (field.cols - 1);
        const v0 = segs[i + 1] / (field.rows - 1);
        const u1 = segs[i + 2] / (field.cols - 1);
        const v1 = segs[i + 3] / (field.rows - 1);
        const p = cam.project(toW(u0, v0, hh + Math.sin(u0 * 40 + t * 30) * shake));
        const q = cam.project(toW(u1, v1, hh + Math.sin(u1 * 40 + t * 30) * shake));
        if (!p.ok || !q.ok) continue;
        ink.moveTo(p.x, p.y);
        ink.lineTo(q.x, q.y);
      }
      ink.stroke();
      ink.restore();
    });
  }
  // descent trail (light) and bead
  if (nSteps > 0 || lb > 0.5) {
    const pts: Vec3[] = [];
    for (let i = 0; i <= nSteps; i++) pts.push(toW(path[i].u, path[i].v, path[i].h + 0.012));
    glow.save();
    glow.globalCompositeOperation = 'lighter';
    polyline3(glow, cam, pts, { color: C.cherenkov, width: 3, alpha: 0.9 * (1 - collapse * 0.7) });
    polyline3(glow, cam, pts, { color: C.cherenkovHot, width: 1.2, alpha: 0.9 * (1 - collapse) });
    glow.restore();
  }
  const bp = cam.project(focus);
  if (bp.ok) {
    const stepAge = c.audio.kickP(t, 0.1);
    const r = 7 + 4 * stepAge + 10 * seg(lb, 7, 8);
    const g = glow.createRadialGradient(bp.x, bp.y, 0, bp.x, bp.y, r * 4);
    g.addColorStop(0, rgba(C.cherenkovHot, 1));
    g.addColorStop(0.25, rgba(C.cherenkov, 0.9));
    g.addColorStop(1, rgba(C.cherenkovDeep, 0));
    glow.fillStyle = g;
    glow.beginPath();
    glow.arc(bp.x, bp.y, r * 4, 0, Math.PI * 2);
    glow.fill();
  }
  // readouts
  const rx = s.portrait ? s.W * 0.08 : s.W * 0.075;
  const ry = s.portrait ? s.H * 0.12 : s.H * 0.14;
  const lab: FontSpec = { family: 'Martian Mono', size: 13, weight: 400, tracking: 0.1 };
  const val: FontSpec = { family: 'Martian Mono', size: 28, weight: 300 };
  const ro = seg(lb, 0.5, 1) * (1 - collapse);
  hud.save();
  hud.globalAlpha = ro;
  hud.fillStyle = th.dim;
  drawRun(hud, lab, 'LOSS', rx, ry);
  drawRun(hud, lab, 'STEP', rx, ry + 80);
  hud.fillStyle = th.ink;
  drawRun(hud, val, (4.8 * Math.exp(-nSteps / 120) + 0.21).toFixed(4), rx, ry + 36);
  odometer(hud, val, rx, ry + 116, lb < 6 ? nSteps : nSteps * 1400, { digits: 9, group: true, color: th.ink });
  const wp = seg(lb, 4, 4.4);
  if (wp > 0) {
    hud.globalAlpha = ro * wp;
    hud.fillStyle = th.dim;
    drawRun(hud, lab, 'WORDS READ', rx, ry + 160);
    hud.fillStyle = th.ink;
    odometer(hud, val, rx, ry + 196, 1.4e12 * ease.outExpo(seg(lb, 4, 5)), { digits: 13, group: true, color: th.ink });
  }
  const mp = seg(lb, 4.5, 4.9);
  if (mp > 0) {
    hud.globalAlpha = ro * mp;
    hud.fillStyle = th.dim;
    drawRun(hud, lab, 'MONTHS', rx, ry + 240);
    hud.fillStyle = th.ink;
    drawRun(hud, val, String(Math.min(8, Math.floor(1 + 8 * seg(lb, 4.5, 5.3)))), rx, ry + 276);
  }
  const dp = seg(lb, 5, 5.4);
  if (dp > 0) {
    hud.globalAlpha = ro * dp;
    hud.fillStyle = th.dim;
    drawRun(hud, lab, 'COMPUTE (USD)', rx, ry + 320);
    hud.fillStyle = th.ink;
    odometer(hud, val, rx, ry + 356, 4e8 * ease.outExpo(seg(lb, 5, 6)), { digits: 9, group: true, color: th.ink });
  }
  hud.restore();
  annotate(hud, th, s.W * (s.portrait ? 0.7 : 0.8), s.H * 0.78, s.W * (s.portrait ? 0.55 : 0.86), s.H * 0.86, 'fig. 2 — the loss landscape', seg(lb, 1, 2) * (1 - collapse), { size: 14 });

  // "nobody reads the numbers": the landscape turns to unreadable numbers
  if (dissolve > 0) {
    const n = 900;
    ink.save();
    setFont(ink, { family: 'Martian Mono', size: 11, weight: 400 });
    ink.fillStyle = th.ink;
    for (let i = 0; i < n; i++) {
      const hx = hash(i, 1);
      const hy = hash(i, 2);
      const a = dissolve * (1 - collapse) * (0.15 + 0.35 * hash(i, 3));
      if (a < 0.02) continue;
      ink.globalAlpha = a;
      ink.fillText(A.weights[i % A.weights.length], hx * s.W, hy * s.H);
    }
    ink.restore();
  }
  // captions (centered, pre-chorus style)
  captionLyrics(ink, th, c.linesIn(id).filter((l) => l.voice !== 'backing'), t, {
    x: s.portrait ? s.W * 0.08 : s.W * 0.075,
    y: s.portrait ? s.H * 0.9 : s.H * 0.86,
    maxW: s.portrait ? s.W * 0.84 : s.W * 0.55,
    size: s.portrait ? 50 : 56,
    history: 1,
  });
  // backing vocal whispers in accent mono near the bead
  for (const L of c.linesIn(id).filter((l) => l.voice === 'backing')) {
    const p = seg(t, L.t0, L.t0 + 0.1) * (1 - seg(t, L.t1 + 0.3, L.t1 + 0.7));
    if (p <= 0 || !bp.ok) continue;
    hud.save();
    hud.globalAlpha = p;
    hud.fillStyle = C.cherenkovDeep;
    drawRun(hud, { family: 'Martian Mono', size: 18, weight: 400, italic: false }, L.text, bp.x + 26, bp.y + 50);
    hud.restore();
  }
  // collapse to darkness around the bead before the chorus
  if (collapse > 0 && bp.ok) {
    // iris closes to night around the bead; light turns emissive
    s.P.night = collapse;
    const rad = Math.hypot(s.W, s.H) * (1 - ease.inCubic(collapse)) * 0.9 + 40;
    const g = ink.createRadialGradient(bp.x, bp.y, rad * 0.55, bp.x, bp.y, rad);
    g.addColorStop(0, rgba(C.night, 0));
    g.addColorStop(1, rgba(C.night, clamp(collapse * 1.6)));
    ink.save();
    ink.fillStyle = g;
    ink.fillRect(0, 0, s.W, s.H);
    ink.restore();
  }
  void smoothstep;
}
