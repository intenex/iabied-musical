import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { PS } from '../palette.ts';

/**
 * HUD tags for builder A's sections (intro, v1): a dot on a tracked 3D point,
 * a leader, and a chip. Two styles, because colour means something here:
 *   - 'paper'   codex things (the date card, the map, YOU, the canoe, the tally): an amate chip, ink type;
 *   - 'lattice' the ship and its measurements: a dark chip with a lattice-blue edge and glowing type.
 * Chips keep 64 px (design units) from every frame edge. Words come from copy.ts; this only draws.
 */

export interface TagOpts {
  label: string;
  sub?: string;
  /** opacity 0..1 (use the reveal) */
  a: number;
  /** chip offset from the point (design units) */
  dx: number;
  dy: number;
  style?: 'paper' | 'lattice';
  /** type scale (default 1.35 landscape, 1.7 portrait) */
  k?: number;
  /** draw the dot + leader (true) */
  lead?: boolean;
}

const EDGE = 64;

/** a tag on a screen point (design units) */
export function tagAt(cin: Cinema, x: number, y: number, o: TagOpts) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const k = o.k ?? (cin.portrait ? 1.7 : 1.35);
  const lat = o.style === 'lattice';
  c.save();
  c.globalAlpha = Math.min(1, o.a);
  c.font = `500 ${Math.round(13 * k)}px "Martian Mono"`;
  const tw = c.measureText(o.label).width;
  c.font = `italic 500 ${Math.round(13 * k)}px "Fraunces"`;
  const sw = o.sub ? c.measureText(o.sub).width : 0;
  const pd = 8 * k;
  const bw = Math.max(tw, sw) + pd * 2;
  const bh = (o.sub ? 40 : 22) * k;
  let bx = x + o.dx - (o.dx < 0 ? bw : 0);
  let by = y + o.dy - bh / 2;
  bx = Math.max(EDGE, Math.min(cin.W - EDGE - bw, bx));
  by = Math.max(EDGE, Math.min(cin.H - EDGE - bh, by));
  const ink = lat ? PS.lattice : PS.ink;
  const lineCol = lat ? PS.lattice : '#F1E3C2';
  if (o.lead !== false) {
    // the dot and the leader
    c.strokeStyle = lineCol;
    c.fillStyle = lineCol;
    c.lineWidth = 1.4 * Math.max(1, k * 0.75);
    c.beginPath();
    c.arc(x, y, 4 * k, 0, Math.PI * 2);
    c.fill();
    const ex = bx + (bx + bw / 2 < x ? bw : 0);
    const ey = by + bh / 2;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(ex, ey);
    c.stroke();
  }
  // the chip
  if (lat) {
    c.fillStyle = 'rgba(6,10,22,0.82)';
    c.fillRect(bx, by, bw, bh);
    c.strokeStyle = PS.lattice;
    c.lineWidth = 1.2 * k;
    c.strokeRect(bx, by, bw, bh);
  } else {
    c.fillStyle = PS.amateLight;
    c.fillRect(bx, by, bw, bh);
    c.strokeStyle = PS.ink;
    c.lineWidth = 1.4 * k;
    c.strokeRect(bx, by, bw, bh);
  }
  c.fillStyle = ink;
  c.font = `500 ${Math.round(13 * k)}px "Martian Mono"`;
  c.fillText(o.label, bx + pd, by + 16 * k);
  if (o.sub) {
    c.font = `italic 500 ${Math.round(13 * k)}px "Fraunces"`;
    c.fillStyle = lat ? 'rgba(207,230,255,0.85)' : 'rgba(23,17,11,0.85)';
    c.fillText(o.sub, bx + pd, by + 33 * k);
  }
  c.restore();
  if (lat) {
    // the lattice chip's type glows (the HDR overlay)
    const g = cin.glow;
    g.save();
    g.globalAlpha = Math.min(1, o.a) * 0.55;
    g.fillStyle = PS.latticeCore;
    g.font = `500 ${Math.round(13 * k)}px "Martian Mono"`;
    g.fillText(o.label, bx + pd, by + 16 * k);
    g.restore();
  }
}

/** a tag on a world point */
export function tag(cin: Cinema, p: THREE.Vector3Like, o: TagOpts) {
  const s = cin.project(p);
  if (!s.visible) return;
  tagAt(cin, s.x, s.y, o);
}

/** a readout line of type with no leader (a verdict, a key) at a screen point, centred */
export function readout(cin: Cinema, x: number, y: number, text: string, o: { a: number; k?: number; style?: 'paper' | 'lattice' | 'stamp' }) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const k = o.k ?? (cin.portrait ? 1.7 : 1.35);
  c.save();
  c.globalAlpha = Math.min(1, o.a);
  c.font = `600 ${Math.round(15 * k)}px "Martian Mono"`;
  const tw = c.measureText(text).width;
  const pd = 10 * k;
  const bw = Math.min(cin.W - EDGE * 2, tw + pd * 2);
  const bh = 30 * k;
  const bx = Math.max(EDGE, Math.min(cin.W - EDGE - bw, x - bw / 2));
  const by = Math.max(EDGE, Math.min(cin.H - EDGE - bh, y - bh / 2));
  if (o.style === 'stamp') {
    c.fillStyle = PS.cochineal;
    c.fillRect(bx, by, bw, bh);
    c.fillStyle = PS.cotton;
  } else if (o.style === 'lattice') {
    c.fillStyle = 'rgba(6,10,22,0.82)';
    c.fillRect(bx, by, bw, bh);
    c.strokeStyle = PS.lattice;
    c.strokeRect(bx, by, bw, bh);
    c.fillStyle = PS.lattice;
  } else {
    c.fillStyle = PS.amateLight;
    c.fillRect(bx, by, bw, bh);
    c.strokeStyle = PS.ink;
    c.lineWidth = 1.4 * k;
    c.strokeRect(bx, by, bw, bh);
    c.fillStyle = PS.ink;
  }
  c.textAlign = 'center';
  c.fillText(text, bx + bw / 2, by + bh / 2 + 5.5 * k, bw - pd);
  c.restore();
}

export interface CaptionOpts {
  title: string;
  sub?: string;
  a: number;
  /** caption anchor offset from the point (design units); the caption grows away from the point */
  dx: number;
  dy: number;
  /** title size scale (1 = 58 px landscape; portrait is 1.2× by default) */
  k?: number;
  style?: 'paper' | 'lattice';
  /** draw a leader from the point (true) */
  lead?: boolean;
}

/**
 * A phone-legible caption beside a tracked point: a big display title (Big Shoulders) over a serif sub-line,
 * lit warm (codex things) or lattice blue (the ship), with a thin leader and a dot on the subject.
 */
export function caption(cin: Cinema, p: THREE.Vector3Like, o: CaptionOpts) {
  if (o.a <= 0.01) return;
  const s = cin.project(p);
  if (!s.visible) return;
  const c = cin.hud;
  const k = (o.k ?? 1) * (cin.portrait ? 1.2 : 1);
  const lat = o.style === 'lattice';
  const tSize = Math.round(58 * k);
  const sSize = Math.round(25 * k);
  c.save();
  c.globalAlpha = Math.min(1, o.a);
  c.font = `800 ${tSize}px "Big Shoulders Display"`;
  const tw = c.measureText(o.title).width;
  c.font = `italic 500 ${sSize}px "Fraunces"`;
  const sw = o.sub ? c.measureText(o.sub).width : 0;
  const w = Math.max(tw, sw);
  const h = tSize * 0.95 + (o.sub ? sSize * 1.4 : 0);
  const left = o.dx < 0;
  let x = s.x + o.dx - (left ? w : 0);
  let y = s.y + o.dy - h / 2;
  x = Math.max(EDGE, Math.min(cin.W - EDGE - w, x));
  y = Math.max(EDGE, Math.min(cin.H - EDGE - h, y));
  const col = lat ? PS.lattice : '#F6E7C4';
  if (o.lead !== false) {
    c.strokeStyle = col;
    c.fillStyle = col;
    c.lineWidth = 1.6 * k;
    c.beginPath();
    c.arc(s.x, s.y, 4.5 * k, 0, Math.PI * 2);
    c.fill();
    const ex = left ? x + w + 10 * k : x - 10 * k;
    const ey = y + tSize * 0.5;
    c.beginPath();
    c.moveTo(s.x, s.y);
    c.lineTo(ex, ey);
    c.stroke();
  }
  // a soft dark halo under the type so it reads over anything
  c.shadowColor = 'rgba(0,0,0,0.75)';
  c.shadowBlur = 14 * k;
  c.textAlign = left ? 'right' : 'left';
  const tx = left ? x + w : x;
  c.fillStyle = col;
  c.font = `800 ${tSize}px "Big Shoulders Display"`;
  c.fillText(o.title, tx, y + tSize * 0.82);
  if (o.sub) {
    c.font = `italic 500 ${sSize}px "Fraunces"`;
    c.fillStyle = lat ? 'rgba(207,230,255,0.92)' : 'rgba(246,231,196,0.92)';
    c.fillText(o.sub, tx, y + tSize * 0.95 + sSize * 1.05);
  }
  c.restore();
  const g = cin.glow;
  g.save();
  g.globalAlpha = Math.min(1, o.a) * (lat ? 0.5 : 0.18);
  g.fillStyle = lat ? PS.latticeCore : PS.fire;
  g.font = `800 ${tSize}px "Big Shoulders Display"`;
  g.textAlign = left ? 'right' : 'left';
  g.fillText(o.title, tx, y + tSize * 0.82);
  g.restore();
}
