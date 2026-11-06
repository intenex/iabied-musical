import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { HUD, callout, frameMarks, mono } from '../../../hud.ts';
import { LABEL_INK } from './label-ink.ts';
import { clamp01, hash, seg, smooth } from '../../../kit/anim.ts';
import type { BT } from './bridge-time.ts';
import { BRIDGE } from '../copy.ts';

/**
 * The bridge's film UI: a page counter whose page numbers are YEARS AGO
 * (rolling down on every turn), a deep-time ruler that shows each "once upon
 * a time" arriving faster than the last, and callouts on the story.
 * Its words and the pages' years: copy.ts (BRIDGE).
 */

export const PAGES = BRIDGE.pages;
const CIRC = BRIDGE.circled;
/** the last page's label (NOW): the counter rolls to it, and then reads THE PAGE WE ARE ON */
const LAST = PAGES[PAGES.length - 1].label;

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

export interface HudState {
  /** which page is showing (0..3) and how far into the turn to the next (0..1) */
  page: number;
  turn: number;
  alpha: number;
}

/** the page counter: PAGE n · big years-ago number · YEARS AGO; rolls on a turn */
/**
 * a soft shade across the top of the frame behind the instrument block, so it reads over bright paper: full width, so it
 * reads as the page falling off into shadow (a round scrim sat on the blank pages as a grey smudge). `hold`: the design px
 * it stays full to (under the block's last line), `gone`: where it has faded out. The strength: bridge.ts HUD_SCRIM_P.
 */
const HUD_SHADE = { hold: 300, gone: 520 };
export function hudScrim(cin: Cinema, a: number) {
  const c = cin.hud;
  c.save();
  c.globalAlpha = a;
  const g = c.createLinearGradient(0, HUD_SHADE.hold, 0, HUD_SHADE.gone);
  g.addColorStop(0, 'rgba(3,4,6,1)');
  g.addColorStop(0.5, 'rgba(3,4,6,0.28)');
  g.addColorStop(1, 'rgba(3,4,6,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, cin.W, HUD_SHADE.gone);
  c.restore();
}

export function counter(cin: Cinema, t: number, st: HudState) {
  const c = cin.hud;
  const P = cin.portrait;
  const x = P ? 54 : 64;
  const y = P ? 118 : 72;
  const cur = PAGES[st.page];
  const next = PAGES[Math.min(3, st.page + 1)];
  c.save();
  c.globalAlpha = st.alpha;
  mono(c, Math.round(12 * (P ? 1.3 : 1)), 500);
  c.fillStyle = LABEL_INK;
  c.fillText(BRIDGE.counter.page(CIRC[st.page]), x, y);
  // the number: during a turn it rolls down to the next page's number (log-spaced, fast)
  let label = cur.label;
  const roll = smooth(seg(st.turn, 0.18, 0.86));
  if (st.turn > 0.18 && st.page < 3) {
    if (next.num === 0 && roll > 0.85) label = LAST;
    else {
      const a = Math.log10(cur.num);
      const b = Math.log10(Math.max(1, next.num));
      const v = Math.pow(10, a + (b - a) * roll);
      label = roll >= 1 ? next.label : fmt(v);
    }
  }
  c.font = `500 ${P ? 46 : 52}px "Martian Mono"`;
  c.fillStyle = HUD.bone;
  c.fillText(label, x - 3, y + (P ? 54 : 60));
  mono(c, Math.round(13 * (P ? 1.3 : 1)), 500);
  c.fillStyle = HUD.bone;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '3px';
  c.fillText(label === LAST ? BRIDGE.counter.now : BRIDGE.counter.yearsAgo, x, y + (P ? 80 : 88));
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
  c.restore();
}

/**
 * the deep-time ruler: a linear line from 2.5 billion years ago to now, a
 * tick for every page. The ticks crowd at the right end: on this scale the
 * last two "once upon a time"s are indistinguishable from now.
 */
export function ruler(cin: Cinema, t: number, st: HudState) {
  const c = cin.hud;
  const P = cin.portrait;
  const x0 = P ? 54 : 64;
  const y = P ? 236 : 196;
  const L = P ? 420 : 380;
  c.save();
  c.globalAlpha = st.alpha;
  c.strokeStyle = HUD.faint;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(x0, y);
  c.lineTo(x0 + L, y);
  c.stroke();
  const pos = (yrs: number) => x0 + L * (1 - yrs / 2.5e9);
  // ticks for every page seen so far
  const seen = st.page + (st.turn > 0.5 ? 1 : 0);
  for (let i = 0; i <= Math.min(3, seen); i++) {
    const px = pos(PAGES[i].num);
    const cur = i === Math.min(3, seen);
    c.strokeStyle = cur ? HUD.blue : HUD.dim;
    c.beginPath();
    c.moveTo(px, y - (cur ? 9 : 6));
    c.lineTo(px, y + (cur ? 9 : 6));
    c.stroke();
    if (i < 2 || i === Math.min(3, seen)) {
      mono(c, Math.round(11 * (P ? 1.3 : 1)), 500);
      c.fillStyle = cur ? HUD.blue : LABEL_INK;
      const s = CIRC[i];
      c.fillText(s, px - c.measureText(s).width / 2 + (i >= 2 ? (i - 1.5) * 18 : 0), y - 14);
    }
  }
  mono(c, Math.round(10 * (P ? 1.3 : 1)), 400);
  c.fillStyle = LABEL_INK;
  c.fillText(BRIDGE.ruler.start, x0, y + 22);
  const nw = c.measureText(BRIDGE.ruler.end).width;
  c.fillText(BRIDGE.ruler.end, x0 + L - nw, y + 22);
  // the gap to the next page: it shrinks every time
  const gp = PAGES[Math.min(3, seen)];
  mono(c, Math.round(11 * (P ? 1.3 : 1)), 500);
  c.fillStyle = LABEL_INK;
  const txt = seen >= 3 ? BRIDGE.ruler.nextLast : BRIDGE.ruler.next(gp.gap.toUpperCase());
  c.fillText(txt, x0, y + 44);
  if (seen === 2) {
    mono(c, Math.round(10 * (P ? 1.3 : 1)), 400);
    c.fillStyle = LABEL_INK;
    c.fillText(BRIDGE.ruler.thin, x0, y + 62);
  }
  c.restore();
}

/** a dashed height line across the frame at a 3D height (the page before's tallest pop-up) */
export function heightLine(cin: Cinema, a: THREE.Vector3, b: THREE.Vector3, label: string, sub: string, k: number, color = HUD.bone, sc = 1) {
  if (k <= 0.01) return;
  const c = cin.hud;
  const pa = cin.project(a);
  const pb = cin.project(b);
  c.save();
  c.globalAlpha = k;
  c.strokeStyle = color;
  c.lineWidth = 1.2;
  c.setLineDash([8, 6]);
  c.beginPath();
  c.moveTo(pa.x, pa.y);
  c.lineTo(pa.x + (pb.x - pa.x) * smooth(k), pa.y + (pb.y - pa.y) * smooth(k));
  c.stroke();
  c.setLineDash([]);
  mono(c, Math.round(11 * sc), 400);
  const sw = c.measureText(sub).width;
  mono(c, Math.round(12 * sc), 500);
  const tw = c.measureText(label).width;
  const pd = 7 * sc;
  // the label box and the line under it both stay inside the frame (mv-01: in 9:16 the sub ran off the edge)
  const lx = Math.min(cin.W - Math.max(tw + pd * 2, sw + pd) - 30, Math.max(pa.x, pb.x) + 10);
  c.fillStyle = color;
  c.fillRect(lx, pb.y - 24 * sc, tw + pd * 2, 19 * sc);
  c.fillStyle = '#05070b';
  c.fillText(label, lx + pd, pb.y - 10 * sc);
  mono(c, Math.round(11 * sc), 400);
  c.fillStyle = LABEL_INK;
  c.fillText(sub, lx + pd, pb.y + 10 * sc);
  c.restore();
}

export { callout, frameMarks, clamp01, hash };
