import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame, Cinema } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, shake, clamp01, easeOutBack } from '../../../kit/anim.ts';
import { springKick } from '../../../kit/motion.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { MnPhone, ROOM_GRADE } from '../../../heroes/mn-phone.ts';
import { MnOrb, orbBreath, drawOrb } from '../../../heroes/mn-orb.ts';
import { UI, wallpaper, statusBar, bannerStack, chatThread, suggest, uiText, checkmark, type Banner, type Msg } from '../../../heroes/mn-ui.ts';
import { drawResources, resourceLog, resourcesHeight } from '../../../heroes/mn-resources.ts';
import { Crowd, chorusState, type CrowdTap, type WindowRef } from '../../../heroes/mn-chorus.ts';
import { CHORUS } from '../look.ts';
import { SHARED, CHORUS_KIT } from '../copy.ts';
import { MN } from '../palette.ts';
import { Pocket, GAP } from './ch1-pocket.ts';
import { Badge } from './ch1-badge.ts';
import { WindowBubbles } from './ch1-bubbles.ts';
import type { HookTimes } from './ch1-time.ts';

/**
 * THE HOOK (builder B): ch1 and ch2 share this choreography (ch1.ts and
 * ch2.ts pass their own times, words and crowd); E's final chorus reuses the
 * kit's pieces (heroes/mn-chorus.ts) with its own. Storyboard: docs/storyboard-11.md
 * (CH1, CH2). Book: Ch. 8 (Sable-mini "available to the general public …
 * Everyone"; "Everyone knows that AIs are just tools").
 *
 * Shots (chosen by frame time; words keyed by text through chorusTimes):
 *   ORB     start → "in"            the orb huge and glossy, hovering over the phone in your hand, filling the
 *                                   frame, breathing on the 808s; on "(mini)" it shrinks down into the screen
 *   POCKET  "in" → "I'm"            the jeans' front pocket, close: the phone slides in and lands on "pocket";
 *                                   its glow comes through the twill and spills out of the pocket mouth
 *   CITY    "I'm" → 2nd "I'm"       the crowd: a city of dark windows; they light, one by one, with the same orb
 *   CITY2   2nd "I'm" → "Sable"(2)  closer on the facades: every lit window breathes with the orb at once
 *   TOOL    "Sable"(2) → "Every"    the orb huge again; on "(mini)" it squashes small for a beat; on "tool" a
 *                                   lilac enamel badge, JUST A TOOL with a wrench, snaps onto its glass
 *   CHIP    "Every" → "just"        the phone, close: "AI involvement: none" types itself; the chip offers
 *                                   "AIs are just tools ✓"; the thumb taps it on "AIs"
 *   RIPPLE  "just" → post line      the city from above: the chip's green ✓ ripples across every lit window;
 *                                   a HUD tally counts the phones
 *   ONE     post line → DRIFT_AT    one phone: the bubble types "I'm here for you."; we pull back to the hand
 *   DRIFT   DRIFT_AT → end (ch1)    window to window along the facades: the same bubble pops at window after
 *                                   window; on the second "I'm here for you." a whole wave of them; crane out
 *   ch2: ONE runs to the end, and after its "you." the beat cuts out: the screen dims and the room goes dark.
 * Words: copy.ts CHORUS_KIT, CH1/CH2 (news, tally), SHARED (chorus chip, orb lines). Edit map: ../EDIT.md (B).
 */

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** where the pocket lives (phone units, far from the bedroom) and where the crowd lives (metres) */
const POCKET_AT = V(2000, 0, 0);
const CROWD_AT = V(-8000, 0, 0);
/** ORB: camera distance from the screen (units); the big orb's height above the glass and radius; the screen
 *  orb's centre (UI points) and radius it shrinks into */
const ORB_CAM = { l: 4.4, p: 5.6 };
const ORB_BIG = { k: 1.55, r: 1.05 };
const SCREEN_ORB = { x: 195, y: 372, r: 74 };
/** ORB: the shrink starts this long before "(mini)" and ends this long after "in" */
const SHRINK_LEAD = 0.08;
const SHRINK_TAIL = 0.06;
/** POCKET: the phone's x in the pocket, its start height (units above the scoop) and how far its top stands
 *  proud of the scoop at rest; the camera (offset from the scoop's centre) */
const POCKET_X = 0.1;
const POCKET_DROP = 3.4;
const POCKET_PROUD = 0.2;
const POCKET_CAM = { l: { pos: V(1.9, -0.25, 4.9), look: V(0.15, 0.25, 0), fov: 30 }, p: { pos: V(1.5, -0.4, 6.6), look: V(0.1, 0.1, 0), fov: 44 } };
/** CITY: the share of windows lit as she starts singing, and how it grows; the camera (crowd coords) */
const CITY_LIT0 = 0.12;
const CITY_CAM = { l: { a: V(-70, 74, 150), b: V(-62, 70, 128), look: V(10, 30, -20), fov: 30 }, p: { a: V(-70, 78, 150), b: V(-62, 74, 128), look: V(5, 36, -20), fov: 48 } };
const CITY2_CAM = { l: { a: V(-14, 46, 92), b: V(-4, 48, 86), look: V(26, 40, 20), fov: 34 }, p: { a: V(-14, 46, 96), b: V(-6, 48, 90), look: V(22, 42, 20), fov: 52 } };
/** TOOL: the badge's size relative to the orb, where it sits (camera-space direction), its fly-in */
const BADGE = { size: 0.3, dir: V(0.42, 0.36, 0.84), fly: 0.38 };
/** CHIP: camera (screen framing fill and aim, UI points) */
const CHIP_CAM = { fill: { l: 1.25, p: 1.05 }, aimY: { l: 640, p: 600 } };
/** RIPPLE: the ripple's speed (m/s) and the camera */
const RIPPLE_SPEED = 230;
const RIPPLE_CAM = { l: { a: V(-90, 130, 130), b: V(-84, 124, 118), look: V(0, 10, -10), fov: 38 }, p: { a: V(-90, 140, 140), b: V(-84, 134, 128), look: V(0, 14, -10), fov: 56 } };
/** ch1 ONE → DRIFT: the cut to the facades this long after the first post line ends */
const DRIFT_AFTER = 2.0;
/** DRIFT: dolly along a facade (crowd coords), bubbles per wave */
const DRIFT_CAM = { l: { a: V(-46, 31, 70), b: V(-14, 38, 66), look: V(-10, 30, 0), fov: 34 }, p: { a: V(-46, 31, 76), b: V(-18, 38, 72), look: V(-14, 32, 0), fov: 52 } };
const DRIFT_CRANE = { l: V(-30, 120, 150), p: V(-30, 130, 160) };
const N_BUBBLES = 28;
/** the crowd's look in this section */
const CROWD_GRADE = { grain: 0.1, halation: 0.4, bloom: 0.55, vignette: 0.45, aberration: 0.5, contrast: 1.12, exposure: 1.15 };
/** read-along placement per shot (fraction of frame height; 16:9 / 9:16) */
const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = {
  ORB: { l: 0.86, p: 0.82 },
  POCKET: { l: 0.15, p: 0.14 },
  CITY: { l: 0.84, p: 0.8 },
  CITY2: { l: 0.84, p: 0.8 },
  TOOL: { l: 0.86, p: 0.84 },
  CHIP: { l: 0.13, p: 0.1 },
  RIPPLE: { l: 0.86, p: 0.84 },
  ONE: { l: 0.86, p: 0.84 },
  DRIFT: { l: 0.86, p: 0.84 },
};

export interface HookCfg {
  id: 'ch1' | 'ch2';
  times: (ctx: SectionCtx) => HookTimes;
  /** the crowd's lit share at full */
  lit: number;
  /** extra ripple origins (crowd coords) after the first */
  rippleOrigins: { x: number; z: number; delay: number }[];
  tally: string;
  news: { app: string; title: string; body: string };
  /** show C's RESOURCES widget, long, in the screen's corner */
  resources: boolean;
  /** ch1: the post-chorus drifts window to window; ch2: one phone, then the beat cuts out */
  drift: boolean;
}

type Shot = 'ORB' | 'POCKET' | 'CITY' | 'CITY2' | 'TOOL' | 'CHIP' | 'RIPPLE' | 'ONE' | 'DRIFT';

function bounds(T: HookTimes, cfg: HookCfg) {
  const p0 = T.post[0];
  const rippleEnd = (p0?.t0 ?? T.l6End + 0.5) - 0.1;
  return {
    pocket: T.l2 - 0.02,
    city: T.l3 - 0.1,
    city2: T.im2 - 0.1,
    tool: T.sable2 - 0.1,
    chip: T.l6 - 0.1,
    ripple: T.just - 0.06,
    one: rippleEnd,
    drift: cfg.drift && p0 ? p0.t1 + DRIFT_AFTER : Infinity,
  };
}
function shotAt(T: HookTimes, cfg: HookCfg, t: number): Shot {
  const b = bounds(T, cfg);
  if (t < b.pocket) return 'ORB';
  if (t < b.city) return 'POCKET';
  if (t < b.city2) return 'CITY';
  if (t < b.tool) return 'CITY2';
  if (t < b.chip) return 'TOOL';
  if (t < b.ripple) return 'CHIP';
  if (t < b.one) return 'RIPPLE';
  if (t < b.drift) return 'ONE';
  return 'DRIFT';
}
const ROOM_SHOTS: Shot[] = ['ORB', 'TOOL', 'CHIP', 'ONE', 'POCKET'];
const CITY_SHOTS: Shot[] = ['CITY', 'CITY2', 'RIPPLE', 'DRIFT'];

interface State {
  T: HookTimes;
  phone: MnPhone;
  orb: MnOrb;
  pocket: Pocket;
  badge: Badge;
  crowd: Crowd;
  bubbles: WindowBubbles;
  /** the windows that pop bubbles in DRIFT (two waves), and those that get HUD ✓ marks in RIPPLE */
  driftWins: WindowRef[];
  markWins: WindowRef[];
  resources: ReturnType<typeof resourceLog> | null;
}
const ST = new WeakMap<SectionCtx, State>();

// ---------------------------------------------------------------- the crowd's taps and lit share
function taps(T: HookTimes, cfg: HookCfg): CrowdTap[] {
  const out: CrowdTap[] = [{ t0: T.just, origin: { x: -60, z: 90 }, speed: RIPPLE_SPEED, share: 1, jitter: 0.25 }];
  for (const o of cfg.rippleOrigins) out.push({ t0: T.just + o.delay, origin: { x: o.x, z: o.z }, speed: RIPPLE_SPEED, share: 1, jitter: 0.3 });
  return out;
}
function litAt(T: HookTimes, cfg: HookCfg, t: number) {
  // the windows light up one by one through "I'm here for you, I'm here for you"
  return lerp(CITY_LIT0, cfg.lit, smooth(seg(t, T.l3 - 0.1, T.l3End)));
}

// ---------------------------------------------------------------- the screens
function drawOrbScreen(c: CanvasRenderingContext2D, t: number, breath: number, hide3d: number) {
  wallpaper(c, { x: 0, y: 0, w: UI.w, h: UI.h }, t, { glow: 0.9, orbAt: [SCREEN_ORB.x / UI.w, SCREEN_ORB.y / UI.h] });
  statusBar(c, UI.w, {});
  drawOrb(c, SCREEN_ORB.x, SCREEN_ORB.y, SCREEN_ORB.r * (1 + 0.04 * breath), { t, breath, halo: 1 });
  c.save();
  c.globalAlpha = hide3d;
  uiText(c, SHARED.assistant, { x: 40, y: SCREEN_ORB.y + SCREEN_ORB.r + 30, w: UI.w - 80, h: 26 }, UI.ink, { id: 'mini/hook/orb-name', maxSize: 22, weight: 650, align: 'center' });
  uiText(c, SHARED.orb.here, { x: 40, y: SCREEN_ORB.y + SCREEN_ORB.r + 62, w: UI.w - 80, h: 20 }, UI.inkDim, { id: 'mini/hook/orb-here', maxSize: 15, weight: 500, align: 'center' });
  c.restore();
}

function drawChipScreen(c: CanvasRenderingContext2D, t: number, T: HookTimes, cfg: HookCfg, st: State) {
  wallpaper(c, { x: 0, y: 0, w: UI.w, h: UI.h }, t, { glow: 0.5, dim: 0.35 });
  statusBar(c, UI.w, {});
  const b: Banner[] = [{ app: cfg.news.app, title: cfg.news.title, body: cfg.news.body, t0: T.l6 - 0.6, icon: 'news' }];
  let y = 58;
  if (st.resources) {
    const w = 170;
    const h = resourcesHeight(w, 9);
    drawResources(c, { x: 12, y, w, h }, t, st.resources, { maxRows: 9 });
    bannerStack(c, 12 + w + 8, y, UI.w - w - 32, b, t);
  } else bannerStack(c, 12, y, UI.w - 24, b, t);
  suggest(c, { x: 0, y: 300, w: UI.w, h: UI.h - 300 - 6 }, { typed: SHARED.chorusChip.label, chip: SHARED.chorusChip.chip }, T.ais, t, {
    label: CHORUS_KIT.fieldLabel,
    tType: T.l6 - 0.05,
    cps: 17,
    id: `mini/${cfg.id}/chip`,
  });
}

function chatMsgs(T: HookTimes, i: number): Msg[] {
  const p = T.post[i];
  if (!p) return [];
  return [
    { from: 'sable', text: SHARED.orb.hi, t0: p.t0 - 30, typing: 0 },
    { from: 'sable', text: SHARED.orb.here, t0: p.t0 + 0.02, typing: 0.7, typeOut: Math.max(0.6, p.you - p.t0 + 0.25) },
  ];
}

// ---------------------------------------------------------------- the section
export function hookSection(cfg: HookCfg): CinemaSection {
  return {
    async setup(ctx) {
      const T = cfg.times(ctx);
      const phone = await MnPhone.create(ctx.cin, {});
      ctx.group.add(phone.group);
      const orb = new MnOrb();
      ctx.group.add(orb.mesh);
      const pocket = new Pocket();
      pocket.group.position.copy(POCKET_AT);
      ctx.group.add(pocket.group);
      const badge = new Badge(ctx.cin.envMap, CHORUS_KIT.badge);
      ctx.group.add(badge.group);
      const crowd = await Crowd.create(ctx.cin, {});
      crowd.group.position.copy(CROWD_AT);
      ctx.group.add(crowd.group);
      const bubbles = new WindowBubbles(SHARED.orb.here, N_BUBBLES);
      ctx.group.add(bubbles.group);
      // windows for the drift's bubbles (facing the drift camera, nearest its path first) and the ripple's ✓ marks
      const portrait = ctx.cin.portrait;
      const dc = DRIFT_CAM[portrait ? 'p' : 'l'];
      const W = (v: THREE.Vector3) => v.clone().add(CROWD_AT);
      const mid = dc.a.clone().lerp(dc.b, 0.5);
      const driftWins = crowd.windows({ lit: cfg.lit, facing: W(mid), near: W(mid.clone().add(V(10, -4, -50))), max: N_BUBBLES, minFloor: 2 });
      const rc = RIPPLE_CAM[portrait ? 'p' : 'l'];
      const markWins = crowd.windows({ lit: cfg.lit, facing: W(rc.a), near: W(V(-40, 20, 40)), max: 90, minFloor: 1 }).filter((_, i) => i % 2 === 0);
      ST.set(ctx, { T, phone, orb, pocket, badge, crowd, bubbles, driftWins, markWins, resources: cfg.resources ? resourceLog(ctx.clock) : null });
    },

    prepare(ctx, t) {
      const st = ST.get(ctx);
      if (!st) return;
      const { T, phone } = st;
      const shot = shotAt(T, cfg, t);
      if (!ROOM_SHOTS.includes(shot)) return;
      const breath = orbBreath(ctx.clock, t);
      if (shot === 'ORB' || shot === 'POCKET' || shot === 'TOOL') {
        const c = chorusState(T, t);
        const hide = shot === 'ORB' ? smooth(seg(c.orb.shrink, 0.7, 1)) : 1;
        phone.screen.draw = (g, tt) => drawOrbScreen(g, tt, breath, hide);
      } else if (shot === 'CHIP') {
        phone.screen.draw = (g, tt) => drawChipScreen(g, tt, T, cfg, st);
      } else {
        const msgs = chatMsgs(T, 0);
        phone.screen.draw = (g, tt) => {
          wallpaper(g, { x: 0, y: 0, w: UI.w, h: UI.h }, tt, { glow: 0.35, dim: 0.6 });
          statusBar(g, UI.w, {});
          chatThread(g, { x: 0, y: 46, w: UI.w, h: UI.h - 46 - 90 }, msgs, tt, { id: `mini/${cfg.id}/chat` });
        };
      }
      phone.prepare(t);
    },

    update(ctx: SectionCtx, sub: SubFrame) {
      const st = ST.get(ctx)!;
      const { T, phone, orb, pocket, badge, crowd, bubbles } = st;
      const cin = ctx.cin;
      const P = cin.portrait;
      const k = P ? 'p' : 'l';
      const t = sub.t;
      const shot = shotAt(T, cfg, sub.frameT);
      const b = bounds(T, cfg);
      const c = chorusState(T, t);
      const breath = orbBreath(ctx.clock, t);
      const kick = ctx.clock.audio.kickP(t, 0.16);
      const inRoom = ROOM_SHOTS.includes(shot);
      const inCity = CITY_SHOTS.includes(shot);
      phone.group.visible = inRoom;
      crowd.group.visible = inCity;
      pocket.group.visible = shot === 'POCKET';
      badge.group.visible = shot === 'TOOL';
      orb.mesh.visible = shot === 'ORB' || shot === 'TOOL';
      bubbles.group.visible = shot === 'DRIFT';
      cin.scene.background = new THREE.Color(0, 0, 0);

      let pos = new THREE.Vector3();
      let tgt = new THREE.Vector3();
      let fov = 30;
      let focus: number | undefined;
      let aperture = 0.02;

      if (shot === 'ORB' || shot === 'TOOL') {
        phone.update(t, { pose: 'held', shake: 0.004 });
        const S = phone.ptToWorld(SCREEN_ORB.x, SCREEN_ORB.y);
        const n = phone.screenNormal();
        const up = phone.screenUp();
        const right = new THREE.Vector3().crossVectors(up, n).normalize();
        // the shrink: radius falls exponentially (it reads as steady), the orb sinks onto the glass
        const s = shot === 'ORB' ? smooth(seg(t, (Number.isFinite(T.mini1) ? T.mini1 : T.sable1End - 0.35) - SHRINK_LEAD, T.l2 + SHRINK_TAIL)) : 0;
        const rSmall = (SCREEN_ORB.r / UI.h) * 1.4369;
        // TOOL: "(mini)" squashes it small for a beat
        const squash = shot === 'TOOL' && Number.isFinite(T.mini2) ? 0.22 * Math.sin(Math.PI * clamp01((t - T.mini2) / 0.55)) * (t > T.mini2 ? 1 : 0) : 0;
        const badgeHit = shot === 'TOOL' ? springKick(t, T.tool + 0.02, 7, 0.28) : 0;
        const R = ORB_BIG.r * Math.pow(rSmall / ORB_BIG.r, s) * (1 - squash) * (1 + 0.035 * badgeHit);
        const kk = lerp(ORB_BIG.k, rSmall * 0.3, s);
        const C = S.clone().addScaledVector(n, kk);
        orb.update({ center: C, radius: R, t, breath, spin: t * 0.25, opacity: 1 - smooth(seg(s, 0.86, 1)), glow: 1 + 0.25 * kick });
        // camera: along the screen's normal, looking down at the orb; a slow push, then out as it shrinks
        const D = ORB_CAM[k] * (shot === 'ORB' ? lerp(0.95, 1.08, smooth(s)) - 0.05 * smooth(seg(t, b.pocket - 2.2, b.pocket)) * (1 - s) : 0.96 - 0.04 * smooth(seg(t, b.tool, b.chip)));
        pos = S.clone().addScaledVector(n, D).addScaledVector(up, -0.15).addScaledVector(right, 0.12);
        tgt = S.clone().addScaledVector(n, kk * 0.5);
        fov = P ? 38 : 28;
        focus = pos.distanceTo(C) - R * 0.6;
        aperture = 0.035;
        // TOOL: the badge flies in and snaps onto the glass on "tool"
        if (shot === 'TOOL') {
          const camDir = pos.clone().sub(C).normalize();
          const cRight = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize().negate();
          const cUp = new THREE.Vector3().crossVectors(cRight, camDir).normalize().negate();
          const d = camDir.clone().multiplyScalar(BADGE.dir.z).addScaledVector(cRight, BADGE.dir.x * (P ? 0.7 : 1)).addScaledVector(cUp, BADGE.dir.y).normalize();
          const home = C.clone().addScaledVector(d, R * 1.005);
          const u = clamp01((t - (T.tool - BADGE.fly)) / BADGE.fly);
          const e = u >= 1 ? 1 : easeOutBack(u, 1.2);
          const from = home.clone().addScaledVector(cRight, R * 2.6).addScaledVector(cUp, R * 1.4).addScaledVector(camDir, R * 1.2);
          badge.group.position.copy(from.clone().lerp(home, Math.min(1, e)));
          badge.group.position.addScaledVector(d, -R * 0.02 * badgeHit);
          const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d);
          const spin = (1 - Math.min(1, e)) * 2.4;
          q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -0.25 + spin)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.0));
          badge.group.quaternion.copy(q);
          badge.group.scale.setScalar(R * BADGE.size * (u > 0 ? 1 : 0.0001) * (1 + 0.08 * badgeHit));
          badge.group.visible = u > 0;
        }
        pos.add(shake(t, 0.006 + 0.03 * c.cue.hook * 0.3 + 0.02 * badgeHit * 0.3, 7));
      } else if (shot === 'POCKET') {
        // the phone drops into the pocket: falls, lands on "pocket", settles
        const tLand = T.pocket + 0.06;
        const u = clamp01((t - b.pocket) / Math.max(0.1, tLand - b.pocket));
        const fall = u * u * (3 - 2 * u) * 0.35 + u * u * 0.65;
        const settle = t > tLand ? -0.06 * Math.exp(-(t - tLand) / 0.12) * Math.cos((t - tLand) * 34) : 0;
        const my = pocket.mouthY(POCKET_X);
        const yRest = my + POCKET_PROUD - 0.734;
        const y = lerp(yRest + POCKET_DROP, yRest, fall) + settle;
        const zc = pocket.surfaceZ(POCKET_X) - GAP / 2;
        const local = V(POCKET_X, y, zc);
        const tilt = (1 - fall) * 0.12;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(POCKET_X, 6.5), tilt));
        phone.update(t, { pose: { pos: local.clone().add(POCKET_AT), quat: q }, hand: 0, room: 0, taps: [tLand] });
        pocket.update({ phoneLocal: local, light: phone.screen.avg.clone().multiplyScalar(1 / Math.max(0.02, Math.max(phone.screen.avg.r, phone.screen.avg.g, phone.screen.avg.b))), lum: 0.9 + 0.3 * breath });
        const C = POCKET_CAM[k];
        const drift = smooth(seg(t, b.pocket, b.city));
        pos = POCKET_AT.clone().add(C.pos).add(V(-0.15 * drift, 0.1 * drift, -0.25 * drift));
        tgt = POCKET_AT.clone().add(C.look);
        fov = C.fov;
        focus = pos.distanceTo(POCKET_AT.clone().add(V(POCKET_X, my, 0)));
        aperture = 0.05;
        pos.add(shake(t, 0.006 + 0.03 * c.cue.pocket, 9));
      } else if (shot === 'CHIP') {
        const L = { chipX: UI.w / 2, chipY: 300 + (UI.h - 306) - 286 + 4 + 5 + 18 };
        const thumb = phone.tapAt(t, [{ x: L.chipX + 20, y: L.chipY, t: T.ais }], { x: 330, y: 760 });
        phone.update(t, { pose: 'held', thumb, taps: [T.ais], shake: 0.004 });
        const F = phone.framing('screen', { fill: CHIP_CAM.fill[k], v: CHIP_CAM.aimY[k] / UI.h, fov: P ? 34 : 26 });
        const u = smooth(seg(t, b.chip, b.ripple));
        const n = phone.screenNormal();
        pos = F.pos.clone().addScaledVector(n, -0.35 * u);
        tgt = F.target;
        fov = F.fov;
        focus = pos.distanceTo(F.target);
        aperture = 0.03;
        pos.add(shake(t, 0.004 + 0.012 * c.cue.tap, 5));
      } else if (shot === 'ONE') {
        const p0 = T.post[0];
        const tEnd = cfg.drift ? b.drift : T.end;
        const beatCut = !cfg.drift && p0 ? smooth(seg(t, p0.t1 + 0.1, T.end - 0.15)) : 0;
        phone.update(t, { pose: 'held', bright: 1 - 0.75 * beatCut, shake: 0.004 });
        const u = smooth(seg(t, b.one, tEnd));
        const F0 = phone.framing('screen', { fill: P ? 0.95 : 1.15, v: 0.78, fov: P ? 34 : 26 });
        const F1 = phone.framing('overShoulder');
        pos = F0.pos.clone().lerp(F1.pos, u * 0.85);
        tgt = F0.target.clone().lerp(F1.target, u * 0.85);
        fov = lerp(F0.fov, F1.fov, u);
        focus = pos.distanceTo(phone.ptToWorld(UI.w / 2, UI.h * 0.78));
        aperture = lerp(0.02, 0.06, u);
      } else if (inCity) {
        const lit = shot === 'CITY' || shot === 'CITY2' ? litAt(T, cfg, t) : cfg.lit;
        const W = (v: THREE.Vector3) => v.clone().add(CROWD_AT);
        if (shot === 'CITY') {
          const C = CITY_CAM[k];
          const u = smooth(seg(t, b.city, b.city2));
          pos = W(C.a.clone().lerp(C.b, u));
          tgt = W(C.look);
          fov = C.fov;
          aperture = 0.0;
        } else if (shot === 'CITY2') {
          const C = CITY2_CAM[k];
          const u = smooth(seg(t, b.city2, b.tool));
          pos = W(C.a.clone().lerp(C.b, u));
          tgt = W(C.look);
          fov = C.fov;
          focus = pos.distanceTo(tgt) * 0.8;
          aperture = 0.25;
        } else if (shot === 'RIPPLE') {
          const C = RIPPLE_CAM[k];
          const u = smooth(seg(t, b.ripple, b.one));
          pos = W(C.a.clone().lerp(C.b, u));
          tgt = W(C.look);
          fov = C.fov;
          aperture = 0.0;
          pos.add(shake(t, 0.25 * c.cue.tap + 0.15, 4));
        } else {
          const C = DRIFT_CAM[k];
          const u = smooth(seg(t, b.drift, T.end));
          const d = smooth(seg(u, 0, 0.62));
          const cr = smooth(seg(u, 0.55, 1));
          pos = W(C.a.clone().lerp(C.b, d)).lerp(W(DRIFT_CRANE[k]), cr);
          tgt = W(C.look.clone().add(V(8 * d, 0, 0))).lerp(W(V(0, 10, -30)), cr);
          fov = lerp(C.fov, C.fov + 8, cr);
          focus = lerp(pos.distanceTo(W(V(-12, 32, 2))), 160, cr);
          aperture = lerp(0.18, 0.0, cr);
          // the bubbles: wave one pops window by window from the first post line's end; wave two all at once on
          // the second "I'm here for you."
          const p1 = T.post[1];
          st.driftWins.forEach((r, i) => {
            const f = crowd.windowFrame(r);
            const t0 = i < N_BUBBLES / 2 ? b.drift + 0.25 + i * 0.32 : (p1 ? p1.t0 : b.drift + 4) + (i - N_BUBBLES / 2) * 0.07;
            const kk = smooth(seg(t, t0, t0 + 0.32)) * (1 - smooth(seg(t, T.end - 1.2, T.end - 0.2)));
            const at = f.center.clone().addScaledVector(f.normal, 0.35).addScaledVector(f.up, f.size.h * 0.5 + 0.9);
            bubbles.update(i, { pos: at, normal: f.normal, right: f.right, up: f.up }, kk, 1.5);
          });
        }
        crowd.update(cin, { t, lit, breath, taps: taps(T, cfg), exposure: 1 });
      }
      cin.shot(pos, tgt, { fov, focus, aperture });
      // crowd.update reads the camera: do it again after the shot so the sky sits on this camera
      if (inCity) {
        const lit = shot === 'CITY' || shot === 'CITY2' ? litAt(T, cfg, t) : cfg.lit;
        crowd.update(cin, { t, lit, breath, taps: taps(T, cfg), exposure: 1 });
      }

      // grade
      const G = cin.grade;
      if (inCity) Object.assign(G, CROWD_GRADE);
      else Object.assign(G, ROOM_GRADE);
      if (shot === 'RIPPLE') G.bloom += 0.15 * c.cue.tap;
      G.bloom += 0.1 * kick;
    },

    hud(ctx, t) {
      const st = ST.get(ctx);
      if (!st) return;
      const { T, crowd } = st;
      const cin = ctx.cin;
      const P = cin.portrait;
      const shot = shotAt(T, cfg, t);
      if (shot !== 'RIPPLE') return;
      // the ✓ marks pop on the windows as they flash, and the tally counts the phones
      const tp = taps(T, cfg);
      const c = cin.hud;
      let n = 0;
      for (const r of st.markWins) {
        const tt = crowd.tapTime(r, tp, cfg.lit);
        if (!(t >= tt)) continue;
        n++;
        const p = cin.project(crowd.windowFrame(r).center);
        if (!p.visible) continue;
        const k = clamp01((t - tt) / 0.18);
        const a = 1 - smooth(seg(t, tt + 0.7, tt + 1.1));
        if (a <= 0) continue;
        const s = (P ? 11 : 10) * (0.6 + 0.4 * easeOutBack(k, 1.8));
        c.save();
        c.globalAlpha = a;
        c.fillStyle = 'rgba(52,199,89,0.9)';
        c.beginPath();
        c.arc(p.x, p.y - 18, s, 0, Math.PI * 2);
        c.fill();
        checkmark(c, p.x, p.y - 18, s * 0.55, k, { color: '#FFFFFF', width: 2.2 });
        c.restore();
      }
      void n;
      // the tally chip at the top
      const k2 = smooth(seg(t, T.just + 0.05, T.just + 0.3));
      if (k2 <= 0) return;
      const total = Number(cfg.tally.replace(/[^0-9]/g, '')) || 1000;
      const frac = clamp01((t - T.just) / Math.max(0.3, st.T.post[0] ? st.T.post[0].t0 - 0.15 - T.just : 1));
      const shown = Math.round(total * (1 - Math.pow(1 - frac, 2.2)));
      const text = CHORUS_KIT.tally(shown.toLocaleString('en-US'));
      const w = P ? 560 : 520;
      const h = P ? 74 : 64;
      const x = cin.W / 2 - w / 2;
      const y = P ? 150 : 72;
      c.save();
      c.globalAlpha = k2;
      c.fillStyle = 'rgba(12,10,18,0.82)';
      c.beginPath();
      c.roundRect(x, y, w, h, h / 2);
      c.fill();
      c.strokeStyle = 'rgba(52,199,89,0.7)';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = MN.chip;
      c.beginPath();
      c.arc(x + h / 2, y + h / 2, h * 0.3, 0, Math.PI * 2);
      c.fill();
      checkmark(c, x + h / 2, y + h / 2, h * 0.16, 1, { color: '#FFFFFF', width: 3 });
      const r = fitText(c, `${SHARED.chorusChip.chip.replace(' ✓', '')} · ${text}`, { x: x + h * 0.95, y, w: w - h * 1.2, h }, { id: `mini/${cfg.id}/tally`, family: 'Inter Tight', weight: 650, maxSize: P ? 30 : 26, minSize: 14, align: 'left', valign: 'middle', maxLines: 1 });
      c.fillStyle = '#F5F5F7';
      drawFitted(c, r);
      c.restore();
    },

    samples: (ctx, t) => {
      const st = ST.get(ctx);
      if (!st) return 8;
      const s = shotAt(st.T, cfg, t);
      return s === 'CITY2' || s === 'DRIFT' ? 12 : 8;
    },
    shutter: 0.5,

    lyrics(ctx, t): LyricLook {
      const st = ST.get(ctx);
      const P = ctx.cin.portrait;
      if (!st) return { ...CHORUS };
      const shot = shotAt(st.T, cfg, t);
      const lp = LYRIC_PLACE[shot];
      return { ...CHORUS, place: P ? lp.p : lp.l, pulse: 0.45, mode: shot === 'ONE' ? 'quiet' : 'full' };
    },
  };
}

void (null as unknown as Cinema);
