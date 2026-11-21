import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { springStep } from '../../../kit/motion.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { QZ } from '../palette.ts';
import { Card, rr, showMats, faceQuat } from './bonus-kit.ts';

/**
 * EXHIBIT TAGS (builder D; bonus and br2): the show's museum labels, letter-
 * press cream cards in a brass frame, a condensed grotesque title and an
 * italic serif line under it. A tag pops into the space beside its subject
 * (a spring), faces the camera, and a hairline leader runs from it to the
 * subject (drawn on the HUD so it stays crisp).
 *
 *   const tag = showTag(cin, { name, sub, w, h, tone })   tone 'cream' (default) | 'brass' (an engraved plate)
 *   tag.card.group                                       add it
 *   tag.pose(t, { at, cam, t0, scale, show, roll })      at = where the tag hangs (world); t0 = its pop
 *   tag.leader(cin, subject, a)                          in hud(): the hairline to the subject (world)
 */

export interface ShowTag {
  card: Card;
  w: number;
  h: number;
  pose(t: number, o: { at: THREE.Vector3; cam: THREE.Vector3; t0: number; scale?: number; show?: number; roll?: number; out?: number }): number;
  leader(cin: Cinema, subject: THREE.Vector3, a: number): void;
}

export function showTag(cin: Cinema, o: { name: string; sub?: string; w: number; h: number; tone?: 'cream' | 'brass'; id: string; /** the name's most rows (2) */ lines?: number }): ShowTag {
  const M = showMats(cin);
  const brass = o.tone === 'brass';
  const card = new Card(cin, {
    w: o.w,
    h: o.h,
    px: Math.max(900, Math.round(2400 / Math.max(o.w, 0.2))),
    depth: Math.min(o.w, o.h) * 0.05,
    edge: M.brass,
    emissive: brass ? 0.05 : 0.14,
    rough: brass ? 0.35 : 0.8,
    metal: brass ? 0.7 : 0,
    round: 0.1,
    paint: (c, W, H) => {
      const pad = Math.min(W, H) * 0.1;
      if (brass) {
        const g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#E4C276');
        g.addColorStop(0.5, '#B98A3A');
        g.addColorStop(1, '#8C6628');
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
        c.strokeStyle = '#4E3510';
        c.lineWidth = pad * 0.25;
        rr(c, pad * 0.5, pad * 0.5, W - pad, H - pad, pad * 0.5);
        c.stroke();
      } else {
        c.fillStyle = QZ.cream;
        c.fillRect(0, 0, W, H);
        c.strokeStyle = QZ.brass;
        c.lineWidth = pad * 0.35;
        rr(c, pad * 0.45, pad * 0.45, W - pad * 0.9, H - pad * 0.9, pad * 0.6);
        c.stroke();
      }
      const ink = brass ? '#20160A' : '#16120E';
      c.fillStyle = ink;
      const titleH = o.sub ? H * 0.52 : H * 0.8;
      drawFitted(c, fitText(c, o.name, { x: pad, y: pad * 0.9, w: W - 2 * pad, h: titleH - pad * 0.4 }, { minSize: 8, id: `${o.id}-name`, family: 'Big Shoulders Display', weight: 900, maxSize: 600, upper: true, tracking: 0.04, maxLines: o.lines ?? 2 }));
      if (o.sub) {
        c.fillStyle = brass ? '#3A2810' : '#3B3128';
        drawFitted(c, fitText(c, o.sub, { x: pad, y: titleH + pad * 0.2, w: W - 2 * pad, h: H - titleH - pad * 1.1 }, { minSize: 8, id: `${o.id}-sub`, family: 'Fraunces', italic: true, weight: 500, maxSize: 300, maxLines: 2 }));
      }
    },
  });
  card.group.traverse((m) => {
    if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).castShadow = false;
  });
  const tag: ShowTag = {
    card,
    w: o.w,
    h: o.h,
    pose(t, p) {
      const k = t < p.t0 ? 0 : springStep(t, p.t0, 3.2, 0.55);
      const out = p.out ?? 1;
      const show = (p.show ?? 1) * clamp01(k * 3) * out;
      card.set({ pos: p.at, quat: faceQuat(p.at, p.cam, p.roll ?? 0), scale: (p.scale ?? 1) * Math.max(0.001, k), show });
      return show;
    },
    leader(c, subject, a) {
      if (a <= 0.02 || !card.group.visible) return;
      const s = c.project(subject);
      // the leader leaves from the tag's nearest edge midpoint
      const g = card.group;
      const sc = g.scale.x;
      const edges = [new THREE.Vector3(-o.w / 2, 0, 0), new THREE.Vector3(o.w / 2, 0, 0), new THREE.Vector3(0, -o.h / 2, 0), new THREE.Vector3(0, o.h / 2, 0)].map((v) => c.project(g.localToWorld(v.clone())));
      if (!s.visible) return;
      let best = edges[0];
      let bd = 1e9;
      for (const e of edges) {
        const d = Math.hypot(e.x - s.x, e.y - s.y);
        if (d < bd) ((bd = d), (best = e));
      }
      const h = c.hud;
      h.save();
      h.globalAlpha = a;
      h.strokeStyle = QZ.cream;
      h.lineWidth = 2;
      h.beginPath();
      h.moveTo(best.x, best.y);
      h.lineTo(s.x, s.y);
      h.stroke();
      h.fillStyle = QZ.cream;
      h.beginPath();
      h.arc(s.x, s.y, 5, 0, Math.PI * 2);
      h.fill();
      h.strokeStyle = QZ.cream;
      h.beginPath();
      h.arc(s.x, s.y, 11, 0, Math.PI * 2);
      h.stroke();
      h.restore();
      void sc;
    },
  };
  return tag;
}
