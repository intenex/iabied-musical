import * as THREE from 'three';
import { text3d, type Text3D, type FontKey } from '../../../kit/text3d.ts';
import { HUD, mono } from '../../../hud.ts';
import { seg, easeOutBack, clamp01, lerp } from '../../../kit/anim.ts';
import type { Cinema } from '../../../cinema.ts';
import { HUD_TYPE, wrapHud, hudBacking } from './hud-type.ts';

/**
 * VERSE 1 type: cut-paper PLACARDS that slam into the 3D set on a word (a
 * card with a cream border and type on its face, flying in along its normal
 * with overshoot), and the HUD pieces (receipt chips, callouts tracking 3D
 * points, the speech card). Every string comes from copy.ts V1 via the
 * caller. Owner: builder C.
 */

const C = (h: number) => new THREE.Color(h);

/**
 * the placards' drop-in (round 3). r2 flew each in over 0.2 s from 2.2-2.5 units out along its normal at 1.25 x size,
 * so a card near the lens (ZERO-DAY, NO KEYHOLE) filled the frame for a frame or two as a bright blur and the picture
 * flashed (review-c No. 04 item 1). Now each moves over PLACARD_SLAM s from PLACARD_FROM_K of that distance, grows
 * from PLACARD_POP x with a small overshoot and settles, so it fills its spot over four frames instead of appearing
 * at full size in one (round 3: from 0.4 / 1.1 it still arrived as a big card, a +0.12 jump of the 9:16 frame at
 * NO KEYHOLE); it still lands where r2 did, `R2_SLAM` s after the tIn its caller passes (the callers' leads are tuned
 * to the words).
 */
const PLACARD_SLAM = 0.34;
const PLACARD_FROM_K = 0.15;
const PLACARD_POP = 0.35;
const R2_SLAM = 0.2;
export const INK = C(0x0c0c0e);
export const CREAM = C(0xefe4cc);
export const RED = C(0xc81f18);
export const MUSTARD = C(0xe0a526);

export interface PlacardLine {
  text: string;
  font?: FontKey;
  /** cap size in world units */
  size: number;
  color?: THREE.Color;
  /** y offset from the card centre */
  y: number;
  letterSpacing?: number;
  /** x offset and anchor (default centred) */
  x?: number;
  anchorX?: 'left' | 'center' | 'right';
}

export class Placard {
  readonly group = new THREE.Group();
  private inner = new THREE.Group();
  readonly texts: Text3D[] = [];
  constructor(
    lines: PlacardLine[],
    card: { w: number; h: number; color: THREE.Color; border?: THREE.Color; borderW?: number; depth?: number; glow?: number },
  ) {
    this.group.add(this.inner);
    const d = card.depth ?? 0.07;
    // glow: the card lights itself a little (stays legible under the blinds' shadow stripes)
    const bodyMat = new THREE.MeshStandardMaterial({ color: card.color, roughness: 0.75, envMapIntensity: 0.2 });
    if (card.glow) bodyMat.emissive.copy(card.color).multiplyScalar(card.glow);
    const body = new THREE.Mesh(new THREE.BoxGeometry(card.w, card.h, d), bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    this.inner.add(body);
    if (card.border) {
      const bw = card.borderW ?? 0.14;
      const b = new THREE.Mesh(new THREE.BoxGeometry(card.w + bw * 2, card.h + bw * 2, d * 0.5), new THREE.MeshStandardMaterial({ color: card.border, roughness: 0.75, envMapIntensity: 0.2 }));
      b.position.z = -d * 0.5;
      b.castShadow = true;
      this.inner.add(b);
    }
    for (const L of lines) {
      const t = text3d(L.text, { font: L.font ?? 'display', size: L.size, color: L.color ?? INK, letterSpacing: L.letterSpacing ?? 0.04, anchorX: L.anchorX ?? 'center', anchorY: 'middle', maxWidth: card.w * 0.94, align: 'center' });
      t.position.set(L.x ?? 0, L.y, d / 2 + 0.006);
      this.inner.add(t);
      this.texts.push(t);
    }
  }
  /**
   * Drop in to land at tLead + R2_SLAM (moving over PLACARD_SLAM s), optionally fly out at tOut. `from` is
   * how far along the card's normal it comes from (× PLACARD_FROM_K).
   */
  set(t: number, tLead: number, o: { tOut?: number; slam?: number; from?: number; spin?: number } = {}) {
    const slam = o.slam ?? PLACARD_SLAM;
    const tIn = tLead + R2_SLAM - slam;
    const show = t >= tIn - 0.02 && (o.tOut === undefined || t < o.tOut + 0.25);
    this.group.visible = show;
    if (!show) return 0;
    const u = seg(t, tIn, tIn + slam);
    const e = easeOutBack(u, 2.0);
    const out = o.tOut === undefined ? 0 : seg(t, o.tOut, o.tOut + 0.25);
    // fly in without overshooting past home (a wall card would sink into the wall); the bounce is in the scale
    const ez = 1 - Math.pow(1 - u, 3);
    this.inner.position.z = (1 - ez) * (o.from ?? 3) * PLACARD_FROM_K + out * 2;
    this.inner.rotation.z = (1 - ez) * (o.spin ?? 0.12);
    this.inner.scale.setScalar(Math.max(0.001, lerp(PLACARD_POP, 1, e) * (1 - out)));
    return u;
  }
}

/** the frame's slate (top left): film + chapter, at HUD_TYPE.fine (hud-type.ts) */
export function slate(c: CanvasRenderingContext2D, P: boolean, film: string, chapter: string, a = 1) {
  c.save();
  c.globalAlpha = a;
  mono(c, HUD_TYPE.fine, 500);
  c.fillStyle = HUD.dim;
  const y = P ? 96 : 66;
  c.fillText(film, 64, y);
  mono(c, HUD_TYPE.fine, 400);
  c.fillStyle = HUD.dim;
  c.fillText(chapter, 64, y + HUD_TYPE.fine * HUD_TYPE.lead);
  c.restore();
}

/**
 * A receipt chip: a coloured tag, then mono lines under it, at least HUD_TYPE.body (the src line HUD_TYPE.fine), so
 * they read on a phone; `k` scales the old small sizes and wins where it is bigger. Lines wrap to `wrap` (design px) when
 * given; `right` sets x as the block's right edge. Returns the height drawn.
 */
export function chip(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  tag: string,
  lines: string[],
  a: number,
  o: { color?: string; k?: number; src?: string; ink?: string; wrap?: number; right?: boolean } = {},
) {
  if (a <= 0.01) return 0;
  const k = o.k ?? 1;
  const tagPx = Math.round(Math.max(14 * k, HUD_TYPE.body));
  const linePx = Math.round(Math.max(13 * k, HUD_TYPE.body));
  const srcPx = Math.round(Math.max(10.5 * k, HUD_TYPE.fine));
  const s = tagPx / 14;
  c.save();
  c.globalAlpha = a;
  mono(c, linePx, 400);
  const rows = o.wrap ? wrapHud(c, lines, o.wrap) : lines;
  let w = Math.max(0, ...rows.map((r) => c.measureText(r).width));
  mono(c, srcPx, 400);
  const srcRows = o.src ? (o.wrap ? wrapHud(c, [o.src], o.wrap) : [o.src]) : [];
  w = Math.max(w, ...srcRows.map((r) => c.measureText(r).width));
  mono(c, tagPx, 600);
  const tw = c.measureText(tag).width;
  const pd = 8 * s;
  w = Math.max(w, tw + pd * 2);
  if (o.right) x -= w;
  // a soft dark card behind the block (hud-type.ts HUD_BACKING), so the lines read over the lit pawn field
  const blockH = 6 * s + linePx * 1.4 + (rows.length - 1) * linePx * HUD_TYPE.lead + srcRows.length * srcPx * HUD_TYPE.lead;
  hudBacking(c, x, y - 15 * s, x + w, y + blockH - (srcRows.length ? srcPx * (HUD_TYPE.lead - 0.25) : 0));
  c.fillStyle = o.color ?? HUD.red;
  c.fillRect(x, y - 15 * s, tw + pd * 2, 21 * s);
  c.fillStyle = o.ink ?? '#05070b';
  c.fillText(tag, x + pd, y + 1 * s);
  let yy = y + 6 * s + linePx * 1.4;
  mono(c, linePx, 400);
  for (const L of rows) {
    c.fillStyle = 'rgba(236,230,216,0.92)';
    c.fillText(L, x, yy);
    yy += linePx * HUD_TYPE.lead;
  }
  if (srcRows.length) {
    mono(c, srcPx, 400);
    c.fillStyle = HUD.dim;
    for (const L of srcRows) {
      c.fillText(L, x, yy);
      yy += srcPx * HUD_TYPE.lead;
    }
  }
  c.restore();
  return yy - y;
}

/** a tag attached to a projected 3D point by a leader (label chip + sub line) */
export function tag(
  cin: Cinema,
  p: THREE.Vector3,
  dx: number,
  dy: number,
  label: string,
  sub: string,
  a: number,
  o: { color?: string; k?: number; ring?: number } = {},
) {
  if (a <= 0.01) return;
  const q = cin.project(p);
  if (!q.visible) return;
  const c = cin.hud;
  const k = o.k ?? 1;
  const col = o.color ?? HUD.bone;
  const lx = clampX(cin, q.x + dx, 64 + 10, cin.W - 64 - 10);
  const ly = Math.min(Math.max(q.y + dy, 120), cin.H - 260);
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = col;
  c.lineWidth = 1.4 * k;
  const r = (o.ring ?? 16) * k;
  c.beginPath();
  c.arc(q.x, q.y, r, 0, Math.PI * 2);
  c.stroke();
  const ex = q.x + Math.sign(lx - q.x || 1) * r * 0.7;
  const ey = q.y + Math.sign(ly - q.y || 1) * r * 0.7;
  c.beginPath();
  c.moveTo(ex, ey);
  c.lineTo(lx, ly);
  c.stroke();
  mono(c, Math.round(15 * k), 600);
  const tw = c.measureText(label).width;
  const pd = 9 * k;
  const left = lx >= q.x;
  // keep the whole label inside the 64-unit safe margin (the leader follows it)
  const bx = left ? Math.min(lx, cin.W - 64 - tw - pd * 2) : Math.max(64, lx - tw - pd * 2);
  c.fillStyle = col;
  c.fillRect(bx, ly - 13 * k, tw + pd * 2, 23 * k);
  c.fillStyle = '#05070b';
  c.fillText(label, bx + pd, ly + 4.5 * k);
  if (sub) {
    mono(c, Math.round(12 * k), 400);
    c.fillStyle = 'rgba(236,230,216,0.85)';
    const sw = c.measureText(sub).width;
    c.fillText(sub, left ? bx : bx + tw + pd * 2 - sw, ly + 26 * k);
  }
  c.restore();
}

function clampX(cin: Cinema, x: number, a: number, b: number) {
  void cin;
  return Math.min(Math.max(x, a), b);
}

/** a cut-paper speech card ("CAN'T BE DONE.") with a tail to (tx, ty) */
export function speech(c: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number, text: string, a: number, pop: number, k = 1) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  const s = Math.max(0.01, easeOutBack(clamp01(pop), 2.2)) * k;
  c.font = `800 ${Math.round(34 * s)}px "Big Shoulders Display"`;
  const tw = c.measureText(text).width;
  const w = tw + 34 * s;
  const h = 54 * s;
  // shadow (cut paper sits a little off the page)
  c.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(c, x - w / 2 + 6 * s, y - h / 2 + 6 * s, w, h, 6 * s);
  c.fill();
  c.fillStyle = '#EFE4CC';
  roundRect(c, x - w / 2, y - h / 2, w, h, 6 * s);
  c.fill();
  // tail
  c.beginPath();
  c.moveTo(x - 12 * s, y + h / 2 - 2);
  c.lineTo(lerp(x, tx, 0.85), lerp(y + h / 2, ty, 0.85));
  c.lineTo(x + 10 * s, y + h / 2 - 2);
  c.closePath();
  c.fill();
  c.fillStyle = '#0C0C0E';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y + 2 * s);
  c.restore();
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}

/**
 * A soft dark band under the lyric line (a vertical gradient over the bottom of
 * frame) so the read-along stays high-contrast over a busy field. `a` 0..1.
 */
export function lyricBand(c: CanvasRenderingContext2D, W: number, H: number, portrait: boolean, a: number) {
  if (a <= 0.01) return;
  const yLine = H * (portrait ? 0.87 : 0.86);
  const y0 = yLine - (portrait ? 230 : 190);
  const g = c.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, 'rgba(2,4,8,0)');
  g.addColorStop(0.45, `rgba(2,4,8,${(0.85 * a).toFixed(3)})`);
  g.addColorStop(1, `rgba(2,4,8,${a.toFixed(3)})`);
  c.save();
  c.fillStyle = g;
  c.fillRect(0, y0, W, H - y0);
  c.restore();
}

/**
 * THE CONDITIONS as a big cut-paper plate (cream card, red tag, display lines,
 * mono source), legible on a phone. `age` = seconds since it landed (it slams
 * in over the first 0.2 s); `dock` 0..1 shrinks it into the top-left corner
 * where the small chip takes over. Strings come from copy.ts (V1.conditions).
 */
export function conditionsPlate(
  c: CanvasRenderingContext2D,
  W: number,
  H: number,
  portrait: boolean,
  top: number,
  age: number,
  dock: number,
  s: { tag: string; lines: string[]; src: string },
) {
  if (age < -0.02 || dock >= 1) return;
  const x0 = 64;
  const y0 = top + (portrait ? 60 : 44);
  const cw = portrait ? W - 128 : 820;
  const pad = portrait ? 34 : 30;
  // fit the display lines to the card
  let fs = portrait ? 70 : 60;
  c.save();
  c.font = `800 ${fs}px "Big Shoulders Display"`;
  const widest = Math.max(...s.lines.map((L) => c.measureText(L).width));
  if (widest > cw - pad * 2) fs *= (cw - pad * 2) / widest;
  // the tag and the source at the HUD's phone sizes (hud-type.ts); the source wraps to the card
  const tagS = HUD_TYPE.fine;
  const tagH = Math.round(tagS * 1.6);
  const srcS = HUD_TYPE.fine;
  mono(c, srcS, 500);
  const srcRows = wrapHud(c, [s.src], cw - pad * 2);
  const srcLead = srcS * HUD_TYPE.lead;
  const ch = pad + tagH + 18 + s.lines.length * fs * 0.98 + 18 + srcS + (srcRows.length - 1) * srcLead + pad;
  // slam in, then dock: scale about the card's top-left toward the chip's spot
  const land = clamp01(age / 0.2);
  const k = lerp(1.12, 1, easeOutBack(land, 2.0)) * lerp(1, 0.32, dock);
  const tx = lerp(x0, 64, dock);
  const ty = lerp(y0, top - 15, dock);
  c.globalAlpha = clamp01(land * 1.5) * (1 - dock);
  c.translate(tx, ty);
  c.scale(k, k);
  c.rotate((1 - land) * -0.03);
  // shadow (cut paper sits off the page), red border, cream card
  c.fillStyle = 'rgba(0,0,0,0.5)';
  c.fillRect(10, 10, cw, ch);
  c.fillStyle = '#C81F18';
  c.fillRect(-7, -7, cw + 14, ch + 14);
  c.fillStyle = '#EFE4CC';
  c.fillRect(0, 0, cw, ch);
  // the tag
  mono(c, tagS, 600);
  const tw = c.measureText(s.tag).width;
  c.fillStyle = '#C81F18';
  c.fillRect(pad, pad, tw + 24, tagH);
  c.fillStyle = '#EFE4CC';
  c.textBaseline = 'middle';
  c.fillText(s.tag, pad + 12, pad + tagH / 2 + 1);
  // the lines
  c.textBaseline = 'alphabetic';
  c.font = `800 ${fs}px "Big Shoulders Display"`;
  c.fillStyle = '#0C0C0E';
  let y = pad + tagH + 18 + fs * 0.82;
  for (const L of s.lines) {
    c.fillText(L, pad, y);
    y += fs * 0.98;
  }
  // the source
  mono(c, srcS, 500);
  c.fillStyle = 'rgba(12,12,14,0.78)';
  srcRows.forEach((r, i) => c.fillText(r, pad, y - fs * 0.98 + 18 + srcS + 8 + i * srcLead));
  c.restore();
}
