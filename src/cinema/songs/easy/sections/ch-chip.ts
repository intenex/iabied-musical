import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { verdict, type CallKind } from '../../../kit/verdict.ts';
import { BOARD_BOT, BOARD_W } from './ch-world.ts';
import { SHARED } from '../copy.ts';

/**
 * Verdict chips placed in CLEAN space (the dark wall beside the board, or the open space beneath it), never
 * over board cells, at least 64 design px from the frame edges, with a thin leader to the cells they judge.
 * Returns false (draws nothing) when the shot has no clean space for it.
 */
export type ChipZone = 'left' | 'right' | 'under';

export interface ChipOpts {
  sub?: string;
  label?: string;
  seed?: number;
  out?: number;
  scale?: number;
  alpha?: number;
}

const EDGE = BOARD_W / 2 + 0.95;
/** the chip's text: its own label, else the kind's label from copy.ts (SHARED.chip) */
const labelOf = (kind: CallKind, o: ChipOpts) => o.label ?? SHARED.chip[kind];
const MARGIN = 64;

function chipSize(kind: CallKind, o: ChipOpts) {
  const k = o.scale ?? 1.45;
  const label = labelOf(kind, o);
  const w = label.length * 27 * k - 3 * k + 14 * k;
  const subW = o.sub ? o.sub.length * 9.2 * k : 0;
  return { w: Math.max(w, subW), h: 48 * k + (o.sub ? 30 * k : 0), k };
}

export function chipAt(cin: Cinema, kind: CallKind, t: number, t0: number, anchor: THREE.Vector3, zones: ChipZone[], o: ChipOpts = {}) {
  if (t < t0 - 0.05) return false;
  const { w, h, k } = chipSize(kind, o);
  const a = cin.project(anchor);
  if (!a.visible) return false;
  for (const z of zones) {
    let x = 0;
    let y = 0;
    let align: 'left' | 'right' | 'center' = 'center';
    if (z === 'left' || z === 'right') {
      const sx = z === 'left' ? -1 : 1;
      const e = cin.project(new THREE.Vector3(sx * EDGE, anchor.y, 0));
      if (!e.visible) continue;
      y = Math.min(Math.max(a.y, MARGIN + 40), cin.H - 230 - h);
      if (z === 'left') {
        x = e.x - 28;
        if (x - w < MARGIN || x > cin.W - MARGIN) continue;
        align = 'right';
      } else {
        x = e.x + 28;
        if (x + w > cin.W - MARGIN || x < MARGIN) continue;
        align = 'left';
      }
    } else {
      const b = cin.project(new THREE.Vector3(anchor.x, BOARD_BOT - 0.55, 0));
      if (!b.visible) continue;
      y = b.y + 16 + 17 * k;
      if (y + h > cin.H - (cin.portrait ? 320 : 190) || y < MARGIN) continue;
      x = Math.min(Math.max(a.x, MARGIN + w / 2), cin.W - MARGIN - w / 2);
      align = 'center';
    }
    // a hairline leader from the chip to the judged cells
    const c = cin.hud;
    const on = Math.min(1, Math.max(0, (t - t0) / 0.15)) * (o.out !== undefined ? 1 - Math.min(1, Math.max(0, (t - o.out) / 0.2)) : 1) * (o.alpha ?? 1);
    if (on > 0.01) {
      c.save();
      c.globalAlpha = on * 0.7;
      c.strokeStyle = kind === 'easy' ? 'rgba(236,230,216,0.8)' : kind === 'no' ? 'rgba(255,59,47,0.8)' : 'rgba(160,176,200,0.7)';
      c.lineWidth = 1.2;
      if (kind === 'hard') c.setLineDash([5, 4]);
      const cx = align === 'right' ? x + 6 : align === 'left' ? x - 6 : x;
      const cy = z === 'under' ? y - 17 * k - 8 : y;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(a.x, a.y);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.arc(a.x, a.y, 4, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    verdict(cin, x, y, kind, t, t0, { sub: o.sub, label: labelOf(kind, o), align, scale: k, seed: o.seed, out: o.out, alpha: o.alpha });
    return true;
  }
  return false;
}
