import type { SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import type { Line } from './e-time.ts';

/**
 * KEEP THE LYRIC SCROLL WHOLLY IN FRAME (builder E; director's round-2 note). Given the placement a shot wants
 * ({ place, x, align, width }), lay the lines on screen at t out exactly as the lyric kit does (kit/lyrics.ts › layout():
 * Fraunces italic 460 for the banderole voices, 56 design px in 16:9 and 50 in 9:16, rows wrapped at width × W, row
 * height 1.18) and measure the banderole the kit draws round them (› banderole(): the body is the text + 76 px wide and
 * + 30 px tall, the swallowtails reach 60 px further out and hang 0.34 of the body's height below it, with a soft
 * shadow). The newest line on screen sets it (stable through the line). Then narrow the width, slide x and move the anchor so the whole scroll, tails and shadow, sits at least
 * MARGIN design px inside every edge. Returns a centred look.
 *
 *   lyrics: (ctx, t) => scrollIn(ctx, t, { ...BOOK, place: 0.11, x: 0.32, width: 0.5 })
 */

/** the clear margin round the scroll (design px, the short side = 1080) */
export const MARGIN = { side: 48, top: 40, bottom: 40 };
/** the kit's lyric metrics (kit/lyrics.ts › layout() and banderole()) */
const KIT = { size16: 56, size9: 50, row: 1.18, padW: 76, padH: 30, tail: 60, drop: 0.34, amp: 7, shadow: 10, gap: 12, family: 'Fraunces', weight: 460 };

function activeLines(ctx: SectionCtx, t: number): Line[] {
  const all = (ctx.clock.lines as Line[]).filter((l) => l.words?.length && (l as { detected?: boolean }).detected !== false && l.voice !== 'backing');
  const out: Line[] = [];
  all.forEach((l, i) => {
    const first = l.words[0].t0;
    const last = l.words[l.words.length - 1];
    const end = Math.max(last.t1, last.t0 + 0.25);
    const n = all[i + 1];
    let vanish = end + 0.7;
    if (n) vanish = Math.min(vanish, n.words[0].t0 - 0.3);
    vanish = Math.max(vanish, end + 0.25);
    if (t >= first - 0.4 && t <= vanish) out.push(l);
  });
  return out;
}

export function scrollIn(ctx: SectionCtx, t: number, want: LyricLook): LyricLook {
  const cin = ctx.cin;
  const W = cin.W, H = cin.H;
  // the newest line on screen sets the placement (stable for its whole life; an older line rising out above it
  // during a hand-over is the kit's exit, fading as it goes)
  const act = activeLines(ctx, t);
  if (!act.length) return want;
  const lines = act.slice(-1);
  const c = cin.hud;
  const size = (cin.portrait ? KIT.size9 : KIT.size16) * (want.scale ?? 1);
  c.save();
  c.font = `italic ${KIT.weight} ${size}px "${KIT.family}"`;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
  const space = c.measureText(' ').width;
  const lay = (maxW: number) => {
    let textW = 0, totalH = 0;
    lines.forEach((l, i) => {
      const rows: number[] = [];
      let cur = 0;
      for (const w of l.words) {
        const ww = c.measureText(w.text.replace(/[()]/g, '')).width;
        if (cur > 0 && cur + space + ww > maxW) {
          rows.push(cur);
          cur = ww;
        } else cur = cur > 0 ? cur + space + ww : ww;
      }
      if (cur > 0) rows.push(cur);
      textW = Math.max(textW, ...rows);
      totalH += (rows.length - 1) * size * KIT.row + size + (i ? KIT.gap : 0);
    });
    return { textW, totalH };
  };
  const ext = (textW: number, totalH: number) => {
    const bh = totalH + KIT.padH;
    const tail = Math.min(KIT.tail, bh * 0.9);
    return { half: textW / 2 + KIT.padW / 2 + tail + KIT.shadow, bh };
  };
  let width = want.width ?? (cin.portrait ? 0.86 : 0.72);
  let L = lay(width * W);
  let E = ext(L.textW, L.totalH);
  // too wide for the frame: narrow the measure until the whole scroll fits between the side margins
  for (let k = 0; k < 12 && 2 * E.half > W - 2 * MARGIN.side; k++) {
    width *= 0.92;
    L = lay(width * W);
    E = ext(L.textW, L.totalH);
  }
  c.restore();
  // the centre the shot asked for, slid inside the side margins
  const x = (want.x ?? 0.5) * W;
  const align = want.align ?? 'center';
  let cx = align === 'center' ? x : align === 'left' ? x + L.textW / 2 : x - L.textW / 2;
  cx = Math.min(W - MARGIN.side - E.half, Math.max(MARGIN.side + E.half, cx));
  // the anchor (the last row's baseline region) moved so the body's top and the tails' foot stay inside
  const placeY = typeof want.place === 'number' ? want.place * H : want.place === 'high' ? H * 0.17 : want.place === 'mid' ? H * 0.5 : H * (cin.portrait ? 0.83 : 0.86);
  // kit: cy = anchor − totalH/2 + 10; the body spans cy ± bh/2 (+ the wave), the tails reach cy − bh/2 + 1.34 bh
  const topOf = (a: number) => a - L.totalH / 2 + 10 - E.bh / 2 - KIT.amp;
  const botOf = (a: number) => a - L.totalH / 2 + 10 - E.bh / 2 + (1 + KIT.drop) * E.bh + KIT.shadow;
  let anchor = placeY;
  if (topOf(anchor) < MARGIN.top) anchor += MARGIN.top - topOf(anchor);
  if (botOf(anchor) > H - MARGIN.bottom) anchor -= botOf(anchor) - (H - MARGIN.bottom);
  return { ...want, place: anchor / H, x: cx / W, align: 'center', width };
}
