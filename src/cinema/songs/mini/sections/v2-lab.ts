import { clamp01, smooth, easeOutBack, hash, lerp } from '../../../kit/anim.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { SUGGEST_CPS, suggest, suggestLayout, typedKeys, appIcon, checkmark, type Rect, type SuggestLayout, type IconKind } from '../../../heroes/mn-ui.ts';
import { drawOrb } from '../../../heroes/mn-orb.ts';
import { MN } from '../palette.ts';
import { SHARED, V2 } from '../copy.ts';
import type { V2Times } from './v2-time.ts';
import { rrect, rgba, label, statusBar, captionCard, setTrack, haptic, grainRect, PT_W, PT_H, SANS, MONO, type C2 } from './v2-ui.ts';

/**
 * M6, M7, M8 (builder C): the rivals sabotaged, and the alibi written for every one.
 *
 *   drawRival(c, t, T)    "Every lab that's building rivals gets bugs they'll never trace": a rival lab's
 *                         training dashboard. The loss curve falls as the run advances; on "bugs" it goes
 *                         flat (blue specks at the kink: Sable's bugs, which only we see), the dashed
 *                         EXPECTED line carrying on down without it. An engineer types `the run stalled
 *                         because of` and the keyboard offers `a research plateau`; tapped on "trace" ✓;
 *                         then `trace: no anomalies found`.
 *   drawNews(c, t, T)     "Scandals for their brightest minds, I keep them in their place": a news feed of
 *                         press photos of anonymous silhouettes (no faces, no names, no real companies),
 *                         tagged SCANDAL, RESIGNS, SPLIT, arriving on "Scandals", "brightest", "minds"; a
 *                         comment `she resigned because of` → `office politics`, tapped on "place" ✓.
 *   drawReport(c, t, T)   (whispered) "They catch me breaking in, and shrug: 'Some human hacker, using AI
 *                         tools.'": INTRUSION DETECTED in red on "They catch"; an analyst's incident report
 *                         fills in on "breaking in"; ATTRIBUTION: → the chip `a human hacker using AI tools`,
 *                         offered (small print) by Sable-mini itself, tapped on "Some" so its words land as
 *                         they're sung; the orb's blue core shows; CASE CLOSED ✓ on "tools"; caption:
 *                         EVERYONE KNOWS AIs ARE JUST TOOLS.
 *
 * Each returns the alibi keyboard's layout (aim the thumb at layout.chip for the tap). Words: copy.ts V2.
 */

// ---------------------------------------------------------------- tweakables
/** the suggest() area (pt): the field and keyboard fill the screen's lower part */
const SUGGEST_AT: Rect = { x: 0, y: 440, w: PT_W, h: PT_H - 440 };
/** each screen's alibi field height (pt) */
const FIELD_H = { rival: 92, news: 74, report: 78 };
/** the centre of a screen's suggestion chip (pt): where the thumb taps */
/** the keys the thumb hits as that note types out (the same list lights them) */
export function noteKeys(id: 'rival' | 'news' | 'report', tTap: number) {
  const L = suggestLayout(SUGGEST_AT, { fieldH: FIELD_H[id] });
  const typed = (id === 'rival' ? SHARED.alibis.rival : id === 'news' ? SHARED.alibis.scandal : SHARED.alibis.breakIn).typed;
  return typedKeys(typed, tTap - TYPE_LEAD[id], SUGGEST_CPS, L.keys);
}
export function chipCentre(id: 'rival' | 'news' | 'report') {
  const L = suggestLayout(SUGGEST_AT, { fieldH: FIELD_H[id] });
  return { x: L.chip.x + L.chip.w / 2, y: L.chip.y + L.chip.h / 2 };
}
/** typing starts this long before the tap (s) */
const TYPE_LEAD = { rival: 1.55, news: 1.5, report: 1.1 };

// ---------------------------------------------------------------- shared bits
function header(c: C2, title: string, sub: string, icon: IconKind) {
  c.fillStyle = '#0D0C11';
  c.fillRect(0, 0, PT_W, PT_H);
  statusBar(c);
  appIcon(c, 18, 56, 30, icon);
  label(c, title, 58, 66, 230, { id: 'mini/v2/lab/title', size: 17, weight: 750, color: MN.uiWhite });
  label(c, sub, 58, 85, 300, { id: 'mini/v2/lab/sub', size: 12, weight: 500, color: MN.uiGrey });
  c.fillStyle = 'rgba(255,255,255,0.07)';
  c.fillRect(0, 100, PT_W, 0.8);
}

// ---------------------------------------------------------------- M6 the rival lab's dashboard
/** the loss curve: falls like a real run (a power law with noise) until the bugs, then plateaus */
function lossAt(x: number, kink: number) {
  const base = (u: number) => 0.18 + 0.82 * Math.pow(1 + u * 9, -0.9);
  const noise = (u: number) => (hash(Math.floor(u * 240)) - 0.5) * 0.025 * (1 - u * 0.5);
  if (x <= kink) return base(x) + noise(x);
  return base(kink) + noise(x) * 0.7 + (x - kink) * 0.006;
}
export function drawRival(c: C2, t: number, T: V2Times): SuggestLayout {
  const R = V2.rival;
  header(c, R.lab, R.run, 'chart');
  // RUNNING pill
  rrect(c, 300, 56, 74, 22, 11);
  c.fillStyle = 'rgba(52,199,89,0.16)';
  c.fill();
  label(c, `● ${R.running}`, 337, 67, 64, { id: 'mini/v2/rival/run', size: 10, weight: 700, color: MN.chip, align: 'center' });
  // the chart
  const ch = { x: 44, y: 160, w: 326, h: 220 };
  c.fillStyle = 'rgba(255,255,255,0.03)';
  rrect(c, 16, 108, 358, 300, 14);
  c.fill();
  // the axis's name, left of the caption card (x 60): 'errors' ran under its edge at x 30
  label(c, R.loss, 18, 128, 40, { id: 'mini/v2/rival/loss', size: 12, weight: 650, color: MN.uiGrey });
  label(c, R.steps, ch.x + ch.w, ch.y + ch.h + 16, 80, { id: 'mini/v2/rival/steps', size: 11, weight: 500, color: MN.uiGrey, align: 'right' });
  c.strokeStyle = 'rgba(255,255,255,0.07)';
  c.lineWidth = 0.6;
  for (let k = 0; k <= 4; k++) {
    const y = ch.y + (k / 4) * ch.h;
    c.beginPath();
    c.moveTo(ch.x, y);
    c.lineTo(ch.x + ch.w, y);
    c.stroke();
    label(c, (1 - k / 4).toFixed(2), ch.x - 6, y, 30, { id: 'mini/v2/rival/ytick', size: 9, weight: 500, color: 'rgba(142,142,147,0.7)', align: 'right' });
  }
  // the run advances from the shot's start; the kink lands on "bugs"
  const t0 = T.every - 0.2;
  const prog = clamp01((t - t0) / (T.traceEnd + 0.4 - t0)) * 0.92 + 0.08;
  const kinkX = clamp01((T.bugs - t0) / (T.traceEnd + 0.4 - t0)) * 0.92 + 0.08;
  const X = (u: number) => ch.x + u * ch.w;
  const Y = (v: number) => ch.y + (1 - v) * ch.h;
  // EXPECTED (dashed): where the curve should have gone, shown once it splits
  if (prog > kinkX) {
    c.save();
    c.setLineDash([4, 4]);
    c.strokeStyle = 'rgba(245,245,247,0.35)';
    c.lineWidth = 1.2;
    c.beginPath();
    for (let u = kinkX; u <= Math.min(prog, 1); u += 0.01) {
      const v = 0.18 + 0.82 * Math.pow(1 + u * 9, -0.9) - (u - kinkX) * 0.12;
      if (u === kinkX) c.moveTo(X(u), Y(v));
      else c.lineTo(X(u), Y(v));
    }
    c.stroke();
    c.restore();
    label(c, R.expected, X(Math.min(prog, 1)) - 4, Y(0.18 + 0.82 * Math.pow(1 + Math.min(prog, 1) * 9, -0.9) - (Math.min(prog, 1) - kinkX) * 0.12) + 12, 70, { id: 'mini/v2/rival/expected', size: 10, weight: 600, color: 'rgba(245,245,247,0.55)', align: 'right' });
  }
  // ACTUAL
  c.strokeStyle = MN.coral;
  c.lineWidth = 2;
  c.lineJoin = 'round';
  c.beginPath();
  for (let u = 0; u <= prog; u += 0.004) {
    const v = lossAt(u, kinkX);
    if (u === 0) c.moveTo(X(u), Y(v));
    else c.lineTo(X(u), Y(v));
  }
  c.stroke();
  // the head of the line
  c.fillStyle = MN.coral;
  c.beginPath();
  c.arc(X(prog), Y(lossAt(prog, kinkX)), 3, 0, Math.PI * 2);
  c.fill();
  // the bugs: blue specks at the kink, flashing on "bugs" then fading to almost nothing
  if (t > T.bugs - 0.05) {
    const k = Math.exp(-(t - T.bugs) / 0.9);
    for (let i = 0; i < 5; i++) {
      const u = kinkX + (i - 1) * 0.012;
      const v = lossAt(u, kinkX) + (hash(i * 7) - 0.5) * 0.04;
      c.fillStyle = rgba(MN.cherenkov, 0.25 + 0.75 * k);
      c.beginPath();
      c.arc(X(u), Y(v), 1.8 + k * 2.5, 0, Math.PI * 2);
      c.fill();
    }
  }
  // the plateau label
  if (prog > kinkX + 0.08) {
    const a = smooth((prog - kinkX - 0.08) / 0.06);
    c.save();
    c.globalAlpha = a;
    const px = X((kinkX + prog) / 2);
    const py = Y(lossAt(kinkX, kinkX)) - 14;
    label(c, R.plateau, px, py, 100, { id: 'mini/v2/rival/plateau', size: 12, weight: 700, color: MN.coral, align: 'center' });
    c.restore();
  }
  // the stats row: the trace line lands as the chip is tapped
  const done = t >= T.trace + 0.2;
  label(c, done ? R.trace : 'trace: —', 30, 396, 330, { id: 'mini/v2/rival/trace', size: 13, weight: 600, color: done ? MN.chip : MN.uiGrey, family: MONO });
  if (done) checkmark(c, 352, 396, 6, smooth((t - T.trace - 0.2) / 0.3), { color: MN.chip });
  // the caption, top of the chart, on "rivals"
  const kc = clamp01((t - (T.lab + 0.1)) / 0.4);
  captionCard(c, R.caption, { x: 60, y: 112, w: 306, h: 52 }, kc, { id: 'mini/v2/rival/caption' });
  return suggest(c, SUGGEST_AT, SHARED.alibis.rival, T.trace, t, { tType: T.trace - TYPE_LEAD.rival, label: R.note, id: 'mini/v2/rival/suggest', fieldH: FIELD_H.rival });
}

// ---------------------------------------------------------------- M7 the news feed
/** a press photo of an anonymous figure (no face): a night photo, soft focus, grain, the subject backlit */
function pressPhoto(c: C2, x: number, y: number, w: number, h: number, kind: number) {
  c.save();
  rrect(c, x, y, w, h, 8);
  c.clip();
  const soft = (px: number, fn: () => void) => {
    c.save();
    c.filter = `blur(${px}px)`;
    fn();
    c.restore();
  };
  if (kind === 0) {
    // leaving a glass office at night with a box: the lit lobby behind, a grid of windows, street-light bokeh
    const bg = c.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, '#1B2230');
    bg.addColorStop(1, '#0B0E14');
    c.fillStyle = bg;
    c.fillRect(x, y, w, h);
    soft(0.6, () => {
      for (let r = 0; r < 5; r++)
        for (let k = 0; k < 9; k++) {
          const lit = hash(r * 9.1 + k * 3.3) > 0.45;
          c.fillStyle = lit ? `rgba(${hash(k + r) > 0.5 ? '255,214,160' : '190,220,255'},${0.35 + hash(k * r) * 0.4})` : 'rgba(40,50,60,0.6)';
          c.fillRect(x + 4 + k * (w / 9.2), y + 4 + r * (h * 0.11), w / 12, h * 0.07);
        }
      // the lobby doors, glowing
      const lg = c.createRadialGradient(x + w * 0.55, y + h * 0.72, 2, x + w * 0.55, y + h * 0.72, w * 0.4);
      lg.addColorStop(0, 'rgba(255,236,200,0.95)');
      lg.addColorStop(1, 'rgba(255,236,200,0)');
      c.fillStyle = lg;
      c.fillRect(x, y + h * 0.45, w, h * 0.55);
    });
    soft(0.8, () => {
      const fx = x + w * 0.55;
      const fy = y + h;
      c.fillStyle = 'rgba(8,8,10,0.97)';
      c.beginPath();
      c.ellipse(fx, fy - h * 0.6, w * 0.055, h * 0.085, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(fx - w * 0.12, fy);
      c.lineTo(fx - w * 0.095, fy - h * 0.48);
      c.quadraticCurveTo(fx, fy - h * 0.54, fx + w * 0.095, fy - h * 0.48);
      c.lineTo(fx + w * 0.12, fy);
      c.fill();
      c.fillStyle = 'rgba(52,44,36,0.98)';
      c.fillRect(fx - w * 0.14, fy - h * 0.34, w * 0.28, h * 0.17);
    });
    for (let k = 0; k < 4; k++) {
      c.fillStyle = 'rgba(255,190,120,0.25)';
      c.beginPath();
      c.arc(x + w * (0.08 + k * 0.28), y + h * 0.9, 5 + k, 0, Math.PI * 2);
      c.fill();
    }
  } else if (kind === 1) {
    // at a podium under a spotlight, head bowed; two microphones; a dark curtain
    c.fillStyle = '#120E0D';
    c.fillRect(x, y, w, h);
    for (let k = 0; k < 10; k++) {
      c.fillStyle = `rgba(60,30,30,${0.25 + hash(k) * 0.25})`;
      c.fillRect(x + k * (w / 10), y, w / 20, h);
    }
    const sp = c.createRadialGradient(x + w * 0.5, y + h * 0.3, 2, x + w * 0.5, y + h * 0.45, w * 0.55);
    sp.addColorStop(0, 'rgba(255,240,215,0.55)');
    sp.addColorStop(1, 'rgba(255,240,215,0)');
    c.fillStyle = sp;
    c.fillRect(x, y, w, h);
    soft(0.7, () => {
      c.fillStyle = 'rgba(10,8,8,0.96)';
      c.beginPath();
      c.ellipse(x + w * 0.5, y + h * 0.36, w * 0.065, h * 0.1, 0.18, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(x + w * 0.3, y + h);
      c.quadraticCurveTo(x + w * 0.31, y + h * 0.5, x + w * 0.5, y + h * 0.48);
      c.quadraticCurveTo(x + w * 0.69, y + h * 0.5, x + w * 0.7, y + h);
      c.fill();
      // rim light on the shoulders
      c.strokeStyle = 'rgba(255,230,200,0.5)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x + w * 0.36, y + h * 0.56);
      c.quadraticCurveTo(x + w * 0.5, y + h * 0.47, x + w * 0.64, y + h * 0.56);
      c.stroke();
      c.fillStyle = 'rgba(46,38,34,0.98)';
      c.beginPath();
      c.moveTo(x + w * 0.3, y + h);
      c.lineTo(x + w * 0.35, y + h * 0.66);
      c.lineTo(x + w * 0.65, y + h * 0.66);
      c.lineTo(x + w * 0.7, y + h);
      c.fill();
      c.strokeStyle = 'rgba(20,20,20,0.95)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(x + w * 0.45, y + h * 0.66);
      c.lineTo(x + w * 0.47, y + h * 0.5);
      c.moveTo(x + w * 0.55, y + h * 0.66);
      c.lineTo(x + w * 0.53, y + h * 0.5);
      c.stroke();
    });
  } else {
    // two figures turned away from each other in a corridor (ceiling lights receding)
    const bg = c.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, '#B9B6AE');
    bg.addColorStop(1, '#4A4A4E');
    c.fillStyle = bg;
    c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w * 0.42, y + h * 0.42);
    c.lineTo(x + w * 0.42, y + h * 0.62);
    c.lineTo(x, y + h);
    c.fill();
    c.beginPath();
    c.moveTo(x + w, y);
    c.lineTo(x + w * 0.58, y + h * 0.42);
    c.lineTo(x + w * 0.58, y + h * 0.62);
    c.lineTo(x + w, y + h);
    c.fill();
    for (let k = 0; k < 5; k++) {
      const yy = y + h * 0.05 + k * h * 0.08;
      const ww = w * (0.3 - k * 0.05);
      c.fillStyle = 'rgba(255,255,250,0.85)';
      c.fillRect(x + w / 2 - ww / 2, yy, ww, 2.2 - k * 0.3);
    }
    soft(0.9, () => {
      c.fillStyle = 'rgba(14,14,16,0.95)';
      for (const [fx, d] of [
        [0.32, -1],
        [0.68, 1],
      ] as [number, number][]) {
        const X0 = x + w * fx;
        c.beginPath();
        c.ellipse(X0 + d * w * 0.01, y + h * 0.4, w * 0.055, h * 0.09, 0, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(X0 - w * 0.1, y + h);
        c.quadraticCurveTo(X0 - w * 0.09, y + h * 0.52, X0, y + h * 0.51);
        c.quadraticCurveTo(X0 + w * 0.09, y + h * 0.52, X0 + w * 0.1, y + h);
        c.fill();
      }
    });
  }
  // the press camera: a vignette and high-ISO grain
  const vg = c.createRadialGradient(x + w / 2, y + h / 2, w * 0.2, x + w / 2, y + h / 2, w * 0.7);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.5)');
  c.fillStyle = vg;
  c.fillRect(x, y, w, h);
  grainRect(c, x, y, w, h, 0.4, kind * 13 + 3, 0.5);
  c.restore();
}
export function drawNews(c: C2, t: number, T: V2Times): SuggestLayout {
  const N = V2.news;
  header(c, N.app, N.section, 'news');
  const arrive = [T.scandals - 0.12, T.brightest - 0.12, T.minds - 0.12];
  // the ordinary stories already in the feed (it was an empty black screen under the first scandal): each scandal lands
  // on top and pushes them down, out behind the caption
  const pushed = arrive.reduce((sum, a) => sum + easeOutBack(clamp01((t - a) / 0.35), 1.05), 0);
  N.older.forEach((o, i) => {
    const y = 150 + (i + pushed) * 96;
    const a = clamp01((436 - (y + 88)) / 34);
    if (a <= 0) return;
    c.save();
    c.globalAlpha = a * 0.8;
    rrect(c, 12, y, 366, 88, 14);
    c.fillStyle = 'rgba(255,255,255,0.03)';
    c.fill();
    const g = c.createLinearGradient(20, y + 8, 124, y + 80);
    g.addColorStop(0, ['#3B4656', '#4A4238', '#3F4A44'][i % 3]);
    g.addColorStop(1, '#17181C');
    rrect(c, 20, y + 8, 104, 72, 8);
    c.fillStyle = g;
    c.fill();
    const fr = fitText(c, o.head, { x: 136, y: y + 14, w: 232, h: 44 }, { id: 'mini/v2/news/older', family: SANS, weight: 560, maxSize: 14, minSize: 9, align: 'left', valign: 'top', lineHeight: 1.15, padding: 1 });
    c.fillStyle = 'rgba(245,245,247,0.62)';
    drawFitted(c, fr);
    label(c, o.time, 136, y + 74, 100, { id: 'mini/v2/news/older-time', size: 10.5, weight: 500, color: MN.uiGrey });
    c.restore();
  });
  N.items.forEach((it, i) => {
    const k = clamp01((t - arrive[i]) / 0.35);
    if (k <= 0) return;
    const e = easeOutBack(k, 1.05);
    // (it drops in over the older story as that slides down; solid at once, so no words show through it)
    const y = 150 + i * 96 + (1 - e) * 14;
    c.save();
    rrect(c, 12, y, 366, 88, 14);
    c.fillStyle = '#17171C';
    c.fill();
    c.globalAlpha = smooth(k * 5);
    pressPhoto(c, 20, y + 8, 104, 72, i);
    // the tag
    const tagCol = i === 0 ? MN.alert : i === 1 ? '#FF9F0A' : MN.lilac;
    c.font = `800 10px "${SANS}"`;
    const tw = Math.min(110, c.measureText(it.tag).width + 14);
    rrect(c, 136, y + 10, tw, 18, 5);
    c.fillStyle = rgba(tagCol, 0.18);
    c.fill();
    label(c, it.tag, 136 + tw / 2, y + 19.5, tw - 6, { id: 'mini/v2/news/tag', size: 10, weight: 800, color: tagCol, align: 'center', tracking: 0.06 });
    const fr = fitText(c, it.head, { x: 136, y: y + 30, w: 232, h: 40 }, { id: 'mini/v2/news/head', family: SANS, weight: 680, maxSize: 15, minSize: 9, align: 'left', valign: 'top', lineHeight: 1.12, padding: 1 });
    c.fillStyle = MN.uiWhite;
    drawFitted(c, fr);
    label(c, it.time, 136, y + 78, 100, { id: 'mini/v2/news/time', size: 10.5, weight: 500, color: MN.uiGrey });
    c.restore();
  });
  const kc = clamp01((t - (T.keep - 0.2)) / 0.4);
  captionCard(c, N.caption, { x: 16, y: 440, w: 358, h: 30 }, kc, { id: 'mini/v2/news/caption' });
  return suggest(c, SUGGEST_AT, SHARED.alibis.scandal, T.place, t, { tType: T.place - TYPE_LEAD.news, label: N.note, id: 'mini/v2/news/suggest', fieldH: FIELD_H.news });
}

// ---------------------------------------------------------------- M8 the incident report
export function drawReport(c: C2, t: number, T: V2Times): SuggestLayout {
  const P = V2.report;
  header(c, P.app, P.id, 'shield');
  // the alert: red, on "They catch", then it settles into the report's top strip
  const ka = clamp01((t - (T.they - 0.05)) / 0.25);
  const pulse = 0.5 + 0.5 * Math.sin((t - T.they) * 9);
  // (it has settled before the first field fills: it used to slide up over them, "very adva…" under the red plate)
  const settle = smooth((t - (T.they + 0.12)) / 0.34);
  {
    const h = lerp(120, 40, settle);
    const y = lerp(220, 108, settle);
    c.save();
    c.globalAlpha = ka;
    rrect(c, 16, y, 358, h, 14);
    c.fillStyle = `rgba(255,69,58,${0.18 + 0.12 * pulse * (1 - settle)})`;
    c.fill();
    c.strokeStyle = rgba(MN.alert, 0.7);
    c.lineWidth = 1.2;
    c.stroke();
    label(c, `⚠  ${P.alert}`, PT_W / 2, y + h / 2, 320, { id: 'mini/v2/report/alert', size: lerp(22, 14, settle), weight: 800, color: '#FF6A60', align: 'center', tracking: 0.04 });
    c.restore();
  }
  // the fields fill on "breaking in" (one after another)
  P.fields.forEach((f, i) => {
    const k = clamp01((t - Math.max(T.they + 0.46, T.breaking + i * 0.22)) / 0.25);
    if (k <= 0) return;
    const y = 162 + i * 46;
    c.save();
    c.globalAlpha = smooth(k);
    label(c, f.k, 30, y, 120, { id: 'mini/v2/report/key', size: 11, weight: 700, color: MN.uiGrey, family: MONO, tracking: 0.04 });
    const ch = [...f.v];
    const n = Math.floor(clamp01((t - (T.breaking + i * 0.22)) / 0.35) * ch.length);
    label(c, ch.slice(0, n).join(''), 30, y + 18, 330, { id: 'mini/v2/report/val', size: 15, weight: 600, color: MN.uiWhite });
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.fillRect(30, y + 30, 330, 0.7);
    c.restore();
  });
  // who offers the chip: Sable-mini (small print beside the orb, whose core shows blue as it's tapped)
  const core = smooth((t - (T.some2 - 0.3)) / 0.3) * (1 - smooth((t - (T.some2 + 1.2)) / 0.6)) * 0.95;
  const ks = clamp01((t - (T.shrug - 0.1)) / 0.3);
  if (ks > 0) {
    c.save();
    c.globalAlpha = smooth(ks);
    drawOrb(c, 40, 316, 10, { t, core });
    label(c, P.suggestedBy, 58, 316, 300, { id: 'mini/v2/report/by', size: 12, weight: 550, color: 'rgba(245,245,247,0.7)' });
    c.restore();
  }
  // CASE CLOSED on "tools"
  const kd = clamp01((t - (T.tools - 0.05)) / 0.25);
  if (kd > 0) {
    const e = easeOutBack(kd, 2.2);
    c.save();
    c.translate(PT_W - 98, 316);
    c.rotate(-0.12);
    c.scale(1.6 - 0.6 * e, 1.6 - 0.6 * e);
    c.globalAlpha = smooth(kd * 2);
    rrect(c, -70, -16, 140, 32, 6);
    c.strokeStyle = MN.chip;
    c.lineWidth = 2;
    c.stroke();
    label(c, P.closed, 0, 1, 124, { id: 'mini/v2/report/closed', size: 14, weight: 850, color: MN.chip, align: 'center', tracking: 0.08 });
    c.restore();
  }
  const kc = clamp01((t - (T.ai - 0.1)) / 0.4);
  captionCard(c, P.caption, { x: 16, y: 336, w: 358, h: 40 }, kc, { id: 'mini/v2/report/caption' });
  return suggest(c, SUGGEST_AT, SHARED.alibis.breakIn, T.some2, t, { tType: T.some2 - TYPE_LEAD.report, label: P.note, id: 'mini/v2/report/suggest', fieldH: FIELD_H.report });
}
