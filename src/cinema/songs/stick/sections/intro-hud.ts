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
