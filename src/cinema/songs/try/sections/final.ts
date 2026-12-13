import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, noise1, hit, easeInOutCubic } from '../../../kit/anim.ts';
import { curve, minJerk } from '../../../kit/motion.ts';
import { chorusTimes, chorusState, drawZineCaption, type ChorusTimes } from '../../../heroes/ft-chorus.ts';
import { PAGE, type Stamp } from '../../../heroes/ft-page.ts';
import { CHORUS, chorusLyricW, SHADOW_MAP, setShadowMap } from '../look.ts';
import { SHARED, CHORUS_KIT, FINAL } from '../copy.ts';
import { posterTimes, type PosterTimes } from './e-time.ts';
import { Poster } from './final-poster.ts';
import { FinalSet, FPLACE, AI_SEED, REWIND_SET } from './final-set.ts';
import { endSlips } from './final-end.ts';
import { CH1_LEFT_BASE } from './ch1.ts';
import { ECHO_SAMPLES, ECHO_WINDOW, ECHO_AT, ZINE_GRADE, ZINE_RAKE, zineView } from './ch1-shots.ts';

/**
 * FINAL · 144.2–180 · THE SHOUT, THE CROSSING, THE END CARD (builder E).
 * "NOBODY SHOULD BE ALLOWED TO TRY!" (a cappella, everyone), then the double-time chorus: "It's gotta work on
 * the first try! (First try!) / No second shot, no do-overs, no rewind! / You can test it all you want, it only
 * counts on the other side / First try! (First try!) / Nobody gets a second try!" · a scat · "Nobody gets a
 * second try!" · the end.
 * Storyboard: docs/storyboard-13.md › FINAL. Book: Ch. 10's last line, printed in capitals (the authors say they
 * usually avoid shouting); the opening (before and after; on the first try). Kit: heroes/ft-chorus.ts (B's).
 *
 * Shots (chosen by the FRAME's time):
 *   P    → "It's"        THE POSTER: the flooded page as a constructivist poster, white on red, a word slammed on
 *                        each beat of the shout; the typed slip THE BOOK USUALLY AVOIDS SHOUTING. HERE IT SHOUTS.
 *   F1   → "first"       under the copier's glass: the poster face down, the light bar sweeping it
 *   F2   → "No"          the photocopy (red prints as black toner) on the desk: FIRST on "first", TRY! on "try!";
 *                        a copy of the copy slides in on "(First try!)"
 *   F3   → "You"         REWIND: the film's own pages, photocopied, slapped straight down every two beats,
 *                        backwards (the bridge's lock, v3's 2026 clipping, the probes, A's V1 page); the HUD reads
 *                        REWIND; gaffer tape NO REWIND slaps across the stack on "rewind!"
 *   F4   → "First"       THE CROSSING: one slow move from high over the BEFORE side down and across THE GAP to the
 *                        right counter, while the AI (a blue light) travels past the copies and the TRIES counter,
 *                        through THE GAP standing up off the desk on "other"; the plate turns to TRY 1 OF 1 · RETRIES 0
 *                        on "side"
 *   F5   → "Nobody"      the right counter: FIRST TRY! slams down in front of it (the held "First … try!")
 *   F6   → scat          NOBODY slammed across the photocopied poster on the AFTER side
 *   F7   → "Nobody" (2)  the scat: both counters, THE GAP between them: the left spins out and stops dead; the
 *                        right never moved
 *   F8   → end of line   down on the pad: the last NOBODY on its AFTER column
 *   END  → 180           the end card on the pad (SHARED.endCard), both counters on it; held to the last frame
 * Words: copy.ts FINAL, SHARED.poster/tries/endCard, CHORUS_KIT. Word times: e-time.ts + chorusTimes.
 * Edit map: ../EDIT.md (E · BR + FINAL). The camera (the polish pass, 2026-10-23): every shot holds or makes one slow
 * move; no handheld jitter, kicks or rolls.
 */

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** cuts land this long before the line's first word */
const CUT_LEAD = 0.08;
/** where the poster hangs in the world (away from the desk) */
const POSTER_AT = V(30, 0.5, 0);
/** P: the slip lands on this poster word (index into SHARED.poster: 2 = BE) */
const NOTE_ON = 2;
/** P: the slow push across the shout (fraction of the distance) */
const POSTER_PUSH = 0.04;
/** F1 (B's under-glass view): distance, fov, drift; 16:9 / 9:16 */
const F1_CAM = { l: { dist: 0.26, fov: 56, drift: 0.01, tilt: 0.03 }, p: { dist: 0.3, fov: 62, drift: 0.01, tilt: 0.03 } };
/** F2: the hook's view of the photocopy (ch1-shots.ts zineView), a slow creep in by this share of its distance */
const F2_CREEP = 0.03;
/** F6, 16:9: the raked poster (ch1-shots.ts ZINE_RAKE) seen from this much further, so the whole NOBODY stamp and the
 *  foot line through PHOTOCOPIED, OBVIOUSLY sit inside the frame (round 8's picture check). 1 = the chorus's framing;
 *  only with the rake on (`&zinerake=0` gives back the old F6 at k 1) */
const F6_RAKE_K = 1.25;
/** F3: top-down over the rewind stack, THE GAP along the right edge. 16:9 sits a little higher and wider than it did
 *  (off y 0.62, tgt z 0), so the pages' feet clear the read-along band (they lay under NO SECOND SHOT) */
/** F3 with the rewind set (final-set.ts REWIND_SET): world pos and aim; the deck's taped REW key near the lens, the
 *  stack beyond it on the walnut; a slow creep toward the stack (F3_CREEP) */
const F3_SET_CAM = {
  l: { pos: V(-0.25, 0.42, 0.88), tgt: V(-0.53, 0.0, 0.46), fov: 40 },
  p: { pos: V(-0.57, 0.5, 0.9), tgt: V(-0.72, 0.0, 0.46), fov: 50 },
};
const F3_CAM = { l: { off: V(0.1, 0.7, 0.13), tgt: V(0.1, 0, 0.03), fov: 34 }, p: { off: V(0.08, 0.95, 0.06), tgt: V(0.08, 0, 0), fov: 46 } };
/** F3: the rewind pages (final-set.ts REWIND_ART) slap down one every REWIND_EVERY beats from the beat at "No", each
 *  at least REWIND_CLEAR s before "rewind!" (where the tape lands). It was 8 pages one a beat, each swung in from the
 *  top left with a blurred arrival every 0.37 s: fidgety, and the top left sat at the flash limit (3.0/s at 154.6) */
const REWIND_EVERY = 2;
const REWIND_CLEAR = 0.3;
/** the first rewind page lies on the stack when F3 cuts in (critic 3, sweep 10: it slapped down on the beat at "No",
 *  three frames after the cut, so F3 opened on an empty desk, 152.70-152.80: it read as dropped frames). The cut is its
 *  hit; the later pages still slap down on their beats. Before frame: `&cuts=0` */
const REWIND_FIRST_ON_CUT = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cuts') === '0');
/** F4: the crossing's caption lands this long after "You" (and stays to the cut) */
const CROSS_CAP_IN = 0.25;
/** F4: the AI's x along its path, keyed to the words (16:9 / 9:16): it floats in from the left on "want", crosses x = 0
 *  on "other" and ends over the right counter by "side", moving one way through the frame while the lens trucks the
 *  same way (9:16's narrow frame and shorter truck take a shorter path, or the lens outran it off the left edge) */
const AI_X = {
  l: { l3: -0.5, want: -0.36, counts: -0.18, other: 0.0, side: 0.17, ft: 0.2 },
  p: { l3: -0.26, want: -0.2, counts: -0.11, other: 0.0, side: 0.11, ft: 0.15 },
};
/** F4/F5: the AI's depth along its path (world z by its x; the counters' faces are at z 0.63). Pairs of [x, z] */
const AI_Z: [number, number][] = [[-0.95, 0.8], [0.22, 0.8]];
/** F4: the AI's height over the desk by its x (m; pairs of [x, y], 16:9 / 9:16): a low arc that rises a little over
 *  TRIES and settles past the line, so from the low lens it floats in the band between the counters' tops and the
 *  caption (in 16:9 it sat on TRIES's corner at 0.1 m and read as a glint; 9:16's lens is taller, so its arc is too) */
const AI_Y: Record<'l' | 'p', [number, number][]> = {
  l: [[-0.6, 0.13], [-0.25, 0.145], [-0.05, 0.145], [0.1, 0.135], [0.2, 0.115]],
  p: [[-0.6, 0.19], [-0.05, 0.19], [0.2, 0.15]],
};
/** F4: the AI's light on the desk and the counters' faces as it passes close over them (the other shots: 0.25) */
const AI_F4_LIGHT = 0.6;
/** F5-F7: where the AI waits from the cut on "First": a little above the desk, over and in front of
 *  the right counter (world x, y, z) */
const AI_WAIT = { x: 0.2, y: 0.115, z: 0.8 };
/** the AI's float: a slow bob (m, rad/s) */
const AI_FLOAT = { amp: 0.0025, w: 2.4 };
/** F4: the focus follows the AI, then racks to the right counter from "other" to "side" (this share of the way), so
 *  its new plate (TRY 1 OF 1 · RETRIES 0, on "side") reads sharp while the light passes in front of it */
const F4_RACK = 1;
/** F4: the crossing, low and close: it opens beside TRIES (ticking on every beat: "test it all you want"), the deck and
 *  the left copier soft behind it under the lamp, the right counter at the right, THE GAP's red strip running between
 *  them, and makes one slow truck right (from "You" to "First") across the line to TRY 1 OF 1, while the AI's light
 *  floats in from the left over the counters and crosses on "other". (Sweep 7: it opened a metre back and 36 cm up over
 *  the whole BEFORE side, the copiers, deck and counters small on a dark desk and the AI a lone sparkle at the left.) */
const F4_WIDE = { l: { pos: V(-0.3, 0.17, 1.3), tgt: V(-0.16, 0.05, 0.58), fov: 34 }, p: { pos: V(-0.12, 0.2, 1.3), tgt: V(-0.1, 0.1, 0.58), fov: 46 } };
const F4_END = { l: { pos: V(0.2, 0.15, 1.22), tgt: V(0.1, 0.045, 0.6), fov: 32 }, p: { pos: V(0.1, 0.19, 1.26), tgt: V(0.1, 0.09, 0.6), fov: 44 } };
/** F3: the camera creeps in over the stack by this share of its distance */
const F3_CREEP = 0.05;
/** F5: the right counter and the hook in front of it */
// (16:9 aims higher, so the counter's plate stands clear under the read-along slip: it touched it)
const F5_CAM = { l: { a: V(0.15, 0.22, 1.08), b: V(0.15, 0.19, 1.0), tgt: V(0.14, 0.05, 0.69), fov: 32 }, p: { a: V(0.14, 0.32, 1.2), b: V(0.14, 0.29, 1.12), tgt: V(0.13, 0.02, 0.7), fov: 46 } };
/** F5: sub-frames (motion blur) while the copier's sheets fly past the left of the frame */
const F5_SAMPLES = 24;
/** F7: low in front of both counters, THE GAP between them, a slow push (it ends with both counters whole in frame) */
const F7_CAM = { l: { a: V(0.0, 0.12, 1.12), b: V(0.0, 0.105, 0.98), tgt: V(0.0, 0.035, 0.6), fov: 30 }, p: { a: V(0.0, 0.19, 1.52), b: V(0.0, 0.17, 1.36), tgt: V(0.0, 0.04, 0.6), fov: 50 } };
/** F6: where the last big NOBODY lands on the photocopied poster (sheet u, v: −0.5..0.5, v down): in the foot the A4
 *  layout keeps clear, below TO TRY, so every word on the poster and the ransom FIRST TRY! still read */
const STAMP_AFTER = { u: 0, v: 0.335 };
/** F7: the left counter spins out from (scat start + SPIN_IN) and stops dead SPIN_STOP before the last tag */
const SPIN_IN = 0.15;
const SPIN_STOP = 0.55;
/** F8/END: the pad, top-down (page cm): the region framed, from → to */
const END_CAM = { l: { a: { cx: 0, cy: -0.6, w: 58, h: 33 }, b: { cx: 0, cy: -1.0, w: 55, h: 31.5 } }, p: { a: { cx: 0, cy: 0, w: 30, h: 44 }, b: { cx: 0, cy: 0, w: 28, h: 41 } } };
/** F8: how high the last stamp's head starts and ends (cm): above END's wide frame */
const LAST_STAMP_HOVER = 30;
/** F8/END: the page is the brightest thing in the frame: little bloom, so its type keeps its black */
const END_BLOOM = 0.05;
const END_DESK_TINT = '#A4BBC2';
/** F7: the counters under the lamp (at 4 the white plates and their bloom washed out TRIES) */
const F7_LAMP = 2.6;
const F7_BLOOM = 0.14;
/** F8: the framing of the last stamp (page cm: 16:9 both counters and the stamp; 9:16 TRY 1 OF 1 and the stamp), its slow push */
const F8_CAM = { l: { cx: 0, cy: 7.6, w: 37, h: 21 }, p: { cx: 7.0, cy: 5.8, w: 17.5, h: 26 }, creep: 0.04 };
/** F8/END: the camera's angle off straight down (toward the reader), so the counters' faces read */
const END_TILT = 0.42;
/** END: the slips land this long after the last tag ends */
const END_LAND = 0.35;
/** END: the second slip waits until this long after the last tag's last word (the read-along has gone by then) */
const LAST_LINE_CLEAR = 2.5;
/** where the read-along sits per shot (fraction of frame height; 16:9 / 9:16) */
const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = {
  P: { l: 0.95, p: 0.955 },
  F1: { l: 0.82, p: 0.8 },
  F2: { l: 0.16, p: 0.14 },
  F3: { l: 0.86, p: 0.86 },
  F4: { l: 0.86, p: 0.86 },
  F5: { l: 0.15, p: 0.13 },
  F6: { l: 0.15, p: 0.13 },
  F7: { l: 0.86, p: 0.86 },
  F8: { l: 0.86, p: 0.88 },
  END: { l: 0.86, p: 0.88 },
};

type Shot = 'P' | 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F7' | 'F8' | 'END';
function shotAt(T: ChorusTimes, ft: number): Shot {
  if (ft < T.l1 - CUT_LEAD) return 'P';
  if (ft < T.first1 - 0.06) return 'F1';
  if (ft < T.l2 - CUT_LEAD) return 'F2';
  if (ft < T.l3 - CUT_LEAD) return 'F3';
  if (ft < T.ft - CUT_LEAD) return 'F4';
  if (ft < T.tags[0].t0 - CUT_LEAD) return 'F5';
  if (ft < T.tags[0].t1 + 0.15) return 'F6';
  if (ft < (T.tags[1]?.t0 ?? T.end) - CUT_LEAD) return 'F7';
  if (ft < (T.tags[1]?.t1 ?? T.end) + END_LAND) return 'F8';
  return 'END';
}

interface St {
  T: ChorusTimes;
  PT: PosterTimes;
  poster: Poster;
  F: FinalSet;
  rewindAt: number[];
  leftAt: (t: number) => number;
  spin: [number, number];
  lastStamp: Stamp;
  aiKeys: { t: number; v: number }[];
  /** the AI's depth by its x (AI_Z as curve keys: t = x, v = z) */
  aiZ: { t: number; v: number }[];
  /** the AI's F4 height by its x (AI_Y, this aspect) */
  aiY: { t: number; v: number }[];
}
const ST = new WeakMap<SectionCtx, St>();

const section: CinemaSection = {
  async setup(ctx) {
    const T = chorusTimes(ctx, 'final');
    const PT = posterTimes(ctx);
    const poster = await Poster.create(ctx.cin);
    poster.group.position.copy(POSTER_AT);
    ctx.group.add(poster.group);
    const F = await FinalSet.create(ctx);
    ctx.group.add(F.root);
    const m = ctx.clock.map;
    // REWIND: a page every REWIND_EVERY beats from the beat at "No"
    const b0 = Math.round(m.timeToBeat(T.l2));
    const nPages = F.rewind.length;
    const rewindAt = Array.from({ length: nPages }, (_, i) => Math.min(m.beatToTime(b0 + i * REWIND_EVERY), T.rewind - REWIND_CLEAR - (nPages - 1 - i) * 0.3));
    if (REWIND_FIRST_ON_CUT && rewindAt.length) rewindAt[0] = Math.min(rewindAt[0], T.l2 - CUT_LEAD - 0.05);
    // the counters: the left ticks every beat (B's count, from ch1's downbeat); in the scat it spins out and stops
    const start = T.start;
    const leftBase = CH1_LEFT_BASE + Math.floor(m.timeToBeat(start) - m.timeToBeat(ctx.clock.range('ch1')[0]));
    const scat0 = T.tags[0].t1 + SPIN_IN;
    const stop = (T.tags[1]?.t0 ?? T.end) - SPIN_STOP;
    const bs = Math.ceil(m.timeToBeat(start));
    const be = Math.floor(m.timeToBeat(scat0));
    for (const c of [F.S.counterL, F.pageGap.left]) {
      c.click(start - 1, leftBase);
      for (let b = bs; b <= be; b++) c.click(m.beatToTime(b), leftBase + (b - bs) + 1);
      c.spin(scat0, stop, leftBase + (be - bs) + 1, 999999, (u) => (u < 0.7 ? Math.pow(u / 0.7, 1.6) * 0.995 : 0.995 + 0.005 * Math.sin(((u - 0.7) / 0.3) * Math.PI / 2)));
    }
    for (const c of [F.S.counterR, F.pageGap.right]) c.relabel(T.side, SHARED.tries.rightFinal);
    const leftAt = (t: number) => F.S.counterL.value(t);
    // the end card on the pad, and the last stamp (A's page: the wooden stamp comes down)
    const page = F.S.page;
    page.writeHeader(-20, -10);
    const tEnd = (T.tags[1]?.t1 ?? T.end) + END_LAND;
    // the second slip (what's next, the title) lands once the song's last line has left the screen, so the two never
    // overlap (kit/lyrics.ts holds the last line ~2.2 s after its last word)
    const lastWord = (T.tags[1]?.t1 ?? T.end);
    endSlips(page, tEnd, Math.max(tEnd + 0.55, lastWord + LAST_LINE_CLEAR));
    const lastStamp = page.stamp(CHORUS_KIT.stamp, { x: 7.4, y: 5.4, w: 11, h: 3.8, t: T.tags[1]?.nobody ?? T.end, rot: 0.08, tool: true, seed: 41, hover: LAST_STAMP_HOVER });
    const aiKeys = (['l3', 'want', 'counts', 'other', 'side', 'ft'] as const).map((k) => ({ t: (T as unknown as Record<string, number>)[k], v: AI_X[ctx.cin.portrait ? 'p' : 'l'][k] }));
    const aiZ = AI_Z.map(([x, z]) => ({ t: x, v: z }));
    const aiY = AI_Y[ctx.cin.portrait ? 'p' : 'l'].map(([x, y]) => ({ t: x, v: y }));
    ST.set(ctx, { T, PT, poster, F, rewindAt, leftAt, spin: [scat0, stop], lastStamp, aiKeys, aiZ, aiY });
  },

  update(ctx, sub: SubFrame) {
    const s = ST.get(ctx);
    if (!s) return;
    const { cin } = ctx;
    const { T, PT, poster, F } = s;
    const S = F.S;
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const P = cin.portrait ? 'p' : 'l';
    const G = cin.grade;
    setShadowMap(cin, SHADOW_MAP.final);
    const c = chorusState(T, t, { leftBase: 0 });

    // ---------------------------------------------------------------- P: the poster
    poster.group.visible = shot === 'P';
    F.root.visible = shot !== 'P';
    if (shot === 'P') {
      cin.camera.near = 0.05;
      cin.camera.far = 100;
      cin.scene.background = new THREE.Color('#0A0405');
      poster.pose(t, PT.words, PT.words[NOTE_ON] + 0.12);
      const kick = poster.impact(t, PT.words);
      // one slow push across the shout (the words slam; the camera holds steady)
      const push = POSTER_PUSH * smooth(seg(t, PT.g - 0.2, T.l1));
      const pos = POSTER_AT.clone().add(V(0, 0, poster.camDist * (1 - push)));
      cin.shot(pos, POSTER_AT.clone(), { fov: poster.fov, focus: poster.camDist, aperture: 0.002 });
      G.exposure = 1.0;
      G.contrast = 1.08;
      G.saturation = 1.04;
      G.bloom = 0.12;
      G.halation = 0.1;
      G.vignette = 0.32;
      G.grain = 0.085;
      G.flash = 0.12 * kick;
      G.flashColor = [1, 0.96, 0.9];
      return;
    }

    // ---------------------------------------------------------------- the desk (B's set), every shot
    cin.camera.near = 0.01;
    cin.camera.far = 400;
    S.interior.visible = shot === 'F1';
    S.scanPage.group.visible = shot === 'F1';
    S.scanPage.update({ t, scan: shot === 'F1' ? c.scan : undefined, scanGlow: 0.55 });
    S.copierL.update({ t, scan: shot === 'F1' ? c.scan : -1, lid: shot === 'F1' ? 1 : 0, glass: shot === 'F1' ? 0.12 : 0.82, lcd: SHARED.copier.left, lcdOn: 1, start: hit(t, T.l1, 0.4), out: 0 });
    S.copierR.update({ t, lid: 0, lcd: SHARED.copier.right, lcdOn: 0.6 + 0.4 * (Math.sin(t * 6) > 0 ? 1 : 0) });
    S.hook.update({ t, at: c.hook });
    S.hookFt.group.visible = false;
    S.zine.update({ t });
    const echoIn = c.echoCopy;
    const ea = ECHO_AT[P];
    const zp = S.zineWorld(ea.u, ea.v, 0.0025);
    S.echoSheet.group.position.set(zp.x + (1 - echoIn) * 0.35, zp.y, zp.z);
    S.echoSheet.group.rotation.y = ea.rot + 0.1 * (1 - echoIn);
    S.echoSheet.update({ t, show: echoIn > 0.001 && shot === 'F2' ? 1 : 0 });
    // (the rewind set: the REW key held down against its tape through F3, let go as the NO REWIND tape lands)
    const rwHeld = REWIND_SET.on && shot === 'F3' ? smooth(seg(t, T.l2 - CUT_LEAD, T.l2 - CUT_LEAD + 0.15)) * (1 - smooth(seg(t, T.rewind, T.rewind + 0.2))) : 0;
    S.deck.update({ t, play: 1, rewind: rwHeld, sticker: -1 });
    S.pile.update({ count: 300 + Math.max(0, (t - T.l1) * 6), from: S.copierL.slotWorld() });
    S.updateHeroes(t);
    S.marks.forEach((mk) => mk.update({ t, at: Infinity }));
    S.stamper.update({ t, at: Infinity });
    F.poseRewind(t, s.rewindAt, T.rewind, shot === 'F3');
    // the hook on the AFTER side (the held "First … try!") and the big stamp across the photocopy
    const hookOn = t >= T.ft - 0.3 && shot === 'F5';
    F.hookAfter.update({ t, at: c.hookFt });
    F.hookAfterP.update({ t, at: c.hookFt });
    F.hookAfter.group.visible = hookOn && P === 'l';
    F.hookAfterP.group.visible = hookOn && P === 'p';
    const nob = T.tags[0].nobody;
    F.stampAfter.update({ t, at: nob });
    F.stamperAfter.update({ t, at: nob, hold: 0.14, rise: 0.4 });
    F.stampAfter.mesh.position.copy(S.zineWorld(STAMP_AFTER.u, STAMP_AFTER.v, 0.0024));
    // F6: the sheet's own hook, as F2 left it (the AFTER side's big letters are F5's)
    S.hook.group.visible = shot !== 'F5' && shot !== 'F7';
    F.stamperAfter.group.position.copy(F.stampAfter.mesh.position);
    F.stampPage.mesh.visible = false;
    F.stamperPage.group.visible = false;
    F.pageGap.update(t);
    // the desk's counters stand in front of the pad; the pad's own pair only shows in the end shots
    const onPad = shot === 'F8' || shot === 'END';
    F.pageGap.group.visible = onPad;
    S.counterL.group.visible = !onPad;
    S.counterR.group.visible = !onPad;
    // down on the pad the printed margin line is THE GAP; the desk's glowing strip would run off its ends like a laser
    // (9:16 sees the desk above and below the pad)
    S.deskLine.visible = !onPad;
    // the AI: on its way across from "You"; it waits over the right counter after
    const ax = curve(t, s.aiKeys);
    const aiOn = smooth(seg(t, T.l3 - 0.3, T.l3)) * (shot === 'F4' || shot === 'F5' || shot === 'F6' || shot === 'F7' ? 1 : 0);
    const az = curve(ax, s.aiZ);
    // F4 brings it to its wait in 16:9 (9:16's narrow frame ends it 5 cm short: the cut's change of angle hides that);
    // from F5's high lens an AI still easing over from F4 sat on the right counter's top corner
    const wait = shot === 'F4' ? 0 : 1;
    // a slow float and breath (it bobbed 6 mm at 1.4 Hz and flickered 15% at 1.75 Hz: busy in the close F5)
    F.ai.position.set(lerp(ax, AI_WAIT.x, wait), lerp(curve(ax, s.aiY), AI_WAIT.y, wait) + AI_FLOAT.amp * Math.sin(t * AI_FLOAT.w), lerp(az, AI_WAIT.z, wait));
    F.ai.visible = aiOn > 0.01;
    F.aiLight.intensity = (shot === 'F4' ? AI_F4_LIGHT : 0.25) * aiOn;
    F.aiGlow.material.opacity = aiOn * (0.92 + 0.08 * Math.sin(t * AI_FLOAT.w * 1.3));
    F.aiSeed.rotation.set(0.4 * Math.sin(t * 0.21), t * AI_SEED.spin, 0.2);
    F.aiSeed.scale.setScalar(Math.max(0.001, aiOn));
    F.post.visible = shot === 'F7';

    // ---------------------------------------------------------------- grade
    G.grain = 0.1;
    G.vignette = 0.45;
    cin.scene.background = new THREE.Color('#050505');
    S.lamp.intensity = 6;
    S.copierFill.intensity = 0.8;
    S.lamp.color.set('#FFD8A8');
    G.exposure = 0.9;
    G.contrast = 1.22;
    G.saturation = 0.85;
    G.lift = [-0.01, -0.01, -0.008];
    G.bloom = 0.35;
    if (shot === 'F2' || shot === 'F3' || shot === 'F6') {
      // toner, not lamplight (B's zine grade)
      S.lamp.color.set('#E9F1FF');
      G.contrast = 1.34;
      G.saturation = 0.78;
      G.lift = [-0.02, -0.02, -0.018];
      G.gain = [0.98, 1.0, 1.04];
      G.grain = 0.13;
    }
    if (shot === 'F2' || shot === 'F6') {
      G.lift = [-0.006, -0.006, -0.005];
      G.contrast = ZINE_GRADE.contrast;
      G.saturation = ZINE_GRADE.saturation;
      G.grain = ZINE_GRADE.grain;
      G.bloom = ZINE_GRADE.bloom;
    }
    S.lampAt(false);

    // ---------------------------------------------------------------- cameras
    // (the polish pass, 2026-10-23: no handheld jitter, kicks or rolls; each shot holds or makes one slow move)
    if (shot === 'F1') {
      const C = F1_CAM[P];
      const u = smooth(seg(t, T.l1 - CUT_LEAD, T.first1));
      const g = S.copierL.glassWorld(0.5, 0.5);
      const pos = V(g.x, g.y - C.dist, g.z + C.tilt - C.drift + 2 * C.drift * u);
      cin.shot(pos, g, { fov: C.fov, focus: C.dist, aperture: 0.0015 });
      cin.scene.background = new THREE.Color('#020403');
      G.bloom = 0.9;
      G.contrast = 1.15;
      G.exposure = 1.1;
      S.lamp.intensity = 0;
      S.copierFill.intensity = 0;
    } else if (shot === 'F2') {
      const C = zineView(S, P === 'p', cin.W / cin.H, 1 - F2_CREEP * smooth(seg(t, T.first1 - 0.1, T.l2)), true);
      cin.shot(C.pos, C.tgt, { fov: C.fov, roll: C.roll, focus: C.pos.distanceTo(C.tgt), aperture: 0.0012 });
      S.lampAt(true);
    } else if (shot === 'F3') {
      if (REWIND_SET.on) {
        // past the deck's taped REW key to the stack (the focus on the stack, the key soft in front)
        const C = F3_SET_CAM[P];
        const pos = C.pos.clone().lerp(C.tgt, F3_CREEP * seg(t, T.l2 - CUT_LEAD, T.l3));
        cin.shot(pos, C.tgt, { fov: C.fov, focus: pos.distanceTo(FPLACE.stack), aperture: 0.0016 });
      } else {
      const C = F3_CAM[P];
      // held over the stack while the pages slap down (a slow creep in)
      const tgt = FPLACE.stack.clone().add(C.tgt);
      const pos = FPLACE.stack.clone().add(C.off).lerp(tgt, F3_CREEP * seg(t, T.l2 - CUT_LEAD, T.l3));
      cin.shot(pos, tgt, { fov: C.fov, focus: pos.distanceTo(tgt), aperture: 0.002 });
      }
    } else if (shot === 'F4') {
      S.wallIn169();
      // one slow move from high over the BEFORE side, down and across THE GAP to the AFTER side, while the AI's light
      // travels through the frame and crosses the line on "other"
      const A = F4_WIDE[P], B = F4_END[P];
      const u = minJerk(seg(t, T.l3 - CUT_LEAD, T.ft - CUT_LEAD));
      const pos = A.pos.clone().lerp(B.pos, u);
      const tgt = A.tgt.clone().lerp(B.tgt, u);
      const rack = F4_RACK * smooth(seg(t, T.other, T.side));
      const focus = lerp(pos.distanceTo(F.ai.position), pos.distanceTo(S.counterR.group.position), rack);
      cin.shot(pos, tgt, { fov: lerp(A.fov, B.fov, u), focus, aperture: 0.004 });
      // past the line the lamp falls away: it's cold and dark over there
      const after = smooth(seg(t, T.other - 0.05, T.side));
      S.lamp.intensity = lerp(6, 2.2, after);
      G.gain = [1 - 0.06 * after, 1 - 0.02 * after, 1 + 0.06 * after];
      const cross = hit(t, T.other, 0.12);
      G.flashUnder = 0.35 * cross;
      G.flashColor = [1, 0.1, 0.08];
    } else if (shot === 'F5') {
      const C = F5_CAM[P];
      const u = smooth(seg(t, T.ft - CUT_LEAD, T.tags[0].t0));
      const pos = C.a.clone().lerp(C.b, u);
      cin.shot(pos, C.tgt, { fov: C.fov, focus: pos.distanceTo(C.tgt), aperture: 0.003 });
      S.lamp.intensity = 2.6;
      G.gain = [0.95, 0.98, 1.06];
    } else if (shot === 'F6') {
      const C = zineView(S, P === 'p', cin.W / cin.H, P === 'p' || !ZINE_RAKE.on ? 1 : F6_RAKE_K);
      const kick = hit(t, nob, 0.12);
      cin.shot(C.pos, C.tgt, { fov: C.fov, roll: C.roll, focus: C.pos.distanceTo(C.tgt), aperture: 0.0012 });
      G.flash = 0.25 * kick;
      G.flashColor = [1, 0.2, 0.15];
      S.lampAt(true);
    } else if (shot === 'F7') {
      S.wallIn169();
      const C = F7_CAM[P];
      const u = smooth(seg(t, T.tags[0].t1, T.tags[1]?.t0 ?? T.end));
      const pos = C.a.clone().lerp(C.b, u);
      cin.shot(pos, C.tgt, { fov: C.fov, focus: pos.distanceTo(C.tgt), aperture: 0.0035 });
      S.lamp.intensity = F7_LAMP;
      G.bloom = F7_BLOOM;
    } else {
      // F8 / END: down on the pad
      const page = S.page;
      const C = END_CAM[P];
      const t0 = (T.tags[1]?.t0 ?? T.end) - CUT_LEAD;
      const u = minJerk(seg(t, t0, T.end));
      // F8: close on the last stamp and the counters (a blank page's wide held 2 s for one small stamp, sweep 8); END cuts wide as the slips land
      const F = F8_CAM[P];
      const k = 1 - F8_CAM.creep * seg(t, t0, (T.tags[1]?.t1 ?? T.end) + END_LAND);
      const r = shot === 'F8' ? { cx: F.cx, cy: F.cy, w: F.w * k, h: F.h * k } : { cx: lerp(C.a.cx, C.b.cx, u), cy: lerp(C.a.cy, C.b.cy, u), w: lerp(C.a.w, C.b.w, u), h: lerp(C.a.h, C.b.h, u) };
      const fov = cin.portrait ? 46 : 32;
      const vf = THREE.MathUtils.degToRad(fov);
      const aspect = cin.W / cin.H;
      const d = Math.max(r.h / 2 / Math.tan(vf / 2), r.w / 2 / (Math.tan(vf / 2) * aspect));
      const tilt = END_TILT;
      const tgt = page.point(r.cx, r.cy, 0);
      const pos = page.point(r.cx, r.cy - Math.sin(tilt) * d, Math.cos(tilt) * d);
      const imp = s.lastStamp.impact(t);
      cin.shot(pos, tgt, { fov, focus: pos.distanceTo(tgt), aperture: 0.004 });
      S.lamp.intensity = 3.0;
      G.exposure = 0.78;
      G.contrast = 1.22;
      G.saturation = 0.98;
      G.lift = [-0.006, -0.006, -0.004];
      G.vignette = 0.58;
      // (a hard bloom off the lit page lay over the end card as a haze: black type read brown, red read pink)
      G.bloom = END_BLOOM;
      // (in the vignette only the walnut's red survived: dark red sawteeth down both sides of the pad)
      S.page.desk.material.color.set(END_DESK_TINT);
      G.flash = 0.18 * imp;
      G.flashColor = [1, 0.25, 0.2];
    }
  },

  hud(ctx, t) {
    const s = ST.get(ctx);
    if (!s) return;
    const { cin } = ctx;
    const { T } = s;
    const shot = shotAt(T, t);
    if (shot === 'F3') {
      // the film tries to rewind: a tape deck's REWIND readout, held steady until the tape stops it (it blinked at
      // 2 Hz over the page slaps: a strobe in the top left)
      const on = t < T.rewind;
      if (on && !REWIND_SET.on) rewindOSD(cin);
    }
    if (shot === 'F4') {
      // on from just after the cut, so it reads for the whole crossing (≈ 4 s)
      const a = smooth(seg(t, T.l3 + CROSS_CAP_IN, T.l3 + CROSS_CAP_IN + 0.12));
      drawZineCaption(cin, FINAL.crossCap, { id: 'try/final/cross-cap', y: cin.portrait ? 0.13 : 0.13, a });
    }
    if (shot === 'F7') {
      const a = smooth(seg(t, T.tags[0].t1 + 0.3, T.tags[0].t1 + 0.6));
      drawZineCaption(cin, FINAL.scatCap, { id: 'try/final/scat-cap', y: cin.portrait ? 0.14 : 0.14, a });
    }
  },

  lyrics(ctx, t): LyricLook {
    const s = ST.get(ctx);
    const shot = s ? shotAt(s.T, t) : 'P';
    const pl = LYRIC_PLACE[shot][ctx.cin.portrait ? 'p' : 'l'];
    // one width through the chorus (look.ts CHORUS_LYRIC_W: the 9:16 hook breaks after "DO-OVERS,", not before REWIND!)
    const width = chorusLyricW(ctx.cin.portrait);
    if (shot === 'P') return { ...CHORUS, voices: { ...CHORUS.voices, choir: { font: 'display', theme: 'night' } }, mode: 'quiet', place: pl, width };
    // (the crossing and the rewind on the slip too, sweep 8: light type on the low desk read grey, and the ground jumped at each cut)
    return { ...CHORUS, place: pl, pulse: ctx.clock.audio.kickP(t, 0.12), width };
  },

  // the echo copy slides in fast on "(First try!)" (F2): more sub-frames there, or it smears as stepped copies
  // and F5 sees the left copier's sheets fly onto the pile past the TRIES counter (8 sub-frames showed stepped copies)
  samples: (ctx, t) => {
    const s = ST.get(ctx);
    if (!s) return 8;
    if (Math.abs(t - s.T.echo1) < ECHO_WINDOW) return ECHO_SAMPLES;
    return shotAt(s.T, t) === 'F5' ? F5_SAMPLES : 8;
  },
  shutter: (ctx, t) => {
    const s = ST.get(ctx);
    const shot = s ? shotAt(s.T, t) : 'P';
    return shot === 'P' || shot === 'F3' || shot === 'F6' || shot === 'F4' ? 0.25 : 0.45;
  },
};
export default section;

/** a tape deck's on-screen readout: two left triangles and REWIND (design px, top left; 64 px from the edges) */
function rewindOSD(cin: SectionCtx['cin']) {
  const c = cin.hud;
  const s = cin.portrait ? 1.3 : 1;
  const x = 80 * s, y = 96 * s;
  c.save();
  c.fillStyle = '#F4F2EC';
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.shadowBlur = 6;
  for (const dx of [0, 34 * s]) {
    c.beginPath();
    c.moveTo(x + dx + 32 * s, y - 20 * s);
    c.lineTo(x + dx, y);
    c.lineTo(x + dx + 32 * s, y + 20 * s);
    c.closePath();
    c.fill();
  }
  c.font = `600 ${Math.round(40 * s)}px "Martian Mono"`;
  c.textBaseline = 'middle';
  c.fillText(FINAL.rewind.osd, x + 84 * s, y + 2 * s);
  c.restore();
}
