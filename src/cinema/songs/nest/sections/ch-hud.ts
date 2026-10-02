import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { frameMarks, mono } from '../../../hud.ts';
import { seg } from '../../../kit/anim.ts';
import { drawNote } from '../../../heroes/cn-nest.ts';
import { CN } from '../palette.ts';
import { CHORUS, SHARED } from '../copy.ts';
import type { World } from './ch-set.ts';
import type { State, Span } from './chorus.ts';
import { HEADING_DEG, smartAt } from './chorus.ts';

/**
 * CHORUS HUD (builder C): the hairline notes that name the two controls and
 * make each claim a whole sentence (every label has its subject in frame).
 * Colours: bone/note ink for the instrument, ember for OUR NEST, Cherenkov
 * only for the grown mind (ch3). Every label stays 64+ px inside the frame.
 * Words: copy.ts CHORUS.
 */

/** the label scale (landscape, portrait): phone-legible in 9:16 */
const K = { land: 1.0, port: 1.25 };
/** the HUD's safe margin (design px) */
const M = 72;

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * A hairline label: a leader from a tracked point to a mono caption with a
 * thin rule under it and an optional sub-line. Clamped inside the safe frame.
 */
export function hairTag(c: CanvasRenderingContext2D, W: number, H: number, px: number, py: number, lx: number, ly: number, label: string, sub: string, a: number, color: string, k: number, ring = 10) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  mono(c, Math.round(22 * k), 500);
  const tw = c.measureText(label).width;
  mono(c, Math.round(15 * k), 300);
  const sw = sub ? c.measureText(sub).width : 0;
  const w = Math.max(tw, sw);
  const right = lx >= px;
  let x0 = right ? lx + 10 * k : lx - 10 * k - w;
  x0 = Math.max(M, Math.min(W - M - w, x0));
  const y0 = Math.max(M + 60 * k, Math.min(H - M - (sub ? 30 : 8) * k, ly));
  c.shadowColor = 'rgba(2,4,8,0.9)';
  c.shadowBlur = 8 * k;
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineWidth = Math.max(1, 1.2 * k);
  // ring on the target, leader, rule
  c.beginPath();
  c.arc(px, py, ring * k, 0, Math.PI * 2);
  c.stroke();
  const ax = right ? x0 - 6 * k : x0 + w + 6 * k;
  const d = Math.hypot(ax - px, y0 + 6 * k - py) || 1;
  c.beginPath();
  c.moveTo(px + ((ax - px) / d) * ring * k, py + ((y0 + 6 * k - py) / d) * ring * k);
  c.lineTo(ax, y0 + 6 * k);
  c.lineTo(right ? x0 + w : x0, y0 + 6 * k);
  c.stroke();
  mono(c, Math.round(22 * k), 500);
  c.fillText(label, x0, y0);
  if (sub) {
    mono(c, Math.round(15 * k), 300);
    c.globalAlpha = a * 0.8;
    c.fillText(sub, x0, y0 + 28 * k);
  }
  c.restore();
}

function slate(ctx: SectionCtx, v: number) {
  const c = ctx.cin.hud;
  mono(c, 11, 500);
  c.save();
  c.shadowColor = 'rgba(2,4,8,0.6)';
  c.shadowBlur = 6;
  c.fillStyle = 'rgba(233,226,210,0.62)';
  c.fillText(SHARED.slate, 64, 66);
  c.fillText(CHORUS.chapter[v], 64, 84);
  c.restore();
}

export function drawChorusHud(ctx: SectionCtx, W: World, S: State, sp: Span, t: number) {
  const cin = ctx.cin;
  const c = cin.hud;
  const T = S.T;
  const P = cin.portrait;
  const k = P ? K.port : K.land;
  frameMarks(c, cin.W, cin.H, 0.35);
  slate(ctx, T.v);
  const ink = CN.note;
  switch (sp.shot) {
    case 'steer': {
      // SMART = ENGINE on the lever, from "Smart"
      const a = seg(t, T.smart + 0.1, T.smart + 0.35);
      const p = cin.project(W.alien.anchor('throttle'));
      if (p.visible) hairTag(c, cin.W, cin.H, p.x, p.y, p.x + (P ? 60 : 150), p.y + (P ? 170 : 120), CHORUS.steer.smart, CHORUS.steer.smartSub, a, ink, k);
      break;
    }
    case 'needle': {
      // the heading: a hairline along the needle, out past the bowl; it never moves
      const A = W.alien;
      const piv = cin.project(A.anchor('needle'));
      const tip = cin.project(A.anchor('needleTip'));
      const a = seg(t, sp.t0 + 0.15, sp.t0 + 0.45);
      if (piv.visible && tip.visible && a > 0) {
        const dx = tip.x - piv.x;
        const dy = tip.y - piv.y;
        const d = Math.hypot(dx, dy) || 1;
        c.save();
        c.globalAlpha = a * 0.85;
        c.strokeStyle = ink;
        c.lineWidth = 1.2 * k;
        c.setLineDash([6 * k, 6 * k]);
        c.shadowColor = 'rgba(2,4,8,0.9)';
        c.shadowBlur = 6;
        c.beginPath();
        c.moveTo(tip.x + (dx / d) * 20 * k, tip.y + (dy / d) * 20 * k);
        c.lineTo(piv.x + (dx / d) * 2200, piv.y + (dy / d) * 2200);
        c.stroke();
        c.setLineDash([]);
        c.restore();
        // WANTS = HEADING at the needle tip
        hairTag(c, cin.W, cin.H, tip.x, tip.y, tip.x + (P ? -40 : -160), tip.y - (P ? 230 : 150), CHORUS.steer.wants, `${CHORUS.needle.label} ${HEADING_DEG}°`, a, ink, k, 12);
        // UNCHANGED stamps on as the lever clicks on "where"
        const u = seg(t, T.where2 + 0.1, T.where2 + 0.3);
        if (u > 0) drawNote(c, P ? cin.W / 2 : tip.x - 160, P ? cin.H * 0.2 : tip.y - 150 + 70 * k, `${CHORUS.needle.held} ✓`, { a: u, k: k * 1.05, write: u, align: P ? 'center' : 'left' });
      }
      // SMART ▲ and three notches by the lever, one lit per click
      const lp = cin.project(A.anchor('throttle'));
      const s = smartAt(T, t);
      if (lp.visible) {
        const lit = s >= 0.995 ? 3 : s >= 0.89 ? 2 : s >= 0.77 ? 1 : 0;
        const x = Math.min(cin.W - M - 150 * k, lp.x + 40 * k);
        const y = Math.max(M + 30, Math.min(cin.H - M - 40, lp.y + 120 * k));
        c.save();
        c.shadowColor = 'rgba(2,4,8,0.9)';
        c.shadowBlur = 6;
        mono(c, Math.round(20 * k), 500);
        c.fillStyle = ink;
        c.globalAlpha = a;
        c.fillText(CHORUS.needle.more, x, y);
        for (let i = 0; i < 3; i++) {
          c.globalAlpha = a * (i < lit ? 1 : 0.35);
          c.strokeStyle = ink;
          c.lineWidth = 1.2 * k;
          if (i < lit) c.fillRect(x + i * 22 * k, y + 12 * k, 14 * k, 14 * k);
          else c.strokeRect(x + i * 22 * k, y + 12 * k, 14 * k, 14 * k);
        }
        c.restore();
      }
      break;
    }
    case 'name': {
      const n = cin.project(W.nest.centreWorld());
      const u = seg(t, T.correct + 0.05, T.correct + 0.45);
      if (n.visible && u > 0) {
        drawNote(c, n.x + (P ? -60 : 190) * k, n.y + (P ? -210 : -130) * k, CHORUS.name.note, { a: 1, k: k * 1.25, write: u, leader: { x: n.x + 60 * k, y: n.y - 30 * k } });
        const u2 = seg(t, T.correct + 0.25, T.correct + 0.6);
        drawNote(c, n.x + (P ? -60 : 190) * k, n.y + (P ? -170 : -90) * k, CHORUS.name.knows, { a: u2, k: k * 0.75, write: u2 });
      }
      break;
    }
    case 'sweep': {
      const u = seg(t, T.never4 + 0.15, T.never4 + 0.6);
      if (u > 0) drawNote(c, P ? cin.W / 2 : cin.W * 0.3, P ? cin.H * 0.2 : cin.H * 0.22, CHORUS.sweep.note, { a: 1 - seg(t, T.Lend[3], T.Lend[3] + 0.3), k: k * 1.15, write: u, align: 'center' });
      const r = cin.project(W.rings.group.position);
      const u2 = seg(t, T.build + 0.2, T.build + 0.6);
      if (r.visible && u2 > 0) hairTag(c, cin.W, cin.H, r.x, r.y, r.x + (P ? -40 : 120), r.y + (P ? 260 : 200), CHORUS.sweep.own, '', u2, ink, k, 16);
      break;
    }
    case 'arrows': {
      // SAME SMART: both levers, before the launch
      const a0 = seg(t, sp.t0 + 0.1, sp.t0 + 0.3) * (1 - seg(t, T.aiming5 + 0.2, T.aiming5 + 0.5));
      if (a0 > 0) {
        const l = cin.project(W.birds.anchor('throttle'));
        const r = cin.project(W.alien2.anchor('throttle'));
        if (l.visible && r.visible) {
          c.save();
          c.globalAlpha = a0;
          c.strokeStyle = ink;
          c.lineWidth = 1.2 * k;
          c.shadowColor = 'rgba(2,4,8,0.9)';
          c.shadowBlur = 6;
          for (const p of [l, r]) {
            c.beginPath();
            c.arc(p.x, p.y, 12 * k, 0, Math.PI * 2);
            c.stroke();
          }
          c.setLineDash([5 * k, 5 * k]);
          c.beginPath();
          c.moveTo(l.x + 14 * k, l.y);
          c.lineTo(r.x - 14 * k, r.y);
          c.stroke();
          c.restore();
          drawNote(c, (l.x + r.x) / 2, Math.min(l.y, r.y) - 30 * k, CHORUS.arrows.same, { a: a0, k, write: 1, align: 'center' });
        }
      }
      // OUR NEST on the warm star, on "we're"
      const st = cin.project((W.star.mesh.userData.at as THREE.Vector3 | undefined) ?? V3(0, 0, 0));
      const u = seg(t, T.were5, T.were5 + 0.3);
      if (st.visible && u > 0) hairTag(c, cin.W, cin.H, st.x, st.y, st.x + (P ? 40 : 90), st.y + (P ? 120 : 80), CHORUS.arrows.ours, '', u, CN.ember, k * 1.1, 18);
      // SAME SMART · DIFFERENT WANTS, from "They were never aiming here"
      const u2 = seg(t, T.L[5] - 0.1, T.L[5] + 0.5);
      if (u2 > 0) drawNote(c, cin.W / 2, P ? cin.H * 0.72 : cin.H * 0.78, CHORUS.arrows.margin, { a: 1, k: k * 1.1, write: u2, align: 'center' });
      break;
    }
    case 'here': {
      // HERE: a ring round the birds' tiny warm point, on "Never"
      const h = cin.project(W.home.centreWorld());
      const u = seg(t, T.never8 - 0.05, T.never8 + 0.3);
      if (h.visible && u > 0) {
        const r = (P ? 34 : 30) * k;
        c.save();
        c.globalAlpha = u;
        c.strokeStyle = CN.ember;
        c.lineWidth = 1.4 * k;
        c.shadowColor = 'rgba(2,4,8,0.9)';
        c.shadowBlur = 6;
        c.beginPath();
        c.arc(h.x, h.y, r * (1.6 - 0.6 * u), 0, Math.PI * 2);
        c.stroke();
        c.restore();
        drawNote(c, h.x, h.y - r - 22 * k, CHORUS.here.hill, { a: u, k: k * 1.2, write: seg(t, T.here8 - 0.05, T.here8 + 0.25) + 0.001, align: 'center', color: CN.emberHot });
        drawNote(c, h.x, h.y + r + 40 * k, CHORUS.here.note, { a: u * 0.8, k: k * 0.8, write: u, align: 'center' });
      }
      break;
    }
    default:
      break;
  }
}

