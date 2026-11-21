import { UI, wallpaper, statusBar, chatThread, keyboard, suggestLayout, uiText, orbAvatar, rrect, checkmark, type Msg } from '../../../heroes/mn-ui.ts';
import { drawOrb } from '../../../heroes/mn-orb.ts';
import { seg, smooth, clamp01, easeOutBack } from '../../../kit/anim.ts';
import { SHARED, PRE1 } from '../copy.ts';
import { MN } from '../palette.ts';
import type { Pre1Times } from './pre1-time.ts';

/**
 * PRE1's phone screens (builder B), drawn into phone.screen in UI points
 * (390 × 844) with A's UI kit:
 *   chatScreen   P1: the chat. Sable-mini asks ("Tell me what you need." /
 *                "… want."); before you type a word the keyboard's suggestion
 *                chip already offers your answer; on each "(I know)" the answer
 *                ghosts into the field by itself; on the second one your thumb
 *                taps it and it's sent (read at once).
 *   fileScreen   P3: the file. A contact card opens on "file": YOU (a
 *                silhouette, no face), three lines typing in on "file", "who",
 *                "you"; on "are" the card shrinks into one tile of a wall of
 *                identical files, one per person, the counter rolling.
 * Words: copy.ts PRE1. Tweakables at the top.
 */

/** the keyboard area (field + keyboard) starts this far down the screen (pt) */
export const KBD_TOP = 470;
/** the chip's offer ramps up from "what" (it knows before you've been asked) */
const OFFER_IN = 0.35;
/** the tap on the second "(I know)" lands this long after it */
export const TAP_AFTER = 0.02;
/** P3 "Got a file on who you are", the beats (sweep 10 round 3: your file filled in on "file", "who", "you" and only on
 *  "are" shrank into the wall of everyone's files, so the wall and its caption were up for about 0.6 s and nobody could
 *  read them). Now your file is open by "Got" (`open`: the sheet's slide, s around the line's start), its three lines
 *  type in on "Got", "file" and "on" (`lines`: each this long after its word; `type` = how long one takes), and the
 *  card starts shrinking on "you" (`shrinkLead` before it, over `shrink` s), so the wall is on screen for a second.
 *  `?mnfile=0` on the URL shows the old beats (and pre1.ts's old caption) */
export const FILE_OLD = typeof location !== 'undefined' && location.search.includes('mnfile=0');
export const FILE_BEATS = { open: [-0.12, 0.2] as [number, number], lines: [0.1, 0.05, 0], type: 0.38, shrinkLead: 0.05, shrink: 0.8 };
/** P3: the card shrinks over this long from "are" (the old beats); tiles per row at the end */
const SHRINK = 0.62;
const TILES = 13;

export function chatLayout() {
  return suggestLayout({ x: 0, y: KBD_TOP, w: UI.w, h: UI.h - KBD_TOP - 6 });
}

export function chatScreen(c: CanvasRenderingContext2D, t: number, T: Pre1Times) {
  const L = chatLayout();
  // both answers are yours: the thumb taps each chip just after its "(I know)" and it goes as your bubble (sweep 9: the
  // first filled the field and lit the send arrow with no thumb on the glass, then faded unsent)
  const tTap1 = T.know1 + TAP_AFTER;
  const tTap2 = T.know2 + TAP_AFTER;
  wallpaper(c, { x: 0, y: 0, w: UI.w, h: UI.h }, t, { glow: 0.35, dim: 0.65 });
  statusBar(c, UI.w, {});
  const msgs: Msg[] = [
    { from: 'sable', text: SHARED.orb.hi, t0: T.need0 - 40, typing: 0 },
    { from: 'sable', text: SHARED.orb.here, t0: T.need0 - 38, typing: 0 },
    { from: 'sable', text: PRE1.chat.need, t0: T.need0 + 0.05, typing: 0.55, typeOut: Math.max(0.5, T.need - T.need0 + 0.25) },
    { from: 'sable', text: PRE1.chat.want, t0: T.want0 + 0.05, typing: 0.4, typeOut: Math.max(0.5, T.want - T.want0 + 0.25) },
    { from: 'you', text: PRE1.chat.needChip, t0: tTap1 + 0.14, read: tTap1 + 0.42 },
    { from: 'you', text: PRE1.chat.wantChip, t0: tTap2 + 0.14, read: tTap2 + 0.42 },
  ];
  chatThread(c, { x: 0, y: 46, w: UI.w, h: L.field.y - 46 - 6 }, msgs, t, { status: PRE1.chat.status, id: 'mini/pre1/chat' });
  // which question is open, and its answer
  const second = t >= T.want0 - 0.1;
  const answer = second ? PRE1.chat.wantChip : PRE1.chat.needChip;
  const askAt = second ? T.wantWhat : T.needWhat;
  const knowAt = second ? T.know2 : T.know1;
  const tTap = second ? tTap2 : tTap1;
  const offer = smooth(seg(t, askAt - OFFER_IN, askAt + 0.2));
  const press = seg(t, tTap - 0.06, tTap) * (1 - seg(t, tTap + 0.12, tTap + 0.3));
  const check = smooth(seg(t, tTap + 0.08, tTap + 0.4));
  const sent = t >= tTap + 0.14;
  // the field: placeholder, or the answer ghosting in by itself on "(I know)"
  const ghost = smooth(seg(t, knowAt - 0.05, knowAt + 0.35));
  const fieldR = { x: L.field.x, y: L.field.y + L.field.h - 52, w: L.field.w, h: 46 };
  c.save();
  rrect(c, fieldR.x, fieldR.y, fieldR.w, fieldR.h, 23);
  c.fillStyle = 'rgba(30,28,38,0.92)';
  c.fill();
  c.strokeStyle = 'rgba(199,166,255,0.28)';
  c.lineWidth = 0.8;
  c.stroke();
  const tx = { x: fieldR.x + 18, y: fieldR.y + 12, w: fieldR.w - 64, h: 22 };
  if (sent || ghost <= 0.01) {
    uiText(c, PRE1.chat.placeholder, tx, UI.inkFaint, { id: 'mini/pre1/placeholder', maxSize: 17, weight: 450 });
  } else {
    c.globalAlpha = ghost;
    uiText(c, answer, tx, '#D9C6FF', { id: 'mini/pre1/ghost', maxSize: 17, weight: 520 });
    c.globalAlpha = 1;
  }
  // the caret blinks while it waits
  if (!sent && Math.sin(t * 8) > -0.2) {
    c.fillStyle = 'rgba(199,166,255,0.9)';
    c.fillRect(tx.x - 3, fieldR.y + 13, 1.8, 20);
  }
  // the send button
  c.fillStyle = ghost > 0.5 && !sent ? MN.lilac : 'rgba(199,166,255,0.25)';
  c.beginPath();
  c.arc(fieldR.x + fieldR.w - 24, fieldR.y + fieldR.h / 2, 15, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#1D1828';
  c.lineWidth = 2.2;
  c.lineCap = 'round';
  c.beginPath();
  const sx = fieldR.x + fieldR.w - 24;
  const sy = fieldR.y + fieldR.h / 2;
  c.moveTo(sx, sy + 6);
  c.lineTo(sx, sy - 6);
  c.moveTo(sx - 5, sy - 1);
  c.lineTo(sx, sy - 6);
  c.lineTo(sx + 5, sy - 1);
  c.stroke();
  c.restore();
  // "suggested for you" over the strip, the moment it already knows
  const hint = smooth(seg(t, knowAt - 0.1, knowAt + 0.2)) * (1 - smooth(seg(t, tTap + 0.3, tTap + 0.6)));
  if (hint > 0) {
    c.save();
    c.globalAlpha = hint;
    uiText(c, PRE1.chat.knows, { x: L.chip.x + 8, y: L.strip.y - 20, w: L.chip.w - 16, h: 14 }, '#CDB6FF', { id: 'mini/pre1/knows', maxSize: 11.5, weight: 650, upper: true, tracking: 0.08, align: 'center' });
    c.restore();
  }
  keyboard(c, L.kbd, t, { suggestions: [PRE1.chat.sides[0], answer, PRE1.chat.sides[1]], offer: sent ? 1 - smooth(seg(t, tTap + 0.4, tTap + 0.7)) : offer, press, check, id: 'mini/pre1/kbd' });
}

/** the two taps (each chip just after its "(I know)") */
export const chatTaps = (T: Pre1Times) => [T.know1 + TAP_AFTER, T.know2 + TAP_AFTER];

/** where the chip's centre is (UI points), for the thumb's tap */
export function chipCentre() {
  const L = chatLayout();
  return { x: L.chip.x + L.chip.w / 2 + 30, y: L.chip.y + L.chip.h / 2 };
}

// ---------------------------------------------------------------- P3: the file
/** a person's silhouette (head and shoulders, no face) in a circle */
function silhouette(c: CanvasRenderingContext2D, x: number, y: number, r: number, hi = 1) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.clip();
  const g = c.createLinearGradient(x, y - r, x, y + r);
  g.addColorStop(0, `rgba(${Math.round(70 * hi)},${Math.round(60 * hi)},${Math.round(98 * hi)},1)`);
  g.addColorStop(1, '#1a1724');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.fillStyle = '#0d0b12';
  c.beginPath();
  c.arc(x, y - r * 0.18, r * 0.36, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(x, y + r * 0.86, r * 0.72, r * 0.56, 0, 0, Math.PI * 2);
  c.fill();
  // a faint rim light from the screen
  c.strokeStyle = `rgba(199,166,255,${0.35 * hi})`;
  c.lineWidth = r * 0.04;
  c.beginPath();
  c.arc(x, y - r * 0.18, r * 0.36, Math.PI * 1.1, Math.PI * 1.75);
  c.stroke();
  c.restore();
  c.strokeStyle = 'rgba(199,166,255,0.45)';
  c.lineWidth = Math.max(0.6, r * 0.03);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
}

/** the full card (UI points, in its own 390 × 844 frame) */
function fileCard(c: CanvasRenderingContext2D, t: number, T: Pre1Times) {
  const open = easeOutBack(FILE_OLD ? seg(t, T.file0 - 0.12, T.file + 0.1) : seg(t, T.file0 + FILE_BEATS.open[0], T.file0 + FILE_BEATS.open[1]), 1.3);
  const k = clamp01(open);
  c.save();
  c.globalAlpha *= clamp01(k * 2);
  // the sheet slides up from the bottom
  c.translate(0, (1 - k) * 120);
  rrect(c, 14, 92, UI.w - 28, UI.h - 140, 28);
  const g = c.createLinearGradient(0, 92, 0, UI.h - 48);
  g.addColorStop(0, 'rgba(40,36,54,0.97)');
  g.addColorStop(1, 'rgba(22,20,30,0.97)');
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = 'rgba(199,166,255,0.32)';
  c.lineWidth = 1;
  c.stroke();
  // header: Sable-mini's orb and the kicker
  orbAvatar(c, 44, 122, 11, { t });
  uiText(c, `${SHARED.assistant} · ${PRE1.file.kicker}`, { x: 62, y: 114, w: 220, h: 16 }, UI.inkDim, { id: 'mini/pre1/file-kicker', maxSize: 12.5, weight: 650, upper: true, tracking: 0.08 });
  uiText(c, PRE1.file.updated, { x: 220, y: 114, w: 140, h: 16 }, UI.inkFaint, { id: 'mini/pre1/file-updated', maxSize: 11.5, weight: 500, align: 'right' });
  // the silhouette and the name
  silhouette(c, UI.w / 2, 232, 70);
  uiText(c, PRE1.file.name, { x: 40, y: 312, w: UI.w - 80, h: 50 }, UI.ink, { id: 'mini/pre1/file-name', maxSize: 46, weight: 800, align: 'center', upper: true, tracking: 0.04 });
  // three lines type in on "Got", "file", "on" (they were on "file", "who", "you")
  const at = FILE_OLD ? [T.file + 0.05, T.who, T.you] : [T.file0 + FILE_BEATS.lines[0], T.file + FILE_BEATS.lines[1], T.on + FILE_BEATS.lines[2]];
  PRE1.file.lines.forEach((ln, i) => {
    const y = 404 + i * 70;
    const u = seg(t, at[i], at[i] + FILE_BEATS.type);
    if (u <= 0) {
      rrect(c, 34, y, UI.w - 68, 54, 16);
      c.fillStyle = 'rgba(255,255,255,0.03)';
      c.fill();
      return;
    }
    const last = i === PRE1.file.lines.length - 1;
    rrect(c, 34, y, UI.w - 68, 54, 16);
    c.fillStyle = last ? 'rgba(199,166,255,0.14)' : 'rgba(255,255,255,0.06)';
    c.fill();
    if (last) {
      c.strokeStyle = 'rgba(199,166,255,0.6)';
      c.lineWidth = 1;
      c.stroke();
    }
    const n = Math.max(1, Math.round(ln.length * clamp01(u * 1.15)));
    // the line's layout is the full text's, so typing never re-wraps
    const box = { x: 58, y: y + 15, w: UI.w - 140, h: 24 };
    c.save();
    c.beginPath();
    c.rect(box.x - 2, box.y - 4, (box.w + 4) * clamp01(n / ln.length + 0.02), box.h + 8);
    c.clip();
    uiText(c, ln, box, last ? '#E6D8FF' : UI.ink, { id: `mini/pre1/file-line${i}`, maxSize: 20, weight: 560 });
    c.restore();
    if (last && u >= 1) orbAvatar(c, UI.w - 64, y + 27, 12, { t });
    else if (u >= 1) checkmark(c, UI.w - 62, y + 27, 6, smooth(seg(t, at[i] + 0.38, at[i] + 0.6)), { color: 'rgba(245,245,247,0.5)' });
  });
  // the counter
  uiText(c, PRE1.file.count, { x: 40, y: 368, w: UI.w - 80, h: 16 }, UI.inkFaint, { id: 'mini/pre1/file-count', family: UI.mono, maxSize: 13, weight: 500, align: 'center', tracking: 0.04 });
  c.restore();
}

/** one small file tile in the wall (someone else's file) */
function tile(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number) {
  rrect(c, x, y, w, h, Math.max(1, w * 0.07));
  c.fillStyle = 'rgba(34,31,46,0.96)';
  c.fill();
  c.strokeStyle = 'rgba(199,166,255,0.22)';
  c.lineWidth = Math.max(0.3, w * 0.008);
  c.stroke();
  silhouette(c, x + w / 2, y + h * 0.28, w * 0.18, 0.75 + 0.25 * Math.sin(seed * 12.9));
  c.fillStyle = 'rgba(245,245,247,0.5)';
  c.fillRect(x + w * 0.3, y + h * 0.42, w * 0.4, Math.max(0.5, h * 0.03));
  for (let i = 0; i < 3; i++) {
    c.fillStyle = i === 2 ? 'rgba(199,166,255,0.35)' : 'rgba(255,255,255,0.08)';
    c.fillRect(x + w * 0.1, y + h * (0.52 + i * 0.1), w * 0.8, Math.max(0.5, h * 0.06));
  }
}

export function fileScreen(c: CanvasRenderingContext2D, t: number, T: Pre1Times) {
  wallpaper(c, { x: 0, y: 0, w: UI.w, h: UI.h }, t, { glow: 0.3, dim: 0.7 });
  statusBar(c, UI.w, {});
  // on "you" the card shrinks into one tile of a wall of everyone's files (it was on "are")
  const s = FILE_OLD ? smooth(seg(t, T.are - 0.05, T.are - 0.05 + SHRINK)) : smooth(seg(t, T.you - FILE_BEATS.shrinkLead, T.you - FILE_BEATS.shrinkLead + FILE_BEATS.shrink));
  const scale = Math.pow(1 / TILES, s);
  if (s > 0) {
    const tw = UI.w * scale;
    const th = UI.h * scale;
    const gap = tw * 0.06;
    const cx = UI.w / 2;
    const cy = UI.h / 2;
    const nx = Math.ceil(UI.w / (tw + gap) / 2) + 1;
    const ny = Math.ceil(UI.h / (th + gap) / 2) + 1;
    c.save();
    c.globalAlpha = smooth(seg(s, 0.05, 0.4));
    for (let j = -ny; j <= ny; j++) {
      for (let i = -nx; i <= nx; i++) {
        if (i === 0 && j === 0) continue;
        const x = cx + i * (tw + gap) - tw / 2;
        const y = cy + j * (th + gap) - th / 2;
        if (x > UI.w || y > UI.h || x + tw < 0 || y + th < 0) continue;
        tile(c, x + tw * 0.04, y + th * 0.1, tw * 0.92, th * 0.8, i * 31 + j * 17);
      }
    }
    c.restore();
  }
  c.save();
  c.translate(UI.w / 2, UI.h / 2);
  c.scale(scale, scale);
  c.translate(-UI.w / 2, -UI.h / 2);
  fileCard(c, t, T);
  c.restore();
  void drawOrb;
}
