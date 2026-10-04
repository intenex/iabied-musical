import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, noise1, hit, easeInOutCubic } from '../../../kit/anim.ts';
import { chorusTimes, chorusState, drawZineCaption, type ChorusTimes, type ZineMarks } from '../../../heroes/ft-chorus.ts';
import { CHORUS } from '../look.ts';
import { SHARED } from '../copy.ts';
import { ChorusSet, PLACE } from './ch1-set.ts';

/**
 * THE CHORUS SHOTS (builder B): ch1.ts and ch2.ts are both `chorusSection(cfg)`; the shots, cameras and lyric
 * places live here and are shared, the per-chorus differences (counter, pile, stamps, captions, the probe cards)
 * are the cfg set at the top of each section file. Shots (chosen by frame time):
 *   S1 SCAN   start → "first"       under the left copier's glass: the page face down, the light bar sweeping it
 *   S2 HOOK   "first" → "No"        the copy as a zine page right of the line: FIRST on "first", TRY! on "try!";
 *                                   on "(First try!)" a copy of the copy slides in
 *   S3 TAPE   "No" → "You"          the deck: the SECOND-CHANCE PLAN sticker on "second"; push into the taped REW
 *                                   key on "do-overs"; it strains on "rewind!"; the caption
 *   S4 PILE   "You" → "First"       truck along the desk past the pile (COPIES: ∞), across the red line, push
 *                                   into the right copier's COPIES: 1 on "other side"
 *   S5 GANG   "First" → end         the zine page: the hook slams again; a NOBODY stamp on each "Nobody"
 */

/** a scalar handheld jitter (two octaves of noise), amplitude in metres or radians */
const jit = (t: number, amp: number, seed = 0) => (noise1(t * 1.3, seed) + 0.5 * noise1(t * 3.1, seed + 1)) * amp;

// ---------------------------------------------------------------- shared tweakables (both choruses)
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** S1: under the glass, looking up at the page (a → b drift with the bar); 16:9 / 9:16 */
// (tilt must stay larger than drift: the camera must never pass under the page's centre, or lookAt flips the view)
const S1_CAM = { l: { dist: 0.26, fov: 56, roll: 0, drift: 0.01, tilt: 0.03 }, p: { dist: 0.3, fov: 62, roll: 0, drift: 0.01, tilt: 0.03 } };
/** S2: over the zine page (a → b creep), kicked by each letter */
const S2_CAM = { l: { a: V(0.3, 0.36, 0.62), b: V(0.31, 0.3, 0.55), tgt: V(0.3, 0, 0.26), fov: 34 }, p: { a: V(0.3, 0.5, 0.62), b: V(0.31, 0.44, 0.56), tgt: V(0.3, 0, 0.28), fov: 46 } };
/** S3: the deck: wide on its front for the sticker, then a push into the taped REW key */
const S3_CAM = { l: { wide: V(0.08, 0.2, 0.42), close: V(0.07, 0.25, 0.2), fov: 30 }, p: { wide: V(0.06, 0.24, 0.5), close: V(0.05, 0.28, 0.24), fov: 44 } };
/** S3: the push starts on "do-overs" and lands just before "rewind!" */
const S3_PUSH_LEAD = 0.05;
/** S4: truck along the desk from the pile to the right copier (x from → to); height, distance, look height */
const S4_CAM = { l: { x0: -1.1, x1: 0.4, y: 0.85, z: 0.72, ty: 0.06, tz: -0.12, fov: 42, lcd: V(-0.02, 0.16, 0.2), lcdFov: 30 }, p: { x0: -1.2, x1: 0.5, y: 1.0, z: 0.9, ty: 0.06, tz: -0.12, fov: 60, lcd: V(-0.02, 0.2, 0.26), lcdFov: 44 } };
/** S4: the push into the right copier's COPIES: 1 starts on "other" and lands by the line's end */
const S4_PUSH = { from: -0.1, to: 0.35 };
/** S5: on the zine page: close, then a pull-back per stamp (distance multipliers) */
const S5_CAM = { l: { off: V(0.04, 0.24, 0.24), fov: 32, pulls: [1, 1.12, 1.28, 1.45] }, p: { off: V(0.03, 0.46, 0.36), fov: 46, pulls: [1, 1.1, 1.24, 1.4] } };
/** S5: where the camera aims on the zine page (u, v in −0.5..0.5): the AFTER column, where the stamps land */
const S5_AIM = { l: { u: 0.16, v: 0.0 }, p: { u: 0.04, v: 0.02 } };
/** S5: the reveal after the last stamp: when (s after it), how long at most (it shortens to fit the section), where the camera aims (world: between the zine
 *  and the counters) and from where (low in front, the counters' windows toward us, the zine behind) */
const S5_REVEAL = { at: 0.3, dur: 1.2, l: { pos: V(0.0, 0.26, 1.1), aim: V(0.02, 0.04, 0.45) }, p: { pos: V(0.0, 0.44, 1.22), aim: V(0.0, 0.04, 0.6) } };
/** the zine shots' grade: a cold copier-white key on the desk lamp, hard contrast, a little less colour, more grain */
const ZINE_GRADE = { key: '#E9F1FF', contrast: 1.34, saturation: 0.78, grain: 0.13 };
/** the desk lamp's warm key elsewhere */
const LAMP_KEY = '#FFD8A8';
/** where the read-along sits per shot (fraction of the frame height; 16:9 / 9:16) */
const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = {
  S1: { l: 0.82, p: 0.8 },
  S2: { l: 0.16, p: 0.14 },
  S3: { l: 0.15, p: 0.13 },
  S4: { l: 0.88, p: 0.86 },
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
  leftBase: number;
}

/** what differs between ch1 and ch2 (set at the top of each section file) */
export interface ChorusCfg {
  id: 'ch1' | 'ch2';
  /** xerox / ransom seed */
  seed: number;
  /** the zine page carries v2's probe cards (ch2) */
  cards?: boolean;
  /** the real page under the glass, as an image (ch1: A's PRE page; ch2: C's v2 page) */
  page?: (ctx: SectionCtx) => Promise<HTMLCanvasElement>;
  /** where the zine's red marker goes on that page (ring round TRY 1 OF 1, AFTER underlined, the scrawl) */
  marks?: ZineMarks;
  /** the left TRIES counter at the section start (or a function of the context, e.g. counted on from ch1) */
  leftBase: number | ((ctx: SectionCtx) => number);
  /** copies on the pile at the start, and how fast the copier spits (per beat) */
  pileBase: number;
  copiesPerBeat: number;
  /** NOBODY stamp widths (m), one per tag */
  stamps: number[];
  /** the typed captions (copy.ts) */
  caps: { tape: string; pile: string; nobody?: string };
}

export function chorusSection(cfg: ChorusCfg): CinemaSection {
  let st: State | null = null;
  const STAMPS = cfg.stamps;
  const PILE_BASE = cfg.pileBase;

  function setup(ctx: SectionCtx) {
    return (async () => {
      const pageArt = cfg.page ? await cfg.page(ctx) : undefined;
      const S = await ChorusSet.create(ctx.cin, { seed: cfg.seed, cards: cfg.cards, pageArt, marks: cfg.marks, pileBase: cfg.pileBase, stamps: cfg.stamps });
      ctx.group.add(S.root);
      const leftBase = typeof cfg.leftBase === 'function' ? cfg.leftBase(ctx) : cfg.leftBase;
      const T = chorusTimes(ctx, cfg.id);
      // the left counter clicks on every beat of the section (the right one never moves)
      const m = ctx.clock.map;
      const b0 = Math.ceil(m.timeToBeat(T.start));
      const b1 = Math.floor(m.timeToBeat(T.end + 0.5));
      S.counterL.click(T.start - 1, leftBase);
      for (let b = b0; b <= b1; b++) S.counterL.click(m.beatToTime(b), leftBase + (b - b0) + 1);
      st = { S, T, leftBase };
    })();
  }

  function update(ctx: SectionCtx, sub: SubFrame) {
    if (!st) return;
    const { S, T } = st;
    const { cin } = ctx;
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const P = cin.portrait ? 'p' : 'l';
    const c = chorusState(T, t, { leftBase: st.leftBase, copiesPerBeat: cfg.copiesPerBeat });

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
    S.updateHeroes(t);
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

    // ---- camera + grade per shot (metres: a near plane for macro, a far one for the desk)
    cin.camera.near = 0.01;
    cin.camera.far = 400; // the default (other sections inherit it)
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
      S.lamp.intensity = 6;
      G.exposure = 0.9;
      S.copierFill.intensity = 0.8;
      G.contrast = 1.22;
      G.saturation = 0.85;
      G.lift = [-0.01, -0.01, -0.008];
      G.bloom = 0.35;
      // the zine shots (S2, S5): toner, not lamplight: a colder, harder key, crushed blacks, more grain
      if (shot === 'S2' || shot === 'S5') {
        S.lamp.color.set(ZINE_GRADE.key);
        G.contrast = ZINE_GRADE.contrast;
        G.saturation = ZINE_GRADE.saturation;
        G.lift = [-0.02, -0.02, -0.018];
        G.gain = [0.98, 1.0, 1.04];
        G.grain = ZINE_GRADE.grain;
      } else S.lamp.color.set(LAMP_KEY);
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
      // A: close on the left copier's display, COPIES: ∞, copies flying past; pull back to the truck on "want"
      const a = 1 - easeInOutCubic(seg(t, T.test, T.want + 0.15));
      // B: truck right along the desk, across the red line
      const u = easeInOutCubic(seg(t, T.want - 0.1, T.other));
      const x = lerp(C.x0, C.x1, u);
      const pos = V(x, C.y, C.z);
      const tgt = V(x + 0.06, C.ty, C.tz);
      const lcdL = S.copierL.lcdWorld();
      pos.lerp(lcdL.clone().add(C.lcd), a);
      tgt.lerp(lcdL, a);
      // C: push into the right copier's display: COPIES: 1
      const k = easeInOutCubic(seg(t, T.other + S4_PUSH.from, T.side + S4_PUSH.to));
      const lcd = S.copierR.lcdWorld();
      pos.lerp(lcd.clone().add(C.lcd), k);
      tgt.lerp(lcd, k);
      pos.y += jit(t, 0.002, 11) + 0.003 * c.cue.beat * (1 - k);
      cin.shot(pos, tgt, { fov: lerp(C.fov, C.lcdFov, Math.max(k, a)), focus: pos.distanceTo(tgt), aperture: 0.003 });
    } else if (shot === 'S5') {
      const C = S5_CAM[P];
      const nIdx = c.stamps.filter((x) => t >= x).length; // pull back after each stamp
      const pullT = c.stamps[nIdx - 1] ?? T.ft;
      const k0 = C.pulls[Math.max(0, nIdx - 1)] ?? 1;
      const k1 = C.pulls[nIdx] ?? k0;
      const k = nIdx === 0 ? 1 : lerp(k0, k1, smooth(seg(t, pullT + 0.15, pullT + 0.9)));
      // after the last stamp: tilt down and back to the zine with both counters in front of it (TRIES still
      // ticking, TRY 1 OF 1 still)
      const lastT = c.stamps[c.stamps.length - 1] ?? T.end;
      const revDur = Math.min(S5_REVEAL.dur, Math.max(0.35, (T.end - lastT - S5_REVEAL.at) * 0.6));
        const r = easeInOutCubic(seg(t, lastT + S5_REVEAL.at, lastT + S5_REVEAL.at + revDur));
      const R5 = S5_REVEAL[P];
      const center = S.zineWorld(S5_AIM[P].u, S5_AIM[P].v).lerp(R5.aim, r);
      const pos = S.zineWorld(S5_AIM[P].u, S5_AIM[P].v).add(C.off.clone().multiplyScalar(k)).lerp(R5.pos, r);
      const kick = c.cue.nobody * 0.012 + c.cue.first * 0.004;
      pos.y -= kick;
      pos.x += jit(t, 0.002 + kick * 0.4, 13);
      cin.shot(pos, center, { fov: C.fov, focus: lerp(pos.distanceTo(center), pos.distanceTo(PLACE.counterL) + 0.04, r), aperture: 0.0025, roll: jit(t + 1, 0.006 * c.cue.nobody, 17) });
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
      drawZineCaption(cin, cfg.caps.tape, { id: `try/${cfg.id}/tape-cap`, y: cin.portrait ? 0.84 : 0.85, a });
    }
    if (shot === 'S4') {
      const a = smooth(seg(t, T.counts - 0.2, T.counts + 0.1));
      drawZineCaption(cin, cfg.caps.pile, { id: `try/${cfg.id}/pile-cap`, y: cin.portrait ? 0.16 : 0.16, a });
    }
    if (shot === 'S5' && cfg.caps.nobody) {
      const g0 = T.tags[0]?.nobody ?? Infinity;
      const g1 = T.tags[1]?.nobody ?? Infinity;
      const a = smooth(seg(t, g0 + 0.25, g0 + 0.55)) * (1 - smooth(seg(t, g1 - 0.2, g1)));
      drawZineCaption(cin, cfg.caps.nobody, { id: `try/${cfg.id}/nobody-cap`, y: cin.portrait ? 0.86 : 0.86, a });
    }
  }

  function lyrics(ctx: SectionCtx, t: number): LyricLook {
    const T = st?.T;
    const shot = T ? shotAt(T, t) : 'S1';
    const pl = LYRIC_PLACE[shot][ctx.cin.portrait ? 'p' : 'l'];
    return { ...CHORUS, place: pl, pulse: ctx.clock.audio.kickP(t, 0.12) };
  }

  return {
    setup,
    update,
    hud,
    lyrics,
    shutter: (_ctx, t) => {
      const T = st?.T;
      return T && shotAt(T, t) === 'S5' ? 0.3 : 0.45;
    },
  };
}
