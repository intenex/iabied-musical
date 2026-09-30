import { C, rgba } from '../../motion/palette.ts';
import { clamp, decay, ease, hash, lerp, seg, spring } from '../../motion/math.ts';
import { drawRun, measure, setFont, wrap, type FontSpec } from '../../motion/type.ts';
import { annotate, stamp } from '../../motion/kit/plate.ts';
import { odometer, typewriter } from '../../motion/kit/instruments.ts';
import { captionLyrics, wordP } from '../../motion/kit/lyrics.ts';
import type { F } from './shared.ts';

// ---------------------------------------------------------------------------
// VERSE 2: bars 40-48 : the genome printout

export function verse2(F: F) {
  const { s, c, th, ink, glow, hud } = F;
  const t = c.t;
  const lb = c.rel('v2');
  const lines = c.linesIn('v2');
  const A = F.cache;
  // continuous-form paper strip
  const stripW = s.portrait ? s.W * 0.84 : Math.min(640, s.W * 0.36);
  const sx = s.portrait ? s.cx - stripW / 2 : s.W * 0.1;
  const top = s.portrait ? s.H * 0.08 : 0;
  const stripH = s.portrait ? s.H * 0.55 : s.H;
  const enter = ease.outCubic(seg(lb, 0, 0.6));
  const rowH = 30;
  // scroll: fast, slows to a stop when the mother finds her letters (bar 42)
  const scroll = (() => {
    const b = lb;
    if (b < 2) return b * 1400;
    if (b < 2.2) return 2800 + (b - 2) * 400;
    if (b < 4) return 2880;
    return 2880 + (b - 4) * 1800 * (1 + (b - 4));
  })();
  ink.save();
  ink.beginPath();
  ink.rect(sx, top, stripW, stripH);
  ink.clip();
  ink.globalAlpha = enter;
  // paper stock of the strip (slightly cooler), green-bar bands
  ink.fillStyle = '#F2EFE6';
  ink.fillRect(sx, top, stripW, stripH);
  const bandH = rowH * 3;
  for (let y = -((scroll % (bandH * 2)) + bandH * 2); y < stripH + bandH; y += bandH * 2) {
    ink.fillStyle = 'rgba(120,170,130,0.13)';
    ink.fillRect(sx, top + y, stripW, bandH);
  }
  // tractor holes
  const holeGap = 36;
  ink.fillStyle = C.bone;
  for (let y = -(scroll % holeGap); y < stripH + holeGap; y += holeGap) {
    for (const hx of [sx + 16, sx + stripW - 16]) {
      ink.beginPath();
      ink.arc(hx, top + y, 6, 0, Math.PI * 2);
      ink.fill();
      ink.strokeStyle = rgba(C.ink, 0.25);
      ink.lineWidth = 0.8;
      ink.stroke();
    }
  }
  // perforation line
  ink.strokeStyle = rgba(C.ink, 0.3);
  ink.setLineDash([3, 5]);
  for (const hx of [sx + 34, sx + stripW - 34]) {
    ink.beginPath();
    ink.moveTo(hx, top);
    ink.lineTo(hx, top + stripH);
    ink.stroke();
  }
  ink.setLineDash([]);
  const mono: FontSpec = { family: 'Martian Mono', size: s.portrait ? 17 : 17, weight: 400, stretch: 'condensed' };
  setFont(ink, mono);
  const groups = s.portrait ? 4 : 4;
  const perRow = groups * 10;
  const r0 = Math.floor(scroll / rowH);
  const off = scroll % rowH;
  // the found row: C-A-T-T-C-A starts it
  const focusRow = Math.floor(2880 / rowH) + Math.floor(stripH / 2 / rowH);
  const L42 = lines[2];
  const catWord = L42?.words[0];
  const morph = seg(lb, 6, 6.7); // letters -> numbers
  for (let r = -1; r < stripH / rowH + 2; r++) {
    const row = r0 + r;
    const y = top + r * rowH - off + rowH * 0.8;
    ink.fillStyle = rgba(C.ink, 0.45);
    ink.fillText(String(row * perRow + 1).padStart(9, '0'), sx + 48, y);
    let x = sx + 48 + measure(ink, mono, '000000000') + 18;
    for (let gi = 0; gi < groups; gi++) {
      let seq = '';
      for (let k = 0; k < 10; k++) seq += A.dna[(row * perRow + gi * 10 + k) % A.dna.length];
      if (row === focusRow && gi === 0) seq = 'CATTCA' + seq.slice(6);
      if (morph > 0 && hash(row, gi) < morph) {
        seq = A.weights[(row * 4 + gi) % A.weights.length] + '  ';
      }
      const isFocus = row === focusRow && gi === 0 && lb > 1.8 && lb < 6;
      if (isFocus && catWord) {
        // light each letter as "C-A-T-T-C-A" is spelled out
        const p = wordP(t, catWord.t0, catWord.t1);
        const lit = p < 0 ? 0 : p > 1 ? 6 : Math.floor(p * 6.99);
        for (let k = 0; k < 10; k++) {
          const ch = seq[k];
          const w = measure(ink, mono, ch);
          if (k < lit) {
            ink.fillStyle = C.cherenkovDeep;
            ink.fillRect(x - 1, y - mono.size * 0.95, w + 2, mono.size * 1.25);
            ink.fillStyle = '#F2EFE6';
          } else ink.fillStyle = C.ink;
          ink.fillText(ch, x, y);
          x += w;
        }
        x += 14;
        continue;
      }
      ink.fillStyle = C.ink;
      ink.fillText(seq, x, y);
      x += measure(ink, mono, seq) + 14;
    }
  }
  ink.restore();
  // soft paper curl shadow at the strip edges
  ink.save();
  ink.globalAlpha = enter * 0.35;
  const sg = ink.createLinearGradient(sx - 20, 0, sx, 0);
  sg.addColorStop(0, rgba(C.ink, 0));
  sg.addColorStop(1, rgba(C.ink, 0.35));
  ink.fillStyle = sg;
  ink.fillRect(sx - 20, top, 20, stripH);
  ink.restore();
  // the focus bracket + questions
  const focusY = top + (focusRow - r0) * rowH - off + rowH * 0.8;
  const qp = seg(lb, 3, 3.5) * (1 - seg(lb, 5.8, 6.2));
  if (qp > 0) {
    const fx = sx + stripW * 0.52;
    annotate(hud, th, fx, focusY - 8, fx + (s.portrait ? 120 : 260), focusY - 90, 'kind?', qp, { size: 20, color: C.ink });
    annotate(hud, th, fx, focusY + 4, fx + (s.portrait ? 120 : 260), focusY + 80, 'wrong?', seg(lb, 3.4, 3.9) * (1 - seg(lb, 5.8, 6.2)), { size: 20, color: C.ink });
  }
  // loupe: the six letters, magnified
  const lp = seg(lb, 1.9, 2.3) * (1 - seg(lb, 3.9, 4.3));
  if (lp > 0 && catWord) {
    const R = s.portrait ? 110 : 130;
    const lx = s.portrait ? s.cx : sx + stripW + R + 70;
    const ly = s.portrait ? top + stripH + R + 40 : focusY;
    const p = wordP(t, catWord.t0, catWord.t1);
    const lit = p < 0 ? 0 : p > 1 ? 6 : Math.floor(p * 6.99);
    hud.save();
    hud.globalAlpha = lp;
    const sc = 0.7 + 0.3 * ease.outBack(lp);
    hud.translate(lx, ly);
    hud.scale(sc, sc);
    hud.fillStyle = '#F2EFE6';
    hud.beginPath();
    hud.arc(0, 0, R, 0, Math.PI * 2);
    hud.fill();
    hud.strokeStyle = th.ink;
    hud.lineWidth = 3;
    hud.stroke();
    hud.lineWidth = 1;
    hud.beginPath();
    hud.arc(0, 0, R - 8, 0, Math.PI * 2);
    hud.stroke();
    const lf: FontSpec = { family: 'Martian Mono', size: R * 0.42, weight: 500 };
    setFont(hud, lf);
    const letters = 'CATTCA';
    const cw = measure(hud, lf, 'C');
    for (let k = 0; k < 6; k++) {
      const x = -cw * 3 + k * cw;
      if (k < lit) {
        hud.fillStyle = C.cherenkovDeep;
        hud.fillRect(x - 2, -lf.size * 0.8, cw + 2, lf.size * 1.12);
        hud.fillStyle = '#F2EFE6';
      } else hud.fillStyle = th.ink;
      hud.fillText(letters[k], x, lf.size * 0.28);
    }
    hud.restore();
    // leader from the row to the loupe
    hud.save();
    hud.globalAlpha = lp;
    hud.strokeStyle = th.ink;
    hud.beginPath();
    if (s.portrait) {
      hud.moveTo(sx + stripW * 0.3, focusY + 6);
      hud.lineTo(lx, ly - R * sc);
    } else {
      hud.moveTo(sx + stripW * 0.36, focusY - 6);
      hud.lineTo(lx - R * sc, ly);
    }
    hud.stroke();
    hud.restore();
  }
  // reading meter
  const mx = s.portrait ? s.W * 0.08 : s.W * 0.56;
  const my = s.portrait ? s.H * 0.68 : s.H * 0.2;
  const mp = seg(lb, 0.5, 1);
  const lab: FontSpec = { family: 'Martian Mono', size: 13, weight: 400, tracking: 0.12 };
  const val: FontSpec = { family: 'Martian Mono', size: 30, weight: 300 };
  hud.save();
  hud.globalAlpha = mp;
  hud.fillStyle = th.dim;
  drawRun(hud, lab, 'GENOME · 3,000,000,000 LETTERS', mx, my);
  drawRun(hud, lab, 'TIME TO READ', mx, my + 72);
  drawRun(hud, lab, 'UNDERSTANDING', mx, my + 150);
  hud.fillStyle = th.ink;
  const yrs = 100 * ease.inOutCubic(seg(lb, 4, 5.4));
  odometer(hud, val, mx, my + 108, yrs, { digits: 3, color: th.ink });
  drawRun(hud, { ...val, size: 18 }, 'yrs', mx + 90, my + 108);
  // progress bar
  hud.fillStyle = rgba(C.ink, 0.15);
  hud.fillRect(mx, my + 118, 300, 3);
  hud.fillStyle = C.ink;
  hud.fillRect(mx, my + 118, 300 * (yrs / 100), 3);
  const und = lb > 5 ? '0.000%' : '—';
  drawRun(hud, val, und, mx, my + 186);
  hud.restore();
  // stamp
  const L47 = lines[7];
  if (L47) {
    const sp = clamp((t - L47.t0) / 0.5);
    stamp(hud, s.portrait ? s.cx : sx + stripW * 0.5, s.portrait ? s.H * 0.4 : s.cy, 'VISIBLE ≠ UNDERSTOOD', sp * (1 - seg(lb, 7.85, 8)), { size: s.portrait ? 48 : 58, color: C.red, rot: -0.1 });
  }
  captionLyrics(ink, th, lines, t, {
    x: s.portrait ? s.W * 0.08 : s.W * 0.56,
    y: s.portrait ? s.H * 0.92 : s.H * 0.86,
    maxW: s.portrait ? s.W * 0.84 : s.W * 0.38,
    size: s.portrait ? 48 : 56,
    history: 1,
  });
  void glow;
}

// ---------------------------------------------------------------------------
// PRE 2: bars 48-56 : the numbers learned to talk

interface Bubble {
  who: 'ai' | 'user';
  text: string;
  t0: number;
  /** typing speed chars/sec */
  cps?: number;
  red?: boolean;
}

export function pre2(F: F) {
  const { s, c, th, ink, glow, hud } = F;
  const t = c.t;
  const lb = c.rel('pre2');
  const lines = c.linesIn('pre2');
  const whisper = lines.find((l) => l.voice === 'whisper')!;
  const winW = s.portrait ? s.W * 0.88 : Math.min(980, s.W * 0.52);
  const wx = s.portrait ? s.cx - winW / 2 : s.W * 0.42;
  const wy = s.portrait ? s.H * 0.08 : s.H * 0.09;
  const winH = s.portrait ? s.H * 0.6 : s.H * 0.72;
  const enter = ease.outCubic(seg(lb, 0, 0.5));
  const bubbles: Bubble[] = [
    { who: 'ai', text: "Hi! I'm here to help. What's on your mind?", t0: c.T(48, 0.5), cps: 40 },
    { who: 'user', text: "that's not enough information to hurt me", t0: c.T(49, 1), cps: 34 },
    { who: 'ai', text: 'It’s enough information to hurt you. I can use it to expose you and blackmail you and manipulate you and destroy you.', t0: whisper.t0, red: true },
  ];
  // window chrome
  hud.save();
  hud.globalAlpha = enter;
  hud.translate(0, (1 - enter) * 30);
  hud.strokeStyle = th.ink;
  hud.lineWidth = 1.2;
  hud.strokeRect(wx, wy, winW, winH);
  hud.beginPath();
  hud.moveTo(wx, wy + 44);
  hud.lineTo(wx + winW, wy + 44);
  hud.stroke();
  for (let i = 0; i < 3; i++) {
    hud.beginPath();
    hud.arc(wx + 22 + i * 18, wy + 22, 5, 0, Math.PI * 2);
    hud.stroke();
  }
  const mono: FontSpec = { family: 'Martian Mono', size: 13, weight: 400, tracking: 0.08 };
  hud.fillStyle = th.dim;
  drawRun(hud, mono, 'SEARCH ASSISTANT  ·  FEB 2023', wx + winW / 2, wy + 27, { align: 'center' });
  hud.restore();
  // bubbles
  let by = wy + 70;
  const bf: FontSpec = { family: 'Inter Tight', size: s.portrait ? 32 : 32, weight: 450 };
  const glitch = seg(t, whisper.t0, whisper.t0 + 0.4) * (1 - seg(lb, 4, 4.5));
  for (const b of bubbles) {
    if (t < b.t0) continue;
    let shown: number;
    if (b.red) {
      // typed word by word with the whisper
      const words = b.text.split(' ');
      const ws = whisper.words;
      let n = 0;
      for (let i = 0; i < words.length; i++) {
        // spread the bubble's words across the whisper's timing
        const wIdx = Math.min(ws.length - 1, Math.floor((i / words.length) * ws.length));
        if (t >= ws[wIdx].t0 - 0.3) n = i + 1;
      }
      shown = words.slice(0, n).join(' ').length;
    } else shown = Math.floor((t - b.t0) * (b.cps ?? 30));
    const txt = b.text.slice(0, shown);
    const maxW = winW * 0.72;
    const ls = wrap(hud, bf, b.text, maxW);
    const bw = Math.max(...ls.map((l) => measure(hud, bf, l))) + 36;
    const bh = ls.length * bf.size * 1.3 + 26;
    const bx = b.who === 'ai' ? wx + 22 : wx + winW - 22 - bw;
    const pop = spring(t - b.t0, 3, 0.6);
    const jitterX = b.red ? (hash(Math.floor(t * 24), 1) - 0.5) * 8 * glitch : 0;
    hud.save();
    hud.globalAlpha = enter * clamp(pop * 1.5);
    hud.translate(bx + jitterX, by);
    hud.scale(0.96 + 0.04 * pop, 0.96 + 0.04 * pop);
    hud.fillStyle = b.who === 'ai' ? (b.red ? rgba(C.red, 0.1) : rgba(C.ink, 0.06)) : rgba(C.cherenkovDeep, 0.1);
    hud.strokeStyle = b.red ? C.red : b.who === 'ai' ? th.ink : C.cherenkovDeep;
    hud.lineWidth = b.red ? 1.6 : 1;
    roundRect(hud, 0, 0, bw, bh, 16);
    hud.fill();
    hud.stroke();
    hud.fillStyle = b.red ? C.red : th.ink;
    let rem = txt;
    ls.forEach((l, i) => {
      const part = rem.slice(0, l.length);
      rem = rem.slice(l.length + 1);
      drawRun(hud, { ...bf, weight: b.red ? 560 : 450 }, part, 18, 34 + i * bf.size * 1.3);
    });
    hud.restore();
    by += bh + 18;
  }
  if (glitch > 0) {
    s.P.glitch = 0.28 * glitch;
    s.P.aberration = 2 * glitch;
  }
  annotate(hud, th, wx + winW - 8, wy + winH - 40, wx + winW + (s.portrait ? -40 : 60), wy + winH + 40, 'a real transcript · 2023', seg(lb, 2.4, 3) * (1 - seg(lb, 6.5, 7)), { size: 13 });
  // "nobody wrote that line": the search comes back empty
  const gp = seg(lb, 4, 4.4);
  if (gp > 0) {
    const tx = s.portrait ? s.W * 0.08 : s.W * 0.075;
    const ty = s.portrait ? s.H * 0.74 : s.H * 0.2;
    const tm: FontSpec = { family: 'Martian Mono', size: 21, weight: 400 };
    const cmd = '$ grep -r "blackmail" ./source-code';
    const shownC = Math.floor((t - c.T(52)) * 28);
    hud.save();
    hud.globalAlpha = 1 - seg(lb, 7, 7.6);
    typewriter(hud, tm, cmd, tx, ty, shownC, { color: th.ink, jitter: 0.3, cursor: shownC < cmd.length, cursorBlink: c.phase < 0.5 ? 1 : 0 });
    if (shownC > cmd.length + 6) {
      hud.fillStyle = th.dim;
      drawRun(hud, tm, '0 results', tx, ty + 34);
    }
    const lp = seg(lb, 5, 5.3);
    if (lp > 0) {
      hud.globalAlpha = lp * (1 - seg(lb, 7, 7.6));
      hud.fillStyle = th.dim;
      drawRun(hud, { ...tm, size: 16 }, 'model.weights   4,000,000,000,000 numbers', tx, ty + 92);
      drawRun(hud, { ...tm, size: 16 }, 'behavior written by humans:', tx, ty + 124);
      hud.fillStyle = C.red;
      drawRun(hud, { ...tm, size: 40, weight: 500 }, '0 lines', tx, ty + 178);
    }
    hud.restore();
  }
  // fade to near-black for "And then..."
  const drop = seg(lb, 7, 7.7);
  if (drop > 0) {
    s.P.vignette = 0.35 + drop * 0.9;
    s.P.exposure = 1 - drop * 0.55;
  }
  captionLyrics(ink, th, lines.filter((l) => l.voice !== 'whisper'), t, {
    x: s.portrait ? s.W * 0.08 : s.W * 0.075,
    y: s.portrait ? s.H * 0.92 : s.H * 0.86,
    maxW: s.portrait ? s.W * 0.84 : s.W * 0.36,
    size: s.portrait ? 48 : 54,
    history: 1,
  });
  void glow;
  void decay;
  void lerp;
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
