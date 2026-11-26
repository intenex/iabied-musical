import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, path } from '../../../kit/anim.ts';
import { MusicBox, icStudio, applyIcEnv, jingleNotes } from '../../../heroes/ic-musicbox.ts';
import { ShelfTag, tagReady } from '../../../heroes/ic-tag.ts';
import { BoxSet, type SetLook } from './intro-set.ts';
import { BokehLights, SparkleBurst } from './intro-sparkle.ts';
import { outroTimes, type OutroTimes } from './outro-time.ts';
import { OUTRO, INTRO, SHARED } from '../copy.ts';
import { IC } from '../palette.ts';
import { layFilmLook } from '../look.ts';

/**
 * OUTRO · 169.79–177.93 · "Wind-down" (builder B). Storyboard: docs/storyboard-05.md (OUTRO).
 * The intro's music box again (heroes/ic-musicbox.ts), the cone figurine still up on its spindle.
 *
 * Shots (chosen by frame time):
 *   A  169.79 → "Ice"           cut from ch3's fogged blue door to the music box under its spot, a
 *                                 cooler, dimmer light; the cone still turning; the key unwinding
 *   B  → "cream" ends + B_HOLD  closer on the cone: on "Ice" its top scoop turns Cherenkov blue (the
 *                                 AI's ice cream, sitting where the ballerina should be), a blue glint
 *                                 on "cream"; the tag on the key now reads GOT: ????     "Ice cream"
 *   C  → "Ice" (2nd) - C_LEAD    a slow push into the blue scoop and its reflection in the mirror; the
 *                                 figurine slows to a stop, the comb plucks on the box's last notes
 *   D  → "cream" ends (177.05)  wide on the box: the lid swings shut over the last "Ice cream", landing on
 *                                 "cream"; the spot sinks to a low glow (END_HOLD)             "Ice cream"
 *   E  → 177.93                  the same shot holds: the end card (SHARED.endCard) on the black above the
 *                                 closed box (`&endhold=0`: the old cut to black, the card on a black frame)
 * Words: copy.ts OUTRO (+ SHARED.endCard). Word times: outro-time.ts. Edit map: ../EDIT.md (Outro).
 */

// ---------------------------------------------------------------- tweakables
/** shot B holds this long after the first "cream" ends */
const B_HOLD = 0.35;
/** shot D starts this long before the second "Ice" */
const D_LEAD = 0.5;
/** the lid starts closing this long before the second "cream" and lands on it */
const LID_CLOSE = 0.55;
/**
 * the spot goes out this long after the lid lands on "cream": a cut to black on the output frame's time (round 3).
 * It was a 0.12 s fade of the lights and the exposure, cut short by the end card's black, so one dimmed frame sat
 * between the lit box and the black (176.933) and read as a blended cut (docs/progress/mv/cuts-audit.md)
 */
const SPOT_CUT = 0.07;
/**
 * THE LAST SHOT HOLDS (sweep 10 round 4; `&endhold=0` shows the before). The lid fell as u^2 over LID_CLOSE, so all
 * of its travel was in the last five frames; the picture cut to black three frames after it landed, while the last
 * "cream" was still sung, and the end card stood on black. Now the lid comes down over the whole of the last
 * "Ice cream" and lands on "cream" as before; the spot does not go out: it sinks to a low glow on the closed box, and
 * the end card rises over that one held image to the last frame. No cut to black.
 *   lidEase   the lid's fall is u^lidEase (2 = the before: a snap at the end; 1 = an even swing)
 *   dimTo     the light and exposure left on the closed box under the end card (0 = black, the before)
 *   dimOver   how long the spot takes to sink there after the lid lands (s)
 *   cardLag   the end card starts rising this long after the lid lands (s; the before: CARD_LAG)
 *   cardRise  how long it takes (s; the before: 0.3)
 *   cardY     where the card's middle stands, as a share of the frame's height (l: 16:9, p: 9:16): on the black above
 *             the closed box, never on it (pink type on the pink lid did not read). The before: the frame's middle
 */
const HOLD_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('endhold');
const END_HOLD = { on: HOLD_Q !== '0', lidEase: 1.35, dimTo: 0.32, dimOver: 0.4, cardLag: 0.06, cardRise: 0.3, cardY: { l: 0.205, p: 0.255 } };
// look-dev: `&endhold=dimTo:0.3,lidEase:1.2`
if (HOLD_Q && HOLD_Q.includes(':'))
  for (const kv of HOLD_Q.split(',')) {
    const [k, v] = kv.split(':');
    const C = END_HOLD as unknown as Record<string, unknown>;
    if (typeof C[k] === 'number') C[k] = Number(v);
  }
/** the light left on the box at t: 1 until the lid has landed, then sinking to END_HOLD.dimTo (the before: a cut to 0) */
const holdLight = (t: number) => 1 - (1 - END_HOLD.dimTo) * smooth(seg(t, T.cream2 + SPOT_CUT, T.cream2 + SPOT_CUT + END_HOLD.dimOver));
/** the figurine's spin: turns/s at the start, stopping at the second "Ice" */
const SPIN0 = 0.42;
/** the cylinder's speed (turns/s): at the start, and its floor as it winds down */
const CYL0 = 0.09;
const CYL1 = 0.035;
/** the key unwinds (turns/s) */
const KEY_RATE = 0.18;
/** the end card fades in this long after the lid lands on "cream" (as the spot goes out) */
const CARD_LAG = 0.1;
/** no credits inside the film (directive 5): the real 3D models (tiger, stork, Neanderthal; CC BY) are credited
 *  on the separate credit screen, recorded in docs/models.md and assets/models.json */
/** the AI scoop's glow (builder A's Scoop glow) and the blue light it throws on the box */
const GLOW = 1.5;
const BLUE_LIGHT = 0.9;
/**
 * The macro's light on the waffle cone (shots B and C; sweep 10). The set's key sits high and the scoops shade the cone, so
 * only the rim reached it: a near-black cone with a hard glint in every pocket. Offsets are metres from the cone
 * (`box.anchor('cone')`). To see the old light: `key: 0, fill: 0, rim: 1`, or `&conelight=0` on the studio URL.
 *  - `key`: a soft warm lamp from the front left, level with the middle of the cone (candela); `fill`: a smaller lamp
 *    beside the lens that reaches into the pockets the camera sees (the bounce off the pink stage)
 *  - `angle`: both lamps' half-angle (rad), soft from the centre to the edge, and `aim` (metres below the anchor, which is
 *    near the cone's rim; 0.11 = the middle of the cone): the lamps cover the waffle from tip to rim and fade out below the
 *    scoops (lit from the front the scoops went flat; at 0.13 only the cone's lower half was lit). Level lamps only graze
 *    the stage under the lyric. `reach`: where the lamps have faded out, short of the lid
 *  - `rim`: the set's rim level in these shots (it was 1: the glints)
 */
const CONE_LIGHT = {
  key: 1.6,
  keyColor: '#FFE7CC',
  keyFrom: [-0.7, -0.11, 0.8],
  fill: 0.45,
  fillColor: '#FFD6CC',
  fillFrom: [0.45, -0.14, 0.95],
  angle: 0.24,
  aim: 0.11,
  reach: 1.7,
  rim: 0.7,
};
/** grade */
const GRADE = { exposure: 0.95, bloom: 0.34, bloomRadius: 0.75, halation: 0.2, vignette: 0.5, grain: 0.045, contrast: 1.07, saturation: 1.02 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E';
interface World {
  blue: THREE.PointLight;
  coneKey: THREE.SpotLight;
  coneFill: THREE.SpotLight;
  box: MusicBox;
  set: BoxSet;
  tag: ShelfTag;
  bokeh: BokehLights;
  glint: SparkleBurst;
}
let W: World;
let T: OutroTimes;
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** look-dev only: `&conelight=0` shows the macro without CONE_LIGHT */
const CONE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('conelight') !== '0';

const starts = () => ({ A: T.t0, B: T.ice1 - 0.06, C: T.cream1End + B_HOLD, D: T.ice2 - D_LEAD, E: T.cream2End });
const ORDER: Shot[] = ['A', 'B', 'C', 'D', 'E'];
function shotAt(t: number): Shot {
  const s = starts();
  let r: Shot = 'A';
  for (const k of ORDER) if (t >= s[k]) r = k;
  return r;
}
const shotStart = (s: Shot) => starts()[s];
const shotEnd = (s: Shot) => {
  const i = ORDER.indexOf(s);
  return i < ORDER.length - 1 ? starts()[ORDER[i + 1]] : T.t1;
};

// ---------------------------------------------------------------- motion
/** spin slows linearly to zero at the second "Ice": turns = integral */
function spinAt(t: number) {
  const a = T.t0;
  const b = T.ice2;
  const x = Math.min(t, b) - a;
  const L = b - a;
  return 3.1 + SPIN0 * (x - (x * x) / (2 * L));
}
/** the cylinder decelerates from CYL0 toward CYL1 */
function cylAngle(t: number) {
  const x = Math.max(0, t - T.t0);
  const tau = 3.5;
  return 1.2 + CYL1 * x + (CYL0 - CYL1) * tau * (1 - Math.exp(-x / tau));
}
function lidAt(t: number) {
  const a = T.cream2 - LID_CLOSE;
  const u = seg(t, a, T.cream2);
  // accelerates shut, a small bounce as it lands
  const shut = END_HOLD.on ? Math.pow(u, END_HOLD.lidEase) : u * u;
  const bounce = t > T.cream2 ? 0.035 * Math.exp(-(t - T.cream2) / 0.05) * Math.abs(Math.sin((t - T.cream2) * 40)) : 0;
  return 1 - shut + bounce;
}
const glowAt = (t: number) => smooth(seg(t, T.ice1 - 0.04, T.ice1 + 0.1)) * GLOW * (0.85 + 0.15 * Math.sin(t * 3.1));
/** the figurine sinks back into the box as the lid comes down (0..1 of the way up) */
const sinkAt = (t: number) => 1 - easeInOutCubic(seg(t, T.ice2 - 0.05, T.cream2 - 0.12));

// ---------------------------------------------------------------- cameras
function fovP(ctx: SectionCtx, l: number, p: number) {
  return ctx.cin.portrait ? p : l;
}
function camera(ctx: SectionCtx, s: Shot, t: number) {
  const cin = ctx.cin;
  const P = cin.portrait;
  const B = W.box;
  const top = B.D.top;
  const cone = V3(0, top + 0.36, B.D.stageZ);
  const a = shotStart(s);
  const u = easeInOutCubic(seg(t, a, shotEnd(s)));
  if (s === 'A') {
    const pos = P ? V3(lerp(1.9, 1.7, u), 2.15, lerp(5.6, 5.1, u)) : V3(lerp(2.3, 2.05, u), lerp(1.9, 1.8, u), lerp(4.3, 3.9, u));
    const tgt = V3(0.1, P ? 1.05 : 1.15, -0.1);
    cin.shot(pos, tgt, { fov: fovP(ctx, 36, 46), focus: pos.distanceTo(V3(0.2, 1.0, 0.2)), aperture: 0.02 });
    return;
  }
  if (s === 'B' || s === 'C') {
    // over the movement case, a little above the stage, pushing slowly in on the cone and the mirror behind it
    const k = s === 'B' ? 0.4 * u : 0.4 + 0.6 * u;
    const pos = P ? V3(lerp(0.5, 0.26, k), top + lerp(0.72, 0.5, k), lerp(1.7, 1.0, k)) : V3(lerp(0.52, 0.24, k), top + lerp(0.66, 0.46, k), lerp(1.36, 0.82, k));
    cin.shot(pos, cone.clone().add(V3(0, lerp(0.0, 0.08, k), 0)), { fov: fovP(ctx, 36, 56), focus: pos.distanceTo(cone), aperture: lerp(0.011, 0.007, k) });
    return;
  }
  // D, E: wide front for the lid closing
  const pos = path([P ? V3(1.1, 2.4, 5.6) : V3(1.2, 2.1, 4.4), P ? V3(0.9, 2.3, 5.9) : V3(1.0, 2.0, 4.7)], seg(t, shotStart('D'), T.t1));
  const tgt = V3(0.05, P ? 1.0 : 1.05, 0);
  cin.shot(pos, tgt, { fov: fovP(ctx, 34, 44), focus: pos.distanceTo(V3(0, 1.0, 0.3)), aperture: 0.016 });
}

function look(s: Shot, dark: boolean): SetLook {
  const out = dark ? 0 : 1;
  const fig = V3(0, 1.35, -0.16);
  const dusk = 0.6;
  if (s === 'A') return { key: 0.9, side: 0.4, rim: 0.9, dusk };
  if (s === 'B' || s === 'C') return { key: 0.55, side: 0.25, rim: CONE_ON ? CONE_LIGHT.rim : 1.0, keyAim: fig, sidePos: V3(1.6, 2.5, 2.6), sideAim: fig, dusk };
  return { key: 0.9 * out, side: 0.4 * out, rim: 0.9 * out, top: 0.2 * out, velvet: 0.5 * out, dusk };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin);
    T = outroTimes(ctx);
    const cin = ctx.cin;
    const env = icStudio(cin.renderer, 'candy');
    const set = new BoxSet(cin.renderer);
    applyIcEnv(set.group, env, 1);
    ctx.group.add(set.group);
    const box = new MusicBox(cin.renderer, { keyWord: INTRO.key, plateText: INTRO.plate, env });
    await box.ready;
    box.setEnv(env, 1);
    ctx.group.add(box.group);
    box.setTune(jingleNotes(ctx.clock, T.t0, T.t1), cylAngle);
    await tagReady();
    const tag = new ShelfTag({ front: { header: OUTRO.tag.header, rows: OUTRO.tag.rows, foot: OUTRO.tag.foot, code: OUTRO.tag.code }, paper: 'pink', hang: 'string', stringLen: 0.9, env });
    ctx.group.add(tag.group);
    const bokeh = new BokehLights(cin.lensUniforms, { n: 140, center: V3(0, 2.6, -9), size: V3(20, 7, 4) });
    bokeh.mainCamera = cin.camera;
    ctx.group.add(bokeh.points);
    const glint = new SparkleBurst(cin.lensUniforms, 60, [IC.cherenkov, '#9FC0FF', '#FFFFFF']);
    glint.mainCamera = cin.camera;
    ctx.group.add(glint.points);
    const blue = new THREE.PointLight(new THREE.Color(IC.cherenkov), 0, 2.2, 1.6);
    ctx.group.add(blue);
    // the macro's own light on the cone (CONE_LIGHT): no shadows, short reach, so the rest of the box keeps the set's light
    const coneKey = new THREE.SpotLight(new THREE.Color(CONE_LIGHT.keyColor), 0, CONE_LIGHT.reach, CONE_LIGHT.angle, 1, 2);
    const coneFill = new THREE.SpotLight(new THREE.Color(CONE_LIGHT.fillColor), 0, CONE_LIGHT.reach, CONE_LIGHT.angle, 1, 2);
    ctx.group.add(coneKey, coneKey.target, coneFill, coneFill.target);
    W = { box, set, tag, bokeh, glint, blue, coneKey, coneFill };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    // the spot is out (the lid has landed): picked on the frame's time, like the shot
    // (END_HOLD: the spot never goes out: the closed box stays, dim, under the end card)
    const dark = !END_HOLD.on && (s === 'D' || s === 'E') && sub.frameT >= T.cream2 + SPOT_CUT;
    const held = END_HOLD.on && (s === 'D' || s === 'E');
    cin.scene.background = new THREE.Color(0x010102);
    const B = W.box;
    W.set.update(t, sub, look(s, dark));
    const spin = spinAt(t);
    B.update(t, {
      key: -KEY_RATE * Math.max(0, Math.min(t, T.ice2) - T.t0),
      lid: lidAt(t),
      cylinder: cylAngle(t),
      cone: sinkAt(t),
      spin,
      detune: 0.35 * smooth(seg(t, T.t0 + 2, T.ice2)),
    });
    B.figurine.update({ spin, glow: glowAt(t), t, rimDir: V3(0.6, 0.45, -0.6) });
    B.group.updateMatrixWorld(true);
    W.blue.position.copy(B.anchor('scoopTop')).add(V3(0, -0.05, 0.06));
    W.blue.intensity = BLUE_LIGHT * (glowAt(t) / GLOW) * sinkAt(t);
    // the cone's soft key and pocket fill, in the macro only (they ride the cone, so they sink with it)
    const coneAt = B.anchor('cone');
    const macro = CONE_ON && (s === 'B' || s === 'C') ? 1 : 0;
    W.coneKey.position.copy(coneAt).add(V3(CONE_LIGHT.keyFrom[0], CONE_LIGHT.keyFrom[1], CONE_LIGHT.keyFrom[2]));
    const aim = coneAt.clone().add(V3(0, -CONE_LIGHT.aim, 0));
    W.coneKey.target.position.copy(aim);
    W.coneFill.target.position.copy(aim);
    W.coneKey.intensity = CONE_LIGHT.key * macro;
    W.coneFill.position.copy(coneAt).add(V3(CONE_LIGHT.fillFrom[0], CONE_LIGHT.fillFrom[1], CONE_LIGHT.fillFrom[2]));
    W.coneFill.intensity = CONE_LIGHT.fill * macro;
    W.tag.pose({ pos: B.keyPivot.localToWorld(V3(0.161, 0.05, 0.25)), scale: 0.3, yaw: Math.PI / 4, swing: 0.02 * Math.sin(t * 1.3), time: t });
    W.glint.update(t, T.cream1, B.anchor('scoopTop'), 0.35, s === 'B' || s === 'C' ? 1 : 0, 0.8);
    W.bokeh.update(t, (dark ? 0 : 1) * 0.7, s === 'A' || s === 'D' ? 22 : 0);
    W.box.group.visible = held || s !== 'E';
    W.set.group.visible = held || s !== 'E';
    W.tag.group.visible = held || s !== 'E';
    camera(ctx, s, t);
    const G = cin.grade;
    Object.assign(G, GRADE);
    // the blue's arrival: a cool flash on "Ice"
    if (t > T.ice1) G.bloom = GRADE.bloom + 0.15 * Math.exp(-(t - T.ice1) / 0.3);
    if (dark) G.exposure = 0;
    // the spot sinks on the frame's time (every sub-frame of a frame gets one level)
    if (held) G.exposure = GRADE.exposure * holdLight(sub.frameT);
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const card0 = T.cream2 + (END_HOLD.on ? END_HOLD.cardLag : CARD_LAG);
    if (t < card0 - 0.02) return;
    // the end card: title and sub, centred, rising in (no credits: they go on the separate credit screen)
    const cy = END_HOLD.on ? cin.H * (P ? END_HOLD.cardY.p : END_HOLD.cardY.l) : cin.cy;
    const a = smooth(seg(t, card0, card0 + (END_HOLD.on ? END_HOLD.cardRise : 0.3)));
    const lift = (1 - a) * 18;
    c.save();
    c.globalAlpha = a;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const ts = P ? 92 : 104;
    c.font = `900 ${ts}px "Big Shoulders Display"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ts * 0.04}px`;
    c.fillStyle = IC.pink;
    c.fillText(SHARED.endCard.title, cin.cx, cy - (P ? 40 : 30) + lift);
    const g = cin.glow;
    g.save();
    g.globalAlpha = a * 0.5;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = c.font;
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ts * 0.04}px`;
    g.fillStyle = IC.pinkDeep;
    g.fillText(SHARED.endCard.title, cin.cx, cy - (P ? 40 : 30) + lift);
    g.restore();
    const ss = P ? 25 : 22;
    c.font = `500 ${ss}px "Martian Mono"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ss * 0.14}px`;
    c.fillStyle = IC.cream;
    const sub = SHARED.endCard.sub;
    if (P) {
      const [l1, l2] = sub.split(' · ');
      c.fillText(l1, cin.cx, cy + 50 + lift);
      c.fillText(l2 ?? '', cin.cx, cy + 86 + lift);
    } else c.fillText(sub, cin.cx, cy + 50 + lift);
    c.restore();
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    void t;
    return { theme: 'night', place: P ? 0.84 : 'low', scale: P ? 1.0 : 1.05 };
  },
};
export default section;
