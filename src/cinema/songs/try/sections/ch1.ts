import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, noise1, hit, easeInOutCubic } from '../../../kit/anim.ts';
import { chorusTimes, chorusState, drawZineCaption, Copier, type ChorusTimes } from '../../../heroes/ft-chorus.ts';
import { CHORUS } from '../look.ts';
import { SHARED, CH1 } from '../copy.ts';
import { ChorusSet, PLACE } from './ch1-set.ts';

/**
 * CH1 · 35.7–56.6 · THE COPIER, THE HOOK, NO REWIND, THE COPIES, NOBODY (builder B).
 * "It's gotta work on the first try! (First try!) / No second shot, no
 * do-overs, no rewind! / You can test it all you want, it only counts on the
 * other side / First try! (First try!) / Nobody gets a second try! ×3"
 * Storyboard: docs/storyboard-13.md (CH1). Book: Ch. 10, the opening (before
 * and after; "on the first try"; one shot at the clever scheme for two shots).
 * Kit: heroes/ft-chorus.ts (E reuses it in the final). Set: ch1-set.ts.
 *
 * Shots (chosen by frame time):
 *   S1 SCAN   start → "first"          under the left copier's glass: the notebook page face down, the light bar
 *                                      sweeping under it, green and white
 *   S2 HOOK   "first" → "No"           the copy, now a zine page right of the line: FIRST on "first", TRY! on
 *                                      "try!", letters cut from different faces; on "(First try!)" a copy of the
 *                                      copy slides in
 *   S3 TAPE   "No" → "You"             the cassette deck: the SECOND-CHANCE PLAN sticker slaps on on "second"
 *                                      (its own TRY 1 OF 1); push into the REW key under its gaffer tape, NO REWIND;
 *                                      it strains on "rewind!"; the book's joke as a typed caption
 *   S4 PILE   "You" → "First"          truck along the desk: the left copier spits copies onto the pile
 *                                      (COPIES: ∞), the camera crosses the red line on "counts on the other
 *                                      side" to the right copier with its single sheet (COPIES: 1)
 *   S5 GANG   "First" → end            the zine page again: FIRST TRY! slams a second time, then three NOBODY
 *                                      stamps, each bigger, the camera pulling back each time to show both
 *                                      counters (TRIES ticking, TRY 1 OF 1 still); the caption once
 * Words: copy.ts CH1 and CHORUS_KIT (+ SHARED.copier, SHARED.tries). Edit map: ../EDIT.md (B · CH1 + CH2).
 */

/** a scalar handheld jitter (two octaves of noise), amplitude in metres or radians */
const jit = (t: number, amp: number, seed = 0) => (noise1(t * 1.3, seed) + 0.5 * noise1(t * 3.1, seed + 1)) * amp;

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** the left TRIES counter at ch1's downbeat (v1 spun it to 4,000) */
const LEFT_BASE = 4012;
/** copies already on the pile when ch1 starts */
const PILE_BASE = 30;
/** NOBODY stamp widths (m) on the zine page, one per tag: each bigger */
const STAMPS = [0.1, 0.13, 0.18];
/** S1: under the glass, looking up at the page (a → b drift with the bar); 16:9 / 9:16 */
const S1_CAM = { l: { dist: 0.26, fov: 56, roll: 0, drift: 0.015, tilt: 0.012 }, p: { dist: 0.3, fov: 62, roll: 0, drift: 0.015, tilt: 0.012 } };
/** S2: over the zine page (a → b creep), kicked by each letter */
const S2_CAM = { l: { a: V(0.3, 0.36, 0.62), b: V(0.31, 0.3, 0.55), tgt: V(0.3, 0, 0.26), fov: 34 }, p: { a: V(0.3, 0.5, 0.62), b: V(0.31, 0.44, 0.56), tgt: V(0.3, 0, 0.28), fov: 46 } };
/** S3: the deck: wide on its front for the sticker, then a push into the taped REW key */
const S3_CAM = { l: { wide: V(0.08, 0.2, 0.42), close: V(0.07, 0.14, 0.17), fov: 30 }, p: { wide: V(0.06, 0.24, 0.5), close: V(0.05, 0.16, 0.2), fov: 44 } };
/** S3: the push starts on "do-overs" and lands just before "rewind!" */
const S3_PUSH_LEAD = 0.05;
/** S4: truck along the desk from the pile to the right copier (x from → to); height, distance, look height */
const S4_CAM = { l: { x0: -1.0, x1: 0.42, y: 0.66, z: 0.9, ty: 0.2, tz: -0.12, fov: 38, lcd: V(-0.02, 0.16, 0.2), lcdFov: 30 }, p: { x0: -0.95, x1: 0.5, y: 0.8, z: 1.1, ty: 0.2, tz: -0.12, fov: 56, lcd: V(-0.02, 0.2, 0.26), lcdFov: 44 } };
/** S4: the push into the right copier's COPIES: 1 starts on "other" and lands by the line's end */
const S4_PUSH = { from: -0.1, to: 0.35 };
/** S5: on the zine page: close, then a pull-back per stamp (distance multipliers) */
const S5_CAM = { l: { off: V(0.04, 0.24, 0.24), fov: 32, pulls: [1, 1.12, 1.28, 1.45] }, p: { off: V(0.03, 0.36, 0.28), fov: 46, pulls: [1, 1.1, 1.24, 1.4] } };
/** S5: where the camera aims on the zine page (u, v in −0.5..0.5): the AFTER column, where the stamps land */
const S5_AIM = { u: 0.16, v: 0.0 };
/** where the read-along sits per shot (fraction of the frame height; 16:9 / 9:16) */
const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = {
  S1: { l: 0.82, p: 0.8 },
  S2: { l: 0.16, p: 0.14 },
  S3: { l: 0.15, p: 0.13 },
  S4: { l: 0.84, p: 0.82 },
  S5: { l: 0.15, p: 0.13 },
};

// ---------------------------------------------------------------- shots
type Shot = 'S1' | 'S2' | 'S3' | 'S4' | 'S5';
function shotAt(T: ChorusTimes, t: number): Shot {
  if (t < T.first1 - 0.06) return 'S1';
  if (t < T.l2 - 0.08) return 'S2';
  if (t < T.l3 - 0.08) return 'S3';
  if (t < T.ft - 0.08) return 'S4';
  return 'S5';
}

interface State {
  S: ChorusSet;
  T: ChorusTimes;
}
let st: State | null = null;

function setup(ctx: SectionCtx) {
  return (async () => {
    const S = await ChorusSet.create(ctx.cin, { seed: 1, pileBase: PILE_BASE, stamps: STAMPS });
    ctx.group.add(S.root);
    st = { S, T: chorusTimes(ctx, 'ch1') };
  })();
}

function update(ctx: SectionCtx, sub: SubFrame) {
  if (!st) return;
  const { S, T } = st;
  const { cin } = ctx;
  const t = sub.t;
  const shot = shotAt(T, sub.frameT);
  const P = cin.portrait ? 'p' : 'l';
  const c = chorusState(T, t, { leftBase: LEFT_BASE });

  // ---- the props (every shot poses everything; visibility by shot)
  S.interior.visible = shot === 'S1';
  S.scanPage.group.visible = shot === 'S1';
  S.scanPage.update({ t, scan: shot === 'S1' ? c.scan : undefined, scanGlow: 0.55 });
  S.copierL.update({ t, scan: shot === 'S1' ? c.scan : -1, lid: shot === 'S1' ? 1 : 0, glass: shot === 'S1' ? 0.12 : 0.82, lcd: SHARED.copier.left, lcdOn: 1, start: hit(t, T.l1, 0.4), out: 0 });
  S.copierR.update({ t, lid: 0, lcd: SHARED.copier.right, lcdOn: 0.6 + 0.4 * (Math.sin(t * 6) > 0 ? 1 : 0) });
  // the hook slams on "first try!"; in S5 the same letters jump and slam again on the later "First try!"
  S.hook.update({ t, at: shot === 'S5' ? c.hookFt : c.hook });
  S.hookFt.group.visible = false;
  S.zine.update({ t });
  // the echo: a copy of the copy slides in over the lower right on "(First try!)"
  const echoIn = c.echoCopy;
  const zp = S.zineWorld(0.32, 0.25, 0.0025);
  S.echoSheet.group.position.set(zp.x + (1 - echoIn) * 0.35, zp.y, zp.z + 0.02);
  S.echoSheet.group.rotation.y = 0.14 - 0.1 * echoIn;
  S.echoSheet.update({ t, show: echoIn > 0.001 && shot === 'S2' ? 1 : 0 });
  S.deck.update({ t, play: 1, rewind: c.rewind, sticker: c.sticker });
  S.pile.update({ count: PILE_BASE + c.copies, from: S.copierL.slotWorld() });
  S.counterL.update(c.left);
  S.counterR.update(1);
  // stamps: each tag's NOBODY slams on its "Nobody"
  S.marks.forEach((m, i) => m.update({ t, at: c.stamps[i] ?? Infinity }));
  const cur = c.stamps.reduce((k, x, i) => (t >= x - 0.4 ? i : k), 0);
  const mk = S.marks[cur];
  if (mk) {
    S.stamper.group.position.copy(mk.mesh.position);
    S.stamper.group.rotation.y = mk.mesh.rotation.y;
    S.stamper.group.scale.setScalar(STAMPS[cur] / STAMPS[0]);
  }
  S.stamper.update({ t, at: c.stamps[cur] ?? Infinity });

  // ---- camera + grade per shot
  const G = cin.grade;
  G.grain = 0.1;
  G.vignette = 0.45;
  if (shot === 'S1') {
    // straight up through the glass at the face-down page (a slight tilt keeps lookAt well defined); drifting
    // along with the bar; rolled 90° in 9:16 so the page's long side runs up the frame
    const C = S1_CAM[P];
    const u = smooth(seg(t, T.start, T.first1));
    const g = S.copierL.glassWorld(0.5, 0.5);
    const pos = V(g.x, g.y - C.dist, g.z + C.tilt - C.drift + 2 * C.drift * u);
    cin.shot(pos, g, { fov: C.fov, focus: C.dist, aperture: 0.0015, roll: C.roll + jit(t, 0.004, 21) });
    cin.scene.background = new THREE.Color('#020403');
    G.bloom = 0.9;
    G.contrast = 1.15;
    G.exposure = 1.1;
    S.lamp.intensity = 0;
    S.copierFill.intensity = 0;
  } else {
    cin.scene.background = new THREE.Color('#050505');
    S.lamp.intensity = 7;
    S.copierFill.intensity = 0.8;
    G.contrast = 1.22;
    G.saturation = 0.85;
    G.lift = [-0.01, -0.01, -0.008];
    G.bloom = 0.35;
  }
  if (shot === 'S2') {
    const C = S2_CAM[P];
    const u = smooth(seg(t, T.first1 - 0.1, T.l2));
    const pos = C.a.clone().lerp(C.b, u);
    const kick = S.hook.impact(t, c.hook) * 0.006 + c.cue.echo * 0.004;
    pos.y -= kick;
    pos.x += jit(t, 0.002 + kick * 0.5, 3);
    cin.shot(pos, C.tgt, { fov: C.fov, focus: pos.distanceTo(C.tgt), aperture: 0.0025, roll: jit(t + 4, 0.004, 7) });
  } else if (shot === 'S3') {
    const C = S3_CAM[P];
    const rew = S.deck.anchor('rew');
    const win = S.deck.anchor('window');
    const u = easeInOutCubic(seg(t, T.doovers + S3_PUSH_LEAD, T.rewind - 0.05));
    const tgt = win.clone().lerp(rew, u);
    const pos = PLACE.deck.clone().add(C.wide.clone().lerp(C.close, u));
    pos.x += jit(t, 0.001 + 0.003 * c.cue.rewind, 5);
    pos.y += jit(t + 2, 0.001 + 0.003 * c.cue.rewind + 0.003 * c.cue.second, 9);
    cin.shot(pos, tgt, { fov: C.fov, focus: pos.distanceTo(tgt), aperture: 0.0015 });
  } else if (shot === 'S4') {
    const C = S4_CAM[P];
    const u = easeInOutCubic(seg(t, T.l3 - 0.1, T.other));
    const x = lerp(C.x0, C.x1, u);
    const pos = V(x, C.y, C.z);
    const tgt = V(x + 0.06, C.ty, C.tz);
    // then push into the right copier's display: COPIES: 1
    const k = easeInOutCubic(seg(t, T.other + S4_PUSH.from, T.side + S4_PUSH.to));
    const lcd = S.copierR.lcdWorld();
    pos.lerp(lcd.clone().add(C.lcd), k);
    tgt.lerp(lcd, k);
    pos.y += jit(t, 0.002, 11) + 0.003 * c.cue.beat * (1 - k);
    cin.shot(pos, tgt, { fov: lerp(C.fov, C.lcdFov, k), focus: pos.distanceTo(tgt), aperture: 0.003 });
  } else if (shot === 'S5') {
    const C = S5_CAM[P];
    const nIdx = c.stamps.filter((x) => t >= x).length; // pull back after each stamp
    const pullT = c.stamps[nIdx - 1] ?? T.ft;
    const k0 = C.pulls[Math.max(0, nIdx - 1)] ?? 1;
    const k1 = C.pulls[nIdx] ?? k0;
    const k = nIdx === 0 ? 1 : lerp(k0, k1, smooth(seg(t, pullT + 0.15, pullT + 0.9)));
    const center = S.zineWorld(S5_AIM.u, S5_AIM.v);
    const pos = center.clone().add(C.off.clone().multiplyScalar(k));
    const kick = c.cue.nobody * 0.012 + c.cue.first * 0.004;
    pos.y -= kick;
    pos.x += jit(t, 0.002 + kick * 0.4, 13);
    cin.shot(pos, center, { fov: C.fov, focus: pos.distanceTo(center), aperture: 0.0025, roll: jit(t + 1, 0.006 * c.cue.nobody, 17) });
    G.flash = 0.25 * c.cue.nobody;
    G.flashColor = [1, 0.2, 0.15];
  }
}

function hud(ctx: SectionCtx, t: number) {
  if (!st) return;
  const { T } = st;
  const { cin } = ctx;
  const shot = shotAt(T, t);
  if (shot === 'S3') {
    const a = smooth(seg(t, T.shot, T.shot + 0.3)) * (1 - smooth(seg(t, T.l2End + 0.1, T.l2End + 0.3)));
    drawZineCaption(cin, CH1.tapeCap, { id: 'try/ch1/tape-cap', y: cin.portrait ? 0.84 : 0.85, a });
  }
  if (shot === 'S4') {
    const a = smooth(seg(t, T.counts - 0.2, T.counts + 0.1));
    drawZineCaption(cin, CH1.pileCap, { id: 'try/ch1/pile-cap', y: cin.portrait ? 0.16 : 0.16, a });
  }
  if (shot === 'S5') {
    const g0 = T.tags[0]?.nobody ?? Infinity;
    const g1 = T.tags[1]?.nobody ?? Infinity;
    const a = smooth(seg(t, g0 + 0.25, g0 + 0.55)) * (1 - smooth(seg(t, g1 - 0.2, g1)));
    drawZineCaption(cin, CH1.nobodyCap, { id: 'try/ch1/nobody-cap', y: cin.portrait ? 0.86 : 0.86, a });
  }
}

function lyrics(ctx: SectionCtx, t: number): LyricLook {
  const T = st?.T;
  const shot = T ? shotAt(T, t) : 'S1';
  const pl = LYRIC_PLACE[shot][ctx.cin.portrait ? 'p' : 'l'];
  return { ...CHORUS, place: pl, pulse: ctx.clock.audio.kickP(t, 0.12) };
}

const section: CinemaSection = {
  setup,
  update,
  hud,
  lyrics,
  shutter: (ctx, t) => {
    const T = st?.T;
    return T && shotAt(T, t) === 'S5' ? 0.3 : 0.45;
  },
};
export default section;
void Copier;
