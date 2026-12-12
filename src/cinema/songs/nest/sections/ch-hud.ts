import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { frameMarks, mono } from '../../../hud.ts';
import { seg } from '../../../kit/anim.ts';
import { drawNote } from '../../../heroes/cn-nest.ts';
import { CN } from '../palette.ts';
import { CHORUS, SHARED } from '../copy.ts';
import type { World } from './ch-set.ts';
import type { State } from './chorus.ts';
import { smartAt, heroOf, type Span } from './ch-shots.ts';
import { verdict } from '../../../kit/verdict.ts';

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
/** ch3's label ink: Cherenkov, the grown mind's colour */
const GROWN_INK = '#8FB4FF';
/** ch3: the verdict chip lands this long after the last "aiming" of "Oh, it's not aiming..." (s) */
const VERDICT_AFTER = 0.1;
/** ch3: the verdict chip's height (fraction of the frame), clear of the blue trail across the sky */
const VERDICT_Y = { land: 0.3, port: 0.34 };
/** NEEDLE's burned-in foot (sweep 10 r3 critic #10): over the glass the lyric row sat on the bowl's bright brass and
 *  cream, where the unsung words of "It's not where you steer to" read mid-grey (82.9, 148.5, 209.5). The bottom of
 *  the frame is burned down like a print: a full-width falloff (no edge, no oval) from `from` of the frame's height
 *  (per aspect) to `full`, holding `k` to the bottom edge, in the night's deep `rgb`. The dial and needle above it
 *  are untouched. `?cnneedleburn=k=0` = before */
const NEEDLE_BURN: Record<string, number> = { k: 0.5, fromL: 0.66, fullL: 0.84, fromP: 0.62, fullP: 0.82, r: 3, g: 5, b: 10 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnneedleburn') : null;
  if (q) for (const kv of q.split(';')) { const [kk, vv] = kv.split('='); if (kk in NEEDLE_BURN) NEEDLE_BURN[kk] = Number(vv); }
}
function needleBurn(c: CanvasRenderingContext2D, w: number, h: number, P: boolean) {
  const B = NEEDLE_BURN;
  if (B.k <= 0) return;
  const y0 = h * (P ? B.fromP : B.fromL);
  const y1 = h * (P ? B.fullP : B.fullL);
  const g = c.createLinearGradient(0, y0, 0, y1);
  const col = (a: number) => `rgba(${B.r},${B.g},${B.b},${a})`;
  // a smooth (ease-in-out) ramp, sampled, so the falloff has no visible start or end line
  for (let i = 0; i <= 8; i++) { const u = i / 8; g.addColorStop(u, col(B.k * u * u * (3 - 2 * u))); }
  c.save();
  c.fillStyle = g;
  c.fillRect(0, y0, w, y1 - y0);
  c.fillStyle = col(B.k);
  c.fillRect(0, y1, w, h - y1);
  c.restore();
}
/** ARROWS: SAME SMART · DIFFERENT WANTS, its height (fraction of the frame): 16:9 at the top (it sat at 0.78, over the
 *  instruments' bases once they stand whole in the lower third), 9:16 between the fork and the instruments. Both moved
 *  up with the landing frame (ch-shots ARROWS_LIFT; it was l 0.12, p 0.665): 16:9 level with the HUD title, clear of
 *  the two arrows' tops; 9:16 just over the instruments' hooks */
const ARROWS_NOTE_Y: Record<string, number> = { l: 0.075, p: 0.535, l2: 0.79 };
{
  // look-dev: ?cnarrnote=l=…;p=…
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnarrnote') : null;
  if (q) for (const kv of q.split(';')) { const [k, v] = kv.split('='); if (k in ARROWS_NOTE_Y) ARROWS_NOTE_Y[k] = Number(v); }
}

/** STEER: the SMART tag's lowest baseline in 16:9 (fraction of the frame). Hung 120 px under the lever it landed on the
 *  lyric's row at ch1's 80.0, its rule across "HOW YOU STEER" */
const STEER_TAG_MAX_Y = 0.79;
/** ch3 SWEEP: KNOWS ✓ · BUILDS ✗ in 16:9, top right (fractions of the frame): centred at the top it sat on the
 *  constellation's heart and kite (215-217). 9:16 keeps it centred, over the sky above the pattern */
const SWEEP_NOTE_GROWN = { x: 0.8, y: 0.09 };
/** the soft dark ground under a tag on the bright instrument (9:16's macro: the blue glass fills the frame) */
const TAG_GROUND = 'rgba(3,7,20,0.62)';

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** a soft dark ground behind a label: no edge, it only lifts the words off bright glass or brass */
function softGround(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a: number, k: number) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  c.fillStyle = TAG_GROUND;
  c.shadowColor = TAG_GROUND;
  c.shadowBlur = 18 * k;
  c.beginPath();
  c.roundRect(x, y, w, h, 8 * k);
  c.fill();
  c.restore();
}

/**
 * A hairline label: a leader from a tracked point to a mono caption with a
 * thin rule under it and an optional sub-line. Clamped inside the safe frame.
 */
export function hairTag(c: CanvasRenderingContext2D, W: number, H: number, px: number, py: number, lx: number, ly: number, label: string, sub: string, a: number, color: string, k: number, ring = 10, ground = false): { x: number; y: number; w: number } | null {
  if (a <= 0.01) return null;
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
  if (ground) softGround(c, x0 - 10 * k, y0 - 27 * k, w + 20 * k, 38 * k, a, k);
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
  return { x: x0, y: y0, w };
}

/** the slate's size (px at 1080): 11 was unreadable fine print; 14 still about 11 px caps, unreadable on a phone (sweep 10
 *  round 8, critic 10): 18, the second row 1.3 lines under the first. `?cnslate=0` = 14 and its rows at 66 / 84, before */
const SLATE_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnslate') === '0';
const SLATE_PX = SLATE_OLD ? 14 : 18;
const SLATE_ROW2 = SLATE_OLD ? 84 : 66 + Math.round(SLATE_PX * 1.3);

function slate(ctx: SectionCtx, v: number) {
  const c = ctx.cin.hud;
  mono(c, SLATE_PX, 500);
  c.save();
  c.shadowColor = 'rgba(2,4,8,0.6)';
  c.shadowBlur = 6;
  c.fillStyle = 'rgba(233,226,210,0.62)';
  c.fillText(SHARED.slate, 64, 66);
  c.fillText(CHORUS.chapter[v], 64, SLATE_ROW2);
  c.restore();
}

export function drawChorusHud(ctx: SectionCtx, W: World, S: State, sp: Span, t: number) {
  const cin = ctx.cin;
  const c = cin.hud;
  const T = S.T;
  const P = cin.portrait;
  const k = P ? K.port : K.land;
  frameMarks(c, cin.W, cin.H, 0.35);
  const v = T.v;
  // (9:16's ch2 NAME / SWEEP: the far minds' nests fill the top corners; the slate would sit on them)
  if (!(P && v === 1 && (sp.shot === 'name' || sp.shot === 'sweep'))) slate(ctx, v);
  // the grown mind's labels are Cherenkov (the only blue in the film); the rest are note ink
  const ink = v === 2 && sp.shot !== 'here' ? GROWN_INK : CN.note;
  switch (sp.shot) {
    case 'steer': {
      // SMART = ENGINE on the lever, from "Smart" (ch3: SMART: MAX, and what this mind is)
      const H = heroOf(W, v, 'steer');
      const a = seg(t, T.smart + 0.1, T.smart + 0.35);
      const p = cin.project(H.anchor('throttle'));
      if (p.visible) hairTag(c, cin.W, cin.H, p.x, p.y, p.x + (P ? 40 : 150), P ? p.y - 230 : Math.min(p.y + 120, cin.H * STEER_TAG_MAX_Y), v === 2 ? CHORUS.grown.smart : CHORUS.steer.smart, '', a, ink, k);
      if (v === 2) {
        const d = cin.project(H.anchor('crest'));
        const a2 = seg(t, sp.t0 + 0.05, sp.t0 + 0.35);
        if (d.visible) hairTag(c, cin.W, cin.H, d.x, d.y, d.x + (P ? -80 : -200), d.y - (P ? 120 : 40), CHORUS.grown.tag, '', a2, ink, k, 12);
      }
      break;
    }
    case 'needle': {
      // the frame's foot burned down under the lyric row (NEEDLE_BURN)
      needleBurn(c, cin.W, cin.H, P);
      // the heading: a hairline along the needle, out past the bowl; it never moves
      const A = heroOf(W, v, 'needle');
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
        const tag = hairTag(c, cin.W, cin.H, tip.x, tip.y, tip.x + (P ? -40 : -160), tip.y - (P ? 230 : 150), CHORUS.steer.wants, '', a, ink, k, 12, true);
        // UNCHANGED stamps on under it as the lever clicks on "where"
        const u = seg(t, T.where2 + 0.1, T.where2 + 0.3);
        if (u > 0 && tag) softGround(c, tag.x - 10 * k, tag.y + 18 * k, tag.w + 20 * k, 38 * k, u, k);
        if (u > 0 && tag) drawNote(c, tag.x, tag.y + 46 * k, `${CHORUS.needle.held} ✓`, { a: u, k: k * 1.05, write: u, align: 'left', color: ink });
      }
      // SMART ▲ and three notches by the lever, one lit per click
      const lp = cin.project(A.anchor('throttle'));
      const s = smartAt(T, t);
      if (lp.visible) {
        const lit = s >= 0.995 ? 3 : s >= 0.89 ? 2 : s >= 0.77 ? 1 : 0;
        const x = Math.min(cin.W - M - 150 * k, lp.x + 40 * k);
        const y = Math.max(M + 30, Math.min(cin.H - M - 40, lp.y + 120 * k));
        mono(c, Math.round(20 * k), 500);
        softGround(c, x - 10 * k, y - 22 * k, Math.max(c.measureText(CHORUS.needle.more).width, 66 * k) + 20 * k, 66 * k, a, k);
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
      // ch3 draws our world, the human constellation, unlabelled (the bridge named it)
      if (v === 2) break;
      const n = cin.project(W.nest.centreWorld());
      const u = seg(t, T.correct + 0.05, T.correct + 0.45);
      if (n.visible && u > 0) drawNote(c, n.x + (P ? -60 : 190) * k, n.y + (P ? -210 : -130) * k, CHORUS.name.note, { a: 1, k: k * 1.25, write: u, leader: { x: n.x + 60 * k, y: n.y - 30 * k } });
      break;
    }
    case 'sweep': {
      const u = seg(t, T.never4 + 0.15, T.never4 + 0.6);
      if (u > 0) drawNote(c, !P && v === 2 ? cin.W * SWEEP_NOTE_GROWN.x : cin.W / 2, P ? cin.H * 0.14 : v === 2 ? cin.H * SWEEP_NOTE_GROWN.y : cin.H * 0.16, CHORUS.sweep.note, { a: 1 - seg(t, T.Lend[3], T.Lend[3] + 0.3), k: k * 1.15, write: u, align: 'center' });
      const r = cin.project(v === 2 ? W.pattern.group.position : W.habitat.centreWorld());
      const u2 = seg(t, T.build + 0.2, T.build + 0.6);
      if (r.visible && u2 > 0) hairTag(c, cin.W, cin.H, r.x, r.y, r.x + (P ? -60 : 120), r.y + (P ? (v === 2 ? -170 : 260) : 200), CHORUS.sweep.own, '', u2, ink, k, 16);
      break;
    }
    case 'arrows': {
      if (v === 2) {
        // ch3: YOUR NEST on the human constellation; the blue trail goes round it, never through
        const h = cin.project(W.city.anchor('house'));
        const u = seg(t, T.were5, T.were5 + 0.3);
        if (h.visible && u > 0) hairTag(c, cin.W, cin.H, h.x, h.y, h.x - (P ? 30 : 120), h.y + (P ? 200 : 150), CHORUS.grown.ours, '', u, CN.ember, k * 1.1, 16);
        break;
      }
      // OUR NEST on the warm star, on "we're"
      const st = cin.project((W.star.mesh.userData.at as THREE.Vector3 | undefined) ?? V3(0, 0, 0));
      const u = seg(t, T.were5, T.were5 + 0.3);
      if (st.visible && u > 0) hairTag(c, cin.W, cin.H, st.x, st.y, st.x + (P ? -30 : 90), st.y + (P ? 110 : 80), CHORUS.arrows.ours, '', u, CN.ember, k * 1.1, 18);
      // SAME SMART · DIFFERENT WANTS, from "They were never aiming here"
      const u2 = seg(t, T.L[5] - 0.1, T.L[5] + 0.5);
      // (16:9: at the top, clear of the two instruments, which now stand whole in the lower third: ch-shots ARROWS_END_L)
      // (16:9 ch2: the flock's fan fills the top of the frame, so the note goes under the two instruments it names)
      if (u2 > 0) drawNote(c, cin.W / 2, cin.H * (P ? ARROWS_NOTE_Y.p : v === 1 ? ARROWS_NOTE_Y.l2 : ARROWS_NOTE_Y.l), CHORUS.arrows.margin, { a: 1, k: k * 1.1, write: u2, align: 'center' });
      break;
    }
    case 'here': {
      if (v === 2) {
        // No. 01's verdict chip, once, in the breath after the line
        const t0 = T.aiming7b + VERDICT_AFTER;
        const out = T.never8 - 0.15;
        if (t > t0 - 0.05 && t < out + 0.6) {
          const y = P ? cin.H * VERDICT_Y.port : cin.H * VERDICT_Y.land;
          const qa = seg(t, t0, t0 + 0.2) * (1 - seg(t, out, out + 0.2));
          drawNote(c, cin.W / 2, y - (P ? 70 : 62) * k, CHORUS.verdict.question, { a: qa, k: k * 1.05, write: seg(t, t0, t0 + 0.35), align: 'center' });
          verdict(cin, cin.W / 2, y, 'easy', t, t0 + 0.15, { label: CHORUS.verdict.label, align: 'center', scale: P ? 1.55 : 1.35, out });
        }
      }
      break;
    }
    default:
      break;
  }
}

