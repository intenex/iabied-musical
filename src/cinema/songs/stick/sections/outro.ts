import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, easeInOutCubic, clamp01, noise1 } from '../../../kit/anim.ts';
import { VOICES } from '../look.ts';
import { SHARED, OUTRO } from '../copy.ts';
import { PS } from '../palette.ts';
import { outroTimes, type OutroTimes } from './outro-time.ts';
import { LatticeShip, SHIP } from '../../../heroes/ps-ship.ts';
// STAND-INS until builder A's ps-shore/ps-codex land (see final-standin.ts)
import { StandinShore, StandinFigure, WATERLINE } from './final-standin.ts';

/**
 * OUTRO · 229.3–242 · only waves (builder D). Storyboard: docs/storyboard-08.md
 * (OUTRO). Book: Ch. 6's parable ("our skeptic waits by the shore, readying his
 * obsidian-bladed sword") and its last page (the big boat on the horizon carried
 * the guns anyway).
 *
 * One continuous shot, keyed to the two spoken lines (outro-time.ts):
 *   A  229.3 → "This time"   out of the final's black: the fire low in its bowl; THE SKEPTIC sits
 *                            beside it in profile, facing the fire, sharpening his obsidian blade
 *                            with slow strokes, calm and dignified; his scroll unfurls
 *                                                             "We'll beat them on the beach."
 *   B  → "mind" + MIND_HOLD  the camera cranes up over his shoulder toward the sea: THE LOOKOUT stands
 *                            at the waterline facing the other way, toward the horizon, where the
 *                            lattice MIND hangs over the paper sea where the ship was; focus racks to
 *                            it on "ship", it brightens on "mind"   "This time, the ship is a mind."
 *   C  → end                 hold; the fire goes out (he faces the dark now too); only the mind's cold
 *                            light on the waves; the end card (SHARED.endCard) over the last waves.
 * Words: copy.ts OUTRO (+ SHARED.endCard, SHARED.cast). Edit map: ../EDIT.md (D block).
 */

// ---------------------------------------------------------------- tweakables
/** A: fade up out of the final's black over this long from the section's start (s) */
const FADE_IN = 1.1;
/** the fire's level through the outro (1 = the full circle) and how it goes out */
const FIRE_LOW = 0.42;
/** C: the fire starts to die this long after "mind" ends, and is out after FIRE_OUT s */
const FIRE_LAG = 1.2;
const FIRE_OUT = 1.8;
/** the sharpening: one stroke every STROKE s (two per bar of the take's 90.2 BPM) */
const STROKE = 1.33;
/** B: the crane starts this long before "This" and lands this long after "time" ends */
const CRANE_LEAD = 1.6;
const CRANE_TAIL = 1.2;
/** B: focus racks to the mind on "ship" over RACK s; the mind brightens on "mind" */
const RACK = 0.7;
const MIND_GLOW = [0.55, 1.35] as const;
const MIND_HOLD = 0.6;
/** C: the end card fades up this long after the fire is out, over CARD_FADE s */
const CARD_LAG = -0.4;
const CARD_FADE = 1.0;
/** the cast (stand-in world: the fire bowl at the origin, the sea toward -z) */
const SKEPTIC_AT = new THREE.Vector3(1.05, 0, 0.15);
const LOOKOUT_AT = new THREE.Vector3(-2.2, 0, WATERLINE + 0.6);
/** where the mind hangs over the sea (builder B's ship at toMind = 1, where the ship was): the brain's
 *  centre and half-length (m), the same as the final's */
const MIND_AT = new THREE.Vector3(14, 26, -230);
const MIND_HALF = 24;
const MIND_SCALE = MIND_HALF / SHIP.brainScale;
/** camera: A close on the skeptic, B high over his shoulder on the sea (16:9 / 9:16) */
const CAM = {
  a: { pos: new THREE.Vector3(2.15, 0.62, 2.1), tgt: new THREE.Vector3(0.75, 0.62, 0.05), fov: 34 },
  aP: { pos: new THREE.Vector3(2.0, 0.7, 2.6), tgt: new THREE.Vector3(0.7, 0.75, 0.0), fov: 46 },
  b: { pos: new THREE.Vector3(3.4, 2.1, 4.6), tgt: new THREE.Vector3(-1.0, 3.2, -40), fov: 36 },
  bP: { pos: new THREE.Vector3(3.0, 2.3, 5.2), tgt: new THREE.Vector3(-0.2, 4.8, -40), fov: 52 },
};
/** lens */
const AP_A = 0.012;
const AP_B = 0.02;
/** grade */
const GRADE = { exposure: 1.0, vignette: 0.55, bloom: 0.4, grain: 0.07 };

// ---------------------------------------------------------------- state
interface World {
  shore: StandinShore;
  skeptic: StandinFigure;
  lookout: StandinFigure;
  mind: LatticeShip;
}
let W: World;
let T: OutroTimes;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const craneK = (t: number) => easeInOutCubic(seg(t, T.this - CRANE_LEAD, T.timeEnd + CRANE_TAIL));
const fireOutK = (t: number) => smooth(seg(t, T.mindEnd + FIRE_LAG, T.mindEnd + FIRE_LAG + FIRE_OUT));
const fireAt = (t: number) => FIRE_LOW * (1 - fireOutK(t));
const mindGlow = (t: number) => {
  const up = smooth(seg(t, T.mind - 0.1, T.mind + MIND_HOLD));
  return lerp(MIND_GLOW[0], MIND_GLOW[1], up) * (1 - 0.25 * smooth(seg(t, T.mindEnd + 2.5, T.end)));
};

function camFor(ctx: SectionCtx, t: number) {
  const P = ctx.cin.portrait;
  const a = P ? CAM.aP : CAM.a;
  const b = P ? CAM.bP : CAM.b;
  const k = craneK(t);
  // A: a slow push on him while he speaks
  const push = smooth(seg(t, T.t0, T.this - CRANE_LEAD)) * 0.25;
  const aPos = a.pos.clone().lerp(a.tgt, push * 0.35);
  const pos = aPos.lerp(b.pos, k);
  // arc the crane up (no straight line)
  pos.y += Math.sin(Math.PI * k) * 0.35;
  const tgt = a.tgt.clone().lerp(b.tgt, k);
  // C: a last slow drift toward the horizon
  const drift = smooth(seg(t, T.mindEnd, T.end)) * 0.4;
  pos.add(V(-0.1, 0.05, -1).multiplyScalar(drift));
  // focus: on him, then the lookout as we rise, then the mind on "ship"
  const dSk = pos.distanceTo(SKEPTIC_AT.clone().add(V(0, 0.6, 0)));
  const dLo = pos.distanceTo(LOOKOUT_AT.clone().add(V(0, 1.2, 0)));
  const dMi = pos.distanceTo(MIND_AT);
  const rack = smooth(seg(t, T.ship - 0.1, T.ship + RACK));
  const focus = lerp(lerp(dSk, dLo, k), dMi, rack);
  return { pos, tgt, fov: lerp(a.fov, b.fov, k), focus, ap: lerp(AP_A, AP_B, k) };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  setup(ctx) {
    T = outroTimes(ctx);
    const env = ctx.cin.envMap;
    const shore = new StandinShore(env);
    ctx.group.add(shore.group);
    const skeptic = new StandinFigure('skeptic', env, 0, 1.75);
    skeptic.group.position.copy(SKEPTIC_AT);
    ctx.group.add(skeptic.group);
    const lookout = new StandinFigure('lookout', env, 1, 1.68);
    lookout.group.position.copy(LOOKOUT_AT);
    ctx.group.add(lookout.group);
    const mind = new LatticeShip(ctx.cin);
    ctx.group.add(mind.group);
    W = { shore, skeptic, lookout, mind };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    W.shore.update(t, { fire: fireAt(t), moon: 0.8 });
    // he faces the fire (toward -x); the stroke is a slow saw of the stone along the blade
    const stroke = ((t - T.t0) / STROKE) % 1;
    W.skeptic.update(t, { sit: true, facing: Math.PI });
    W.skeptic.group.position.y = 0.004 * Math.sin(stroke * Math.PI * 2);
    // she faces the sea and the mind (toward +x in profile)
    W.lookout.update(t, { facing: 0 });
    W.mind.update(t, { toMind: 1, glow: mindGlow(t), pos: MIND_AT.clone().addScaledVector(SHIP.brainCentre, -MIND_SCALE), scale: MIND_SCALE, heading: -0.35, light: 0 });
    const cam = camFor(ctx, t);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    // grade: out of black; a little darker once the fire is out
    cin.grade.exposure = GRADE.exposure * (1 - 0.18 * fireOutK(t));
    cin.grade.vignette = GRADE.vignette;
    cin.grade.bloom = GRADE.bloom;
    cin.grade.grain = GRADE.grain;
    cin.grade.fade = 1 - smooth(seg(t, T.t0, T.t0 + FADE_IN));
    cin.scene.background = new THREE.Color(PS.night).multiplyScalar(0.05);
    void clamp01;
    void noise1;
  },

  shutter: 0.5,

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    W.mind.drawGlow(cin, mindGlow(t) * 0.8);
    // C: the end card, quietly, over the last waves
    const cardT = T.mindEnd + FIRE_LAG + FIRE_OUT + CARD_LAG;
    const ca = smooth(seg(t, cardT, cardT + CARD_FADE));
    if (ca > 0.01) {
      const lift = (1 - ca) * 10;
      c.save();
      c.globalAlpha = ca;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const ts = P ? 84 : 92;
      const cy = cin.cy + (P ? 120 : 40);
      const title = SHARED.endCard.title;
      c.font = `900 ${ts}px "Big Shoulders Display"`;
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ts * 0.05}px`;
      c.fillStyle = PS.amateLight;
      if (P) {
        const [l1, l2] = title.split(' · ');
        c.fillText(l1, cin.cx, cy - 50 + lift);
        c.font = `500 ${Math.round(ts * 0.4)}px "Martian Mono"`;
        c.fillText(l2 ?? '', cin.cx, cy + 14 + lift);
      } else c.fillText(title, cin.cx, cy - 20 + lift);
      const ss = P ? 24 : 21;
      c.font = `500 ${ss}px "Martian Mono"`;
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ss * 0.14}px`;
      c.fillStyle = 'rgba(227,201,149,0.8)';
      const subT = SHARED.endCard.sub;
      const y = cy + (P ? 92 : 56) + lift;
      if (P) {
        const [l1, l2] = subT.split(' · ');
        c.fillText(l1, cin.cx, y);
        c.fillText(l2 ?? '', cin.cx, y + 38);
      } else c.fillText(subT, cin.cx, y);
      c.restore();
    }
    void OUTRO;
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    // A: his calm line, low, by the fire; B: her whisper, high, under the horizon's mind
    if (t < T.this - 0.5) return { ...VOICES, place: P ? 0.84 : 0.86 };
    return { ...VOICES, place: P ? 0.8 : 0.84 };
  },
};
export default section;
