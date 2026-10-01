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
import { credits } from '../../../kit/models.ts';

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
 *   D  → "cream" ends (177.05)  wide on the box: the lid swings shut, landing on "cream"; the spot
 *                                 goes out; black                                             "Ice cream"
 *   E  → 177.93                  the end card (SHARED.endCard) on black
 * Words: copy.ts OUTRO (+ SHARED.endCard). Word times: outro-time.ts. Edit map: ../EDIT.md (Outro).
 */

// ---------------------------------------------------------------- tweakables
/** shot B holds this long after the first "cream" ends */
const B_HOLD = 0.35;
/** shot D starts this long before the second "Ice" */
const D_LEAD = 0.5;
/** the lid starts closing this long before the second "cream" and lands on it */
const LID_CLOSE = 0.55;
/** the spot fades out over this long after the lid lands */
const SPOT_OUT = 0.12;
/** the figurine's spin: turns/s at the start, stopping at the second "Ice" */
const SPIN0 = 0.42;
/** the cylinder's speed (turns/s): at the start, and its floor as it winds down */
const CYL0 = 0.09;
const CYL1 = 0.035;
/** the key unwinds (turns/s) */
const KEY_RATE = 0.18;
/** the end card fades in this long after the lid lands on "cream" (as the spot goes out), so its credits get ~1 s */
const CARD_LAG = 0.1;
/** the real 3D models in this film (CC BY: each must be credited; the lines come from assets/models.json) */
const MODEL_IDS = ['tiger', 'stork', 'neanderthal'];
/** the AI scoop's glow (builder A's Scoop glow) and the blue light it throws on the box */
const GLOW = 1.5;
const BLUE_LIGHT = 0.9;
/** grade */
const GRADE = { exposure: 0.95, bloom: 0.34, bloomRadius: 0.75, halation: 0.2, vignette: 0.5, grain: 0.045, contrast: 1.07, saturation: 1.02 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E';
interface World {
  blue: THREE.PointLight;
  box: MusicBox;
  set: BoxSet;
  tag: ShelfTag;
  bokeh: BokehLights;
  glint: SparkleBurst;
}
let W: World;
let T: OutroTimes;
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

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
  const shut = u * u;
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

function look(s: Shot, t: number): SetLook {
  const out = 1 - smooth(seg(t, T.cream2, T.cream2 + SPOT_OUT));
  const fig = V3(0, 1.35, -0.16);
  const dusk = 0.6;
  if (s === 'A') return { key: 0.9, side: 0.4, rim: 0.9, dusk };
  if (s === 'B' || s === 'C') return { key: 0.55, side: 0.25, rim: 1.0, keyAim: fig, sidePos: V3(1.6, 2.5, 2.6), sideAim: fig, dusk };
  return { key: 0.9 * out, side: 0.4 * out, rim: 0.9 * out, top: 0.2 * out, velvet: 0.5 * out, dusk };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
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
    W = { box, set, tag, bokeh, glint, blue };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color(0x010102);
    const B = W.box;
    W.set.update(t, sub, look(s, t));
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
    W.tag.pose({ pos: B.keyPivot.localToWorld(V3(0.161, 0.05, 0.25)), scale: 0.3, yaw: Math.PI / 4, swing: 0.02 * Math.sin(t * 1.3), time: t });
    W.glint.update(t, T.cream1, B.anchor('scoopTop'), 0.35, s === 'B' || s === 'C' ? 1 : 0, 0.8);
    W.bokeh.update(t, (s === 'D' ? 1 - smooth(seg(t, T.cream2, T.cream2 + SPOT_OUT)) : 1) * 0.7, s === 'A' || s === 'D' ? 22 : 0);
    W.box.group.visible = s !== 'E';
    W.set.group.visible = s !== 'E';
    W.tag.group.visible = s !== 'E';
    camera(ctx, s, t);
    const G = cin.grade;
    Object.assign(G, GRADE);
    // the blue's arrival: a cool flash on "Ice"
    if (t > T.ice1) G.bloom = GRADE.bloom + 0.15 * Math.exp(-(t - T.ice1) / 0.3);
    if (s === 'D' || s === 'E') G.exposure = GRADE.exposure * (1 - smooth(seg(t, T.cream2 + 0.02, T.cream2 + SPOT_OUT)));
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const card0 = T.cream2 + CARD_LAG;
    if (t < card0 - 0.02) return;
    // the end card: title and sub, centred, rising in; the model credits under them
    const a = smooth(seg(t, card0, card0 + 0.3));
    const lift = (1 - a) * 18;
    c.save();
    c.globalAlpha = a;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const ts = P ? 92 : 104;
    c.font = `900 ${ts}px "Big Shoulders Display"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ts * 0.04}px`;
    c.fillStyle = IC.pink;
    c.fillText(SHARED.endCard.title, cin.cx, cin.cy - (P ? 40 : 30) + lift);
    const g = cin.glow;
    g.save();
    g.globalAlpha = a * 0.5;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = c.font;
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ts * 0.04}px`;
    g.fillStyle = IC.pinkDeep;
    g.fillText(SHARED.endCard.title, cin.cx, cin.cy - (P ? 40 : 30) + lift);
    g.restore();
    const ss = P ? 25 : 22;
    c.font = `500 ${ss}px "Martian Mono"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ss * 0.14}px`;
    c.fillStyle = IC.cream;
    const sub = SHARED.endCard.sub;
    if (P) {
      const [l1, l2] = sub.split(' · ');
      c.fillText(l1, cin.cx, cin.cy + 50 + lift);
      c.fillText(l2 ?? '', cin.cx, cin.cy + 86 + lift);
    } else c.fillText(sub, cin.cx, cin.cy + 50 + lift);
    // the model credits: a small heading, one line per model
    const lines = credits(MODEL_IDS);
    const cs = P ? 19 : 16;
    let y = cin.cy + (P ? 150 : 112) + lift;
    c.font = `600 ${cs}px "Martian Mono"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${cs * 0.12}px`;
    c.fillStyle = 'rgba(255,243,226,0.62)';
    c.fillText(OUTRO.creditsHead, cin.cx, y);
    y += cs * 1.9;
    c.font = `400 ${cs}px "Martian Mono"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    c.fillStyle = 'rgba(255,243,226,0.82)';
    for (const l of lines) {
      c.fillText(l, cin.cx, y);
      y += cs * 1.6;
    }
    c.restore();
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    void t;
    return { theme: 'night', place: P ? 0.84 : 'low', scale: P ? 1.0 : 1.05 };
  },
};
export default section;
