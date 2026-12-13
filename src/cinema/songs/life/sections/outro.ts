import * as THREE from 'three';
import { HALL_U } from '../../../heroes/wl-light.ts';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { LIFE } from '../look.ts';
import { seg, smooth, easeInOutCubic } from '../../../kit/anim.ts';
import { WlFrame, type Framing } from '../../../heroes/wl-frame.ts';
import { Hall, hallWarm, initDawn, hallGrade, dawn } from '../../../heroes/wl-hall.ts';
import { SHARED } from '../copy.ts';
import { eTimes, type ETimes } from './e-time.ts';
import { RACE_DONE } from './final.ts';
import { EndCard, CARD } from './e-card.ts';
import { SunDisc } from './e-sun.ts';
import { labelGrade } from '../../../heroes/wl-label.ts';
import { setVoid } from '../palette.ts';

/**
 * OUTRO · 280.75–291.57 · THE SUN OVER THE SILL (builder E). Storyboard: docs/storyboard-19.md › OUTRO. Brief:
 * docs/book/19-where-theres-life.md (Closing Words: the last word is a task, not a comfort). The narrator whispers
 * "And win." over one soft piano chord that rings to the end. Never dark: full morning, the sun climbing (A's dawn,
 * step 7 on "And").
 * Shots (frame-time windows from E's word times, e-time.ts; the hero is heroes/wl-frame.ts):
 *   O1 sill     280.75 → "win." +   on the whispered "And win.": low before the frame, on the line from its top edge
 *                                  (over the gold IF) to the sun: the disc, glowing through the linen, rises over the
 *                                  frame's top into the window (the sun clears the sill: A's dawn, last step)
 *   O2 needle   → the card          the needle resting in the linen beside the finished gold IF, its gold tail
 *   O3 card     ≈286.4 → 291.57    the end card (SHARED.endCard) on its own label stand in front of the frame, under
 *                                  the cloth's hem (sweep 7; it was propped on the shelf over the lower border): 16:9
 *                                  the last panel whole behind it, 9:16 the IF and the thesis over it; held to the
 *                                  last frame (≥ 4.5 s)
 * Words: copy.ts › SHARED.endCard (order E_OUTRO.card). Edit map: ../EDIT.md › E.
 */

// ---------------------------------------------------------------- tweakables
/** O1 → O2: after the whisper's "win." ends (s) */
export const SILL_AT = 0.35;
/** O1: the camera is fixed on the line to where the sun stands this long after "And" (s): before it the disc is still
 *  behind the frame (glowing through the cloth), after it clear over the top edge */
export const SILL_ALIGN = 0.9;
/** O2 → O3: the card's shot starts this long before the end (s); it must hold ≥ 4.5 s */
export const CARD_HOLD = 5.2;
/** O2: the camera's distance back along the sun line from just over the frame's top above the IF (m), and how far
 *  below the top edge it aims (so the top edge sits a little above the frame's centre) */
export const SILL = { dist: [1.2, 1.5] as [number, number], from: 0.555, to: 0.7, fov: [30, 27] as [number, number] };
/** exposure per shot (× the metered one): the sill is exposed for the window, so the sun and the warm sky read and the
 *  frame stands against them with its linen glowing */
export const EXPOSURE = { sill: 0.3, needle: 0.9, card: 0.8 };
/** how much bloom the sun throws in the sill shot (hallGrade's bloom option). Round 3: 3.2 veiled the window in a milky
 *  haze and swallowed the disc itself (the shot's whole point: the sun clearing the frame's top); 1.2 keeps the glow
 *  and lets the disc, the window's bars and the land outside read */
export const SILL_BLOOM = 1.7;
/** the sky through the window in the sill shot (wl-light uSkyGain): low, so it keeps its colour round the hot disc */
export const SKY_SILL = 0.3;
/** 16:9 sill: the frame's centre this far east of the IF's centre (cloth m), so the sun rises at the left third, clear
 *  of the read-along (centred, high), and the whole thesis stands beside it (round 3: the disc rose into the slip) */
export const SILL_DX = 0.42;
/** the sun through the linen in the outro (× physical): a glow, not a milky cloth */
export const BACK = 0.45;
/** the sun through the linen in the sill shot (exposed for the window, so the cloth may glow more) */
export const BACK_SILL = 1.0;
/** the sunlit air in the sill shot (hall.air): a trace, so the disc reads against the window */
export const AIR_SILL = 0.002;
/** O3: the camera's distance from the card along its face's normal (m; it settles in over the shot's first 1.4 s from
 *  8 cm further), its height above that line, the fov (16:9; 9:16's comes from `PORTRAIT_CARD.w`), and how far the aim
 *  leans from the card toward the IF (0..1), per aspect [16:9, 9:16] */
export const CARD_CAM = { dist: [1.45, 1.1] as [number, number], up: [0.05, 0.03] as [number, number], fov: [35, 38] as [number, number], aim: [0.42, 0.5] as [number, number] };

/** 9:16: the frame's centre and width on the cloth (m) for the IF shots, so its right edge stops before ANYONE */
export const PORTRAIT_X = 0.14;
export const PORTRAIT_W = 0.36;
/** 9:16: the card's shot (cloth x of the frame's centre, the width shown at the card, m): the IF and the thesis whole
 *  over the card (never a word of the thesis cropped) */
export const PORTRAIT_CARD = { x: 0.5, w: 0.72 };
/** 16:9 needle shot (sweep 9, critic #3): the frame's width on the cloth (m) and its centre's offset from the gold IF's
 *  centre (cloth m, + east / up). It was wl-frame's 'needle' macro (0.26 m across): at that scale the stitched people's
 *  outlines are as wide as a hand, their brows and eyes read as sunglasses and their hands as black mitts. At this width
 *  they are stitched at about the 9:16 size, where they read as people; the needle, the IF and its sun stay the subject.
 *  Square-on (`yaw` 0: seen from the west the hill tilted up the frame), the lens's aperture `ap`.
 *  A/B: `--q "&wlnd=w,dx,dy,yaw,ap"` */
export const NEEDLE_L = (() => {
  const d = { w: 0.42, dx: 0.015, dy: -0.015, yaw: 0, ap: 0.0016 };
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('wlnd') : null;
  if (q) {
    const v = q.split(',').map(Number);
    const k = ['w', 'dx', 'dy', 'yaw', 'ap'] as const;
    k.forEach((n, i) => { if (Number.isFinite(v[i])) d[n] = v[i]; });
  }
  return d;
})();
/** the needle shot's slip ("And win."): its centre's x share of the frame per aspect, on the clean linen under the
 *  hill, left of the race's horseman */
export const NEEDLE_SLIP = { x: 0.24, x9: 0.19 };
/** 16:9: the card's shot (cloth x of the frame's centre): the last panel whole, the card on its stand in front */
export const LAND_CARD = { x: 0.74 };
/** the card's own stand (sweep 7, critic-w2 #4: on the tool shelf it stood over the cloth's lower border like a sticker;
 *  wl-frame `cardStand`, its parts `CARD_STAND`): on the floor `ahead` m in front of the shelf, `dx` m right of the IF's
 *  centre per aspect, the card's centre `y` m up (below the cloth's hem and the shelf in both aspects), leaning back
 *  `lean` from upright */
export const STAND = { ahead: 0.22, y: 0.7, lean: THREE.MathUtils.degToRad(16), dx: { land: 0.22, port: 0.26 } };

/**
 * O3's LIGHT (sweep 10 round 8; critic 8 defect 5 and AAA 1: the cut into the last shot halved the light, 16:9 mean
 * luma 155 → 78, so the film's final image was its dimmest since the opening, straight after the sunlit gold IF).
 * The shot was exposed for the card under its own lamp (wl-light GRADE.cardLamp: 2.4 × the hall's light on the card),
 * so the morning round the card fell away: the wall near black, the floor and the oak dull. Now the card's lamp is a
 * touch (`lamp` × the hall's light on the card), so the same meter exposes the shot for the room: the linen as bright
 * as in the needle shot before it, the wall, the oak and the floor in the morning's light, the card still the
 * brightest paper in the frame. `exposure` × the metered one, `back` the sun through the linen.
 * `on: false` (or `--q "&wllast=0"`) = the old light. A/B: `--q "&wllast=lamp,exposure,back"`.
 */
export const CARD_LIGHT = (() => {
  const d = { on: true, lamp: 0.6, exposure: 0.8, back: 0.45 };
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('wllast') : null;
  if (q === '0') d.on = false;
  else if (q) {
    const v = q.split(',').map(Number);
    (['lamp', 'exposure', 'back'] as const).forEach((n, i) => { if (Number.isFinite(v[i])) d[n] = v[i]; });
  }
  return d;
})();

/**
 * O3's TABLE TOP (sweep 10 round 8; critic 8 AAA 1: "the table top a flat pale slab"): the frame's tool shelf is seen
 * from just above its plane against the bright east window, so its waxed oak gave back the window's sheen and read as
 * a grey-white slab, brighter than the linen. In this shot only, the shelf's oak is matt (`rough`) and a shade darker
 * (`alb` × its colour), so it reads as oak with its grain, under the cloth. Every other shot keeps the frame's oak.
 * `on: false` (or `--q "&wlshelf=0"`) = the old shelf. A/B: `--q "&wlshelf=rough,alb"`.
 */
export const SHELF_LOOK = (() => {
  const d = { on: true, rough: 0.85, alb: 0.85 };
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('wlshelf') : null;
  if (q === '0') d.on = false;
  else if (q) {
    const v = q.split(',').map(Number);
    (['rough', 'alb'] as const).forEach((n, i) => { if (Number.isFinite(v[i])) d[n] = v[i]; });
  }
  return d;
})();

/**
 * O3's MORNING (sweep 10 round 8, fifth stretch; critic 8 "the single change that would lift it most"): the last shot
 * looks into the east window, so the boards under the sill and the wall round the window stood in the room's shade
 * while the shot before it is all sunlit linen. In this shot only, the east window's own warm light is stronger on
 * the boards and on everything that faces it (`east` x the dawn's), the sunlit floor behind the camera throws more
 * warm light back onto the wall, the trestle and the card (`bounce` x), the room's fill is `room` x, the sun through
 * the linen `back` x CARD_LIGHT.back, the exposure `exposure` x CARD_LIGHT.exposure. Still: nothing moves.
 * `on: false` (or `--q "&wlsun=0"`) = the picture before. A/B: `--q "&wlsun=east,bounce,room,exposure,back,sun,alt,az"`
 * (`sun` x the sun's colour; `alt`, `az` degrees move the sun's light, 0 = where the dawn has it).
 */
export const SUN_SHAFT = (() => {
  const d = { on: true, east: 3, bounce: 6, room: 1.5, exposure: 1, back: 1, sun: 1, alt: 0, az: 0 };
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('wlsun') : null;
  if (q === '0') d.on = false;
  else if (q) {
    const v = q.split(',').map(Number);
    (['east', 'bounce', 'room', 'exposure', 'back', 'sun', 'alt', 'az'] as const).forEach((n, i) => { if (Number.isFinite(v[i])) d[n] = v[i]; });
  }
  return d;
})();

/** move a target along the panel's width so it sits at cloth x */
function aimAt(frame: WlFrame, target: THREE.Vector3, x: number) {
  const o = frame.cloth(0, 0);
  const r = frame.cloth(1, 0).sub(o).normalize();
  const cur = target.clone().sub(o).dot(r);
  return target.clone().addScaledVector(r, x - cur);
}
/** the vertical fov (deg) that shows `width` m across at `dist` m, for an aspect W/H */
function fovForWidth(width: number, dist: number, aspect: number) {
  const h = 2 * Math.atan(width / 2 / dist);
  return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(h / 2) / aspect));
}

interface St {
  T: ETimes;
  frame: WlFrame;
  hall: Hall;
  card: EndCard;
  disc: SunDisc;
}
const ST = new WeakMap<SectionCtx, St>();

type Shot = 'sill' | 'needle' | 'card';
function shotAt(T: ETimes, ft: number): Shot {
  if (ft < T.win9End + SILL_AT) return 'sill';
  if (ft < T.end - CARD_HOLD) return 'needle';
  return 'card';
}
function shotStart(T: ETimes, s: Shot) {
  return { sill: T.outroStart, needle: T.win9End + SILL_AT, card: T.end - CARD_HOLD }[s];
}

const section: CinemaSection = {
  async setup(ctx) {
    const T = eTimes(ctx);
    initDawn(ctx.clock);
    const hall = new Hall();
    ctx.group.add(hall.group);
    const frame = await WlFrame.create(ctx.cin);
    ctx.group.add(frame.group);
    const card = await EndCard.create(SHARED.endCard);
    const stand = frame.cardStand({ x: frame.ifLocalX() + (ctx.cin.portrait ? STAND.dx.port : STAND.dx.land), y: STAND.y, lean: STAND.lean, ahead: STAND.ahead, w: CARD.w, h: CARD.h, thick: CARD.thick });
    card.setPose(stand.pos, stand.quat);
    ctx.group.add(card.group);
    const disc = new SunDisc();
    ctx.group.add(disc.mesh);
    ST.set(ctx, { T, frame, hall, card, disc });
    await hallWarm(ctx);
  },
  update(ctx, sub: SubFrame) {
    setVoid(ctx.cin); // frame order: the void by name (palette VOID)
    const st = ST.get(ctx);
    if (!st) return;
    const { T, frame, hall, card, disc } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const u = t - shotStart(T, shot);
    hall.update(t, cin);
    // the sunlit air would veil the gold IF and the card: almost none here
    hall.air = shot === 'sill' ? AIR_SILL : 0.002;
    if (shot === 'sill') HALL_U.uSkyGain.value = SKY_SILL;
    // the last shot's morning (SUN_SHAFT): after hall.update, which writes the dawn into the hall's light every sub-frame
    const morn = shot === 'card' && CARD_LIGHT.on && SUN_SHAFT.on ? SUN_SHAFT : null;
    if (morn) {
      HALL_U.uEastCol.value.multiplyScalar(morn.east);
      HALL_U.uBounceCol.value.multiplyScalar(morn.bounce);
      HALL_U.uRoomCol.value.multiplyScalar(morn.room);
      HALL_U.uSunCol.value.multiplyScalar(morn.sun);
      if (morn.alt || morn.az) {
        const al = THREE.MathUtils.degToRad(morn.alt || THREE.MathUtils.radToDeg(dawn(t).alt));
        const az = THREE.MathUtils.degToRad(morn.az || THREE.MathUtils.radToDeg(dawn(t).az));
        HALL_U.uSunDir.value.set(Math.cos(al) * Math.cos(az), Math.sin(al), Math.cos(al) * Math.sin(az));
      }
    }
    // the panel as the final left it: everything stitched but IT (only ever ink), the needle back in the linen
    frame.update(sub.frameT, {
      stitch: { race: RACE_DONE, if: 1, thesis: 1, sun: 1, rest: 1, people: 1 },
      needle: { mode: 'parked' },
      bloom: 1,
      glint: 0.4,
      back: shot === 'sill' ? BACK_SILL : shot === 'card' && CARD_LIGHT.on ? CARD_LIGHT.back * (morn ? morn.back : 1) : BACK,
    });
    frame.shelfLook(shot === 'card' && SHELF_LOOK.on ? SHELF_LOOK : undefined);
    const nrm = frame.normal();
    let f: Framing;
    let ap = 0.003;
    let meter: { p: THREE.Vector3; n: THREE.Vector3; k?: number } | undefined;
    switch (shot) {
      case 'needle': {
        let a = frame.framing('needle', P);
        if (!P) {
          // the IF, its sun, the people on the hill and the needle, the people at about their 9:16 size
          const B = frame.plan.anchors.ifBox;
          const tg = frame.cloth(B.x + B.w / 2 + NEEDLE_L.dx, B.y + B.h / 2 + NEEDLE_L.dy);
          const fov = 30;
          const hHalf = Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * (16 / 9));
          // seen `yaw`° from the west, as the film's cloth shots are: the IF near and sharp, the thesis receding soft
          const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), nrm).normalize();
          const yw = THREE.MathUtils.degToRad(NEEDLE_L.yaw);
          const dir = nrm.clone().multiplyScalar(Math.cos(yw)).addScaledVector(right, -Math.sin(yw));
          const pos = tg.clone().addScaledVector(dir, NEEDLE_L.w / 2 / Math.tan(hHalf)).add(new THREE.Vector3(0, 0.01, 0));
          a = { pos, target: tg, fov, focus: pos.distanceTo(tg) };
        }
        // a slow push in of 2 cm (of the distance) over the shot's first 3 s
        const back = P ? 0.03 : 0.03 * (NEEDLE_L.w / 0.26);
        const pushDir = a.target.clone().sub(a.pos).normalize().negate();
        f = { ...a, pos: a.pos.clone().addScaledVector(pushDir, back - (2 / 3) * back * smooth(seg(u, 0, 3))) };
        f.focus = f.pos.distanceTo(frame.anchor('needle'));
        ap = P ? 0.0016 : NEEDLE_L.ap;
        meter = { p: frame.anchor('needle'), n: nrm };
        break;
      }
      case 'sill': {
        // (9:16: re-aimed below so the frame's right edge stops before the thesis)
        // on the line from just over the frame's top edge (above the IF) to the sun as it stands at the shot's middle:
        // the disc rises from behind the frame into the window, over the gold IF
        const B = frame.plan.anchors.ifBox;
        // the eye's line to the sun crosses the frame's plane at cloth y `oy`: first behind the top stretcher (0.52–0.61),
        // then, as the camera cranes up on the whisper, clear above it: the sun rises over the frame
        const oy = SILL.from + (SILL.to - SILL.from) * smooth(seg(t, T.and9, T.win9End));
        const over = frame.cloth(B.x + B.w * 0.5, oy);
        const aimAtY = frame.cloth(B.x + B.w * 0.5, 0.62);
        const dMid = dawn(t).sunDir;
        void SILL_ALIGN;
        const dist = (P ? SILL.dist[1] : SILL.dist[0]) - 0.08 * smooth(seg(u, 0, 3));
        const pos = over.clone().addScaledVector(dMid, -dist);
        // aim between the IF and the sun's line, so the IF sits low and the disc rises above the frame's top
        let target = aimAtY.clone().addScaledVector(dMid, 0.6).lerp(frame.anchor('if'), 0.5);
        let fov = SILL.fov[0];
        if (P) {
          target = aimAt(frame, target, PORTRAIT_X);
          fov = fovForWidth(PORTRAIT_W, pos.distanceTo(frame.anchor('if')), 9 / 16);
        } else target = aimAt(frame, target, B.x + B.w * 0.5 + SILL_DX);
        f = { pos, target, fov, focus: pos.distanceTo(frame.anchor('if')) };
        ap = 0.0025;
        meter = { p: frame.anchor('if'), n: nrm };
        break;
      }
      case 'card': {
        // the end card on its stand in front of the frame, the gold IF and the needle above it, the sun in the window
        const cp = card.face(0.5, 0.5);
        const cn = card.normal();
        const k = easeInOutCubic(seg(u, 0, 1.4));
        const a = P ? 1 : 0;
        const d = CARD_CAM.dist[a] + 0.08 * (1 - k);
        const pos = cp.clone().addScaledVector(cn, d).add(new THREE.Vector3(0, CARD_CAM.up[a], 0));
        let target = cp.clone().lerp(frame.anchor('if'), CARD_CAM.aim[a]);
        let fov = CARD_CAM.fov[0];
        if (P) {
          target = aimAt(frame, target, PORTRAIT_CARD.x);
          fov = fovForWidth(PORTRAIT_CARD.w, pos.distanceTo(cp), 9 / 16);
        } else {
          // 16:9: the last panel whole (the IF, the thesis, the race) with its card on the stand in front
          target = aimAt(frame, target, LAND_CARD.x);
        }
        f = { pos, target, fov, focus: pos.distanceTo(cp) };
        ap = 0.0018;
        meter = { p: cp, n: cn, k: 1 } as typeof meter;
        break;
      }
    }
    cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: ap });
    // detail levels for the eye (the frame's work sits outside the hall; the hall's own works too)
    frame.work.autoDetail(cin.camera.position);
    hall.lod(cin.camera.position);
    disc.update(cin.camera.position, shot === 'sill' ? 1 : 0.5);
    const last = shot === 'card' && CARD_LIGHT.on;
    hallGrade(cin, t, { ...(meter ? { meter } : {}), exposure: last ? CARD_LIGHT.exposure * (morn ? morn.exposure : 1) : EXPOSURE[shot], bloom: shot === 'sill' ? SILL_BLOOM : 1, ...(last ? { cardLamp: { k: CARD_LIGHT.lamp } } : {}) });
    cin.grade.contrast = Math.max(cin.grade.contrast, 1.08);
    // the card is read: no bloom veil over its ink
    if (shot === 'card') labelGrade(cin);
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    if (!st) return { ...LIFE };
    const shot = shotAt(st.T, t);
    // the needle shot: the whispered slip on the clean linen under the hill, left of the race's horseman (sweep 9: it
    // sat on the people's legs, 9:16 on the horse)
    if (shot === 'needle') return { ...LIFE, place: 'low', x: ctx.cin.portrait ? NEEDLE_SLIP.x9 : NEEDLE_SLIP.x };
    return { ...LIFE, place: shot === 'sill' ? 'high' : 'low' };
  },
};
export default section;
