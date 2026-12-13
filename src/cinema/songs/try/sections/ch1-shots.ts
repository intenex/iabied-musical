import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, hit } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { chorusTimes, chorusState, drawZineCaption, type ChorusTimes, type ZineMarks } from '../../../heroes/ft-chorus.ts';
import { CHORUS, chorusLyricW, SHADOW_MAP } from '../look.ts';
import { HANDOFF, pullIn } from '../handoff.ts';
import { SHARED } from '../copy.ts';
import { ChorusSet, PLACE } from './ch1-set.ts';
import type { ZineLayout } from '../../../heroes/ft-chorus.ts';

/**
 * THE CHORUS SHOTS (builder B): ch1.ts and ch2.ts are both `chorusSection(cfg)`; the shots, cameras and lyric
 * places live here and are shared, the per-chorus differences (counter, pile, stamps, captions, the probe cards)
 * are the cfg set at the top of each section file. Shots (chosen by frame time):
 *   S1 SCAN   start → "first"       under the left copier's glass: the page face down, the light bar sweeping it
 *   S2 HOOK   "first" → "No"        the copy as a zine page right of the line: FIRST on "first", TRY! on "try!";
 *                                   on "(First try!)" a copy of the copy slides in
 *   S3 TAPE   "No" → "You"          the deck: the SECOND-CHANCE PLAN sticker on "second"; a cut in to the taped REW
 *                                   key on "do-overs"; it strains on "rewind!"; the caption
 *   S4 PILE   "You" → "First"       close on the left copier's COPIES: ∞; a cut on "want" to the desk (the pile, the
 *                                   red line), trucking slowly toward the line; a cut on "other" to the right
 *                                   copier's COPIES: 1
 *   S5 GANG   "First" → end         the zine page: the hook slams again; a NOBODY stamp on each "Nobody" (a slow
 *                                   pull back after each); after the last, a cut to both counters
 * The camera (the polish pass, 2026-10-23): every shot holds or makes one slow eased move; no handheld jitter, no
 * kicks, no whips (cuts on the words instead).
 */

// ---------------------------------------------------------------- shared tweakables (both choruses)
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** S1: under the glass, looking up at the page (a → b drift with the bar); 16:9 / 9:16 */
// (tilt must stay larger than drift: the camera must never pass under the page's centre, or lookAt flips the view)
/** S1's grade under the glass (sweep 7: bloom 0.9 smeared the bar into a wide white column and washed the page's
 *  type green and faint, ch2's reports most of all) */
const S1_GRADE = { bloom: 0.42, contrast: 1.3, exposure: 1.0 };
const S1_CAM = { l: { dist: 0.26, fov: 56, roll: 0, drift: 0.01, tilt: 0.03 }, p: { dist: 0.3, fov: 62, roll: 0, drift: 0.01, tilt: 0.03 } };
/** S2 and S5 (and the final's F2, F6): the whole zine sheet framed under the read-along, from high enough that its
 *  rows read (`tilt`: the lens's angle off the desk, rad). 16:9 is held by the sheet's height (`fill` of the frame, its
 *  middle at `mid`), 9:16 by its width (`fill` of the frame's width). Sweep 8: S2 and S5 were low and close on the
 *  AFTER column, the stamps' foot under the caption, and 9:16's lower half was bare black desk */
const ZINE_VIEW = { l: { fov: 32, tilt: 1.08, fill: 0.7, mid: 0.585, close: { k: 0.84, mid: 0.65 } }, p: { fov: 46, tilt: 1.08, fill: 0.9, mid: 0.53, close: { k: 1, mid: 0.53 } } };
/** S2: a slow creep in (share of the distance); S5: one slow pull back from the hook to the last stamp, from → to */
const ZINE_CREEP = 0.03;
const ZINE_PULL = { from: 0.97, to: 1.0 };
/**
 * 16:9 S5 (both choruses) on the raked sheet, seen from `k` times further (as the final's F6, `F6_RAKE_K`) and held a
 * little higher (`mid`, for ZINE_RAKE.mid), so the
 * foot line FIRST TRY ZINE · ISSUE 1 OF 1 · PHOTOCOPIED, OBVIOUSLY is whole in the frame and the sheet's top letters
 * sit clear of chorus 2's two-row card at 94.8-95.2 (sweep 10 round 9, critic 9's picture 1 and lyrics 2).
 * 9:16 and the square framing never read it. `&zines5=0` = before (k 1).
 */
const ZINE_S5_RAKE = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('zines5') === '0'), k: 1.15, mid: 0.53 };
/**
 * 16:9's zine shots raked (sweep 10 round 8, critic 8's AAA gap 1): the sheet took the middle 35-40% of the frame,
 * square on, between a blank pad corner and bare walnut. Now the lens comes lower (`tilt`) and from the right (`az`,
 * rad round the sheet), with a small `roll`, so the sheet lies large and on a diagonal and its foot comes nearer;
 * `fill` / `mid` / `close` replace ZINE_VIEW.l's. 9:16 is untouched. `on` false = the square framing (`&zinerake=0`).
 */
export const ZINE_RAKE = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('zinerake') === '0'),
  tilt: 0.9,
  az: 0.42,
  roll: -0.08,
  fill: 0.72,
  mid: 0.57,
  close: { k: 0.88, mid: 0.67 },
};
/** where the zine camera stands and looks for the sheet (k scales its distance); `roll` goes to cin.shot */
export function zineView(S: ChorusSet, portrait: boolean, aspect: number, k = 1, close = false, mid?: number) {
  const rake = !portrait && ZINE_RAKE.on;
  const C = portrait ? ZINE_VIEW.p : rake ? { ...ZINE_VIEW.l, ...ZINE_RAKE } : ZINE_VIEW.l;
  const az = rake ? ZINE_RAKE.az : 0;
  const tan = Math.tan(THREE.MathUtils.degToRad(C.fov / 2));
  // `close` (the hook's shots, before there's a stamp to see): 16:9 comes in on the hook and the page, the blank foot below the frame
  const d = (portrait ? 0.21 / C.fill / (2 * tan * aspect) : (S.sheetH * Math.sin(C.tilt)) / C.fill / (2 * tan)) * (close ? C.close.k : 1);
  // aim above the sheet's middle by what puts it at `mid` of the frame
  const up = (((mid ?? (close ? C.close.mid : C.mid)) - 0.5) * 2 * d * tan) / Math.sin(C.tilt);
  const tgt = S.zineWorld(0, 0).add(new THREE.Vector3(-up * Math.sin(az), 0, -up * Math.cos(az)));
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(C.tilt), Math.sin(C.tilt), Math.cos(az) * Math.cos(C.tilt));
  return { pos: tgt.clone().addScaledVector(dir, d * k), tgt, fov: C.fov, roll: rake ? ZINE_RAKE.roll : 0 };
}
/** S3: the deck: wide on its front for the sticker, then a cut in to the taped REW key (close), creeping in */
const S3_CAM = { l: { wide: V(0.08, 0.2, 0.42), close: V(0.07, 0.25, 0.2), fov: 30 }, p: { wide: V(0.06, 0.24, 0.5), close: V(0.05, 0.28, 0.24), fov: 44 } };
/** S3: the cut in to the REW key lands this long before "do-overs"; the close creeps in by S3_CREEP of the distance */
const S3_CUT_LEAD = 0.05;
/** S3 (9:16): how far the wide's aim moves from the cassette window toward the sticker; the aim is the sticker's
 *  landing point (`stickerRest`), so the lens holds still as it slaps on "second" (round 3, cam-b: it aimed at the
 *  flying sticker itself, so the whole 9:16 frame whipped ~270 px in 4 frames on "second", 143 px a frame at its peak,
 *  ch1 39.2 and ch2 85.6) */
const S3_STICKER_AIM = { l: 0.16, p: 0.55 };
/** S3: the lamp on the close of the taped key (the white keys blew out at the desk's 6, washing the tape's words) */
const S3_CLOSE_LAMP = 3.2;
/** a chorus line still on screen after the next section has cut in (video.ts sectionAt pulls the next section in this
 *  long before its first word) prints light: the next shot may be dark (ch1 → space), and the paper scrim glowed */
const HANDOFF_LEAD = 0.12;
const S3_CREEP = 0.08;
/** S4: the desk (a slow truck from x0 to x1 between the cuts on "want" and "other"); height, distance, look height;
 *  the close on each copier's display (lcd offset from it, fov) */
const S4_CAM = { l: { x0: -1.02, x1: -0.5, y: 0.62, z: 1.02, ty: 0.1, tz: -0.04, fov: 40, lcd: V(-0.02, 0.16, 0.2), lcdFov: 30 }, p: { x0: -1.12, x1: -0.62, y: 0.86, z: 1.22, ty: 0.12, tz: 0.04, fov: 56, lcd: V(-0.02, 0.2, 0.26), lcdFov: 44 } };
/** S4's desk shot: less bloom (the copier's white shell hazed the frame); the displays' closes keep theirs */
const S4_DESK_BLOOM = 0.16;
/** S4: the cuts land this long before "want" and "other"; each display close creeps in by S4_CREEP */
const S4_CUT_LEAD = 0.06;
const S4_CREEP = 0.06;
/** S5: the cut to the counters after the last stamp: when (s after it: the stamp has lifted and its NOBODY has read), where the camera aims (world: between the zine
 *  and the counters) and from where (low in front, the counters' windows toward us, the zine behind), its slow creep
 *  (share of the distance, over creepDur s) */
const S5_REVEAL = { at: 1.05, least: 0.5, creep: 0.05, creepDur: 2.5, fov: { l: 32, p: 46 }, l: { pos: V(0.0, 0.26, 1.1), aim: V(0.02, 0.04, 0.45) }, p: { pos: V(0.0, 0.44, 1.22), aim: V(0.0, 0.04, 0.6) } };
/** S2: where the echo copy comes to rest (sheet u, v from the first sheet's middle, its turn): beside the sheet on the
 *  desk in 16:9; 9:16's frame holds no more than the one sheet's width, so there it lies below the page, over the blank
 *  band, running off the frame (sweep 8: it landed over the page's right half, ONE SHOT. NO REDOS. cut by the frame) */
export const ECHO_AT = { l: { u: 1.03, v: 0.03, rot: 0.04 }, p: { u: 0.16, v: 0.93, rot: 0.05 } };
/** S5: the caption beside the sheet in 16:9 (its stamps fill the sheet's foot), under it in 9:16 */
const NOBODY_CAP = { l: { x: 0.845, y: 0.56, w: 0.26 }, p: { x: 0.5, y: 0.885 } };
/** the echo copy's slide (ft-chorus chorusState.echoCopy, around "(First try!)"): sub-frames within ECHO_WINDOW s of it */
export const ECHO_SAMPLES = 24;
export const ECHO_WINDOW = 0.35;
/** the zine shots' grade: a cold copier-white key on the desk lamp, hard contrast, a little less colour, more grain */
export const ZINE_GRADE = { key: '#E9F1FF', contrast: 1.2, saturation: 0.95, grain: 0.1, bloom: 0.1 };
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
  /** each stamp's place on the sheet, the page's, the towers of copies (ch1-set.ts) */
  slots?: [number, number, number][];
  layout?: ZineLayout;
  towers?: { x: number; z: number; rot: number; n: number }[];
  /** the typed captions (copy.ts) */
  caps: { tape: string; pile: string; nobody?: string };
  /** the next section: once it has cut in, this chorus's last line (still finishing) prints light */
  next?: string;
}

export function chorusSection(cfg: ChorusCfg): CinemaSection {
  let st: State | null = null;
  const STAMPS = cfg.stamps;
  const PILE_BASE = cfg.pileBase;

  function setup(ctx: SectionCtx) {
    return (async () => {
      const pageArt = cfg.page ? await cfg.page(ctx) : undefined;
      const S = await ChorusSet.create(ctx.cin, { seed: cfg.seed, cards: cfg.cards, pageArt, marks: cfg.marks, pileBase: cfg.pileBase, stamps: cfg.stamps, slots: cfg.slots, layout: cfg.layout, towers: cfg.towers });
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
    cin.renderer.shadowMap.enabled = SHADOW_MAP.ch;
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
    const ea = ECHO_AT[P];
    const zp = S.zineWorld(ea.u, ea.v, 0.0025);
    S.echoSheet.group.position.set(zp.x + (1 - echoIn) * 0.35, zp.y, zp.z);
    S.echoSheet.group.rotation.y = ea.rot + 0.1 * (1 - echoIn);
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
      cin.shot(pos, g, { fov: C.fov, focus: C.dist, aperture: 0.0015, roll: C.roll });
      cin.scene.background = new THREE.Color('#020403');
      G.bloom = S1_GRADE.bloom;
      G.contrast = S1_GRADE.contrast;
      G.exposure = S1_GRADE.exposure;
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
        G.lift = [-0.006, -0.006, -0.005];
        G.gain = [0.98, 1.0, 1.04];
        G.grain = ZINE_GRADE.grain;
        G.bloom = ZINE_GRADE.bloom;
      } else S.lamp.color.set(LAMP_KEY);
      S.lampAt(shot === 'S2' || shot === 'S5');
    }
    if (shot === 'S2') {
      const C = zineView(S, P === 'p', cin.W / cin.H, 1 - ZINE_CREEP * smooth(seg(t, T.first1 - 0.1, T.l2)), true);
      cin.shot(C.pos, C.tgt, { fov: C.fov, roll: C.roll, focus: C.pos.distanceTo(C.tgt), aperture: 0.0012 });
    } else if (shot === 'S3') {
      const C = S3_CAM[P];
      // wide on the deck (the sticker slaps on on "second"); a cut in to the taped REW key on "do-overs"
      const close = sub.frameT >= T.doovers - S3_CUT_LEAD;
      // (the close aims at the key row's rest point, not the REW key itself: the key shivers as it strains; 9:16's
      // wide is narrow, so it aims between the cassette window and the sticker, and the sticker's joke reads whole)
      const win = S.deck.anchor('window');
      const tgt = close ? S.deck.anchor('keys') : win.clone().lerp(S.deck.anchor('stickerRest'), S3_STICKER_AIM[P]);
      const pos = PLACE.deck.clone().add(close ? C.close : C.wide);
      if (!close) pos.x += tgt.x - win.x;
      if (close) pos.lerp(tgt, S3_CREEP * seg(t, T.doovers - S3_CUT_LEAD, T.l3));
      cin.shot(pos, tgt, { fov: C.fov, focus: pos.distanceTo(tgt), aperture: 0.0015 });
      if (close) S.lamp.intensity = S3_CLOSE_LAMP;
    } else if (shot === 'S4') {
      S.wallIn169();
      const C = S4_CAM[P];
      const ft = sub.frameT;
      const cutA = T.want - S4_CUT_LEAD, cutB = T.other - S4_CUT_LEAD;
      let pos: THREE.Vector3, tgt: THREE.Vector3, fov: number;
      if (ft < cutA || ft >= cutB) {
        // close on a display: the left copier's COPIES: ∞ (copies flying past), then the right one's COPIES: 1
        const lcd = ft < cutA ? S.copierL.lcdWorld() : S.copierR.lcdWorld();
        tgt = lcd;
        pos = lcd.clone().add(C.lcd);
        pos.lerp(tgt, S4_CREEP * (ft < cutA ? seg(t, T.l3 - 0.08, cutA) : seg(t, cutB, T.ft)));
        fov = C.lcdFov;
      } else {
        // the desk: the pile of copies, the red line ahead; one slow truck toward the line
        const x = lerp(C.x0, C.x1, minJerk(seg(t, cutA, cutB)));
        pos = V(x, C.y, C.z);
        tgt = V(x + 0.06, C.ty, C.tz);
        fov = C.fov;
        G.bloom = S4_DESK_BLOOM;
      }
      cin.shot(pos, tgt, { fov, focus: pos.distanceTo(tgt), aperture: 0.003 });
    } else if (shot === 'S5') {
      // after the last stamp: a cut to the zine with both counters in front of it (TRIES still ticking, TRY 1 OF 1
      // still), creeping in
      const lastT = c.stamps[c.stamps.length - 1] ?? T.end;
      const cut = lastT + S5_REVEAL.at;
      const R5 = S5_REVEAL[P];
      // (only with room to read it: ch1's last stamp lands 1.3 s before the cut to space, and the counters flashed by for
      // two frames; there the sheet holds, its stamps in view to the end of the shot)
      if (sub.frameT >= cut && cut < T.end - S5_REVEAL.least) {
        const center = R5.aim.clone();
        // (a steady creep that outlasts the shot: T.end can fall just after the cut, and a creep that ends there stops dead)
        const pos = R5.pos.clone().lerp(center, S5_REVEAL.creep * seg(t, cut, cut + S5_REVEAL.creepDur));
        cin.shot(pos, center, { fov: S5_REVEAL.fov[P], focus: pos.distanceTo(PLACE.counterL) + 0.04, aperture: 0.0025 });
      } else {
        const s5 = P === 'l' && ZINE_RAKE.on && ZINE_S5_RAKE.on;
        const C = zineView(S, P === 'p', cin.W / cin.H, (s5 ? ZINE_S5_RAKE.k : 1) * lerp(ZINE_PULL.from, ZINE_PULL.to, minJerk(seg(t, T.ft - 0.08, lastT))), false, s5 ? ZINE_S5_RAKE.mid : undefined);
        cin.shot(C.pos, C.tgt, { fov: C.fov, roll: C.roll, focus: C.pos.distanceTo(C.tgt), aperture: 0.0012 });
      }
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
      drawZineCaption(cin, cfg.caps.nobody, { id: `try/${cfg.id}/nobody-cap`, ...(cin.portrait ? NOBODY_CAP.p : NOBODY_CAP.l), a });
    }
  }

  function lyrics(ctx: SectionCtx, t: number): LyricLook {
    const T = st?.T;
    const shot = T ? shotAt(T, t) : 'S1';
    const pl = LYRIC_PLACE[shot][ctx.cin.portrait ? 'p' : 'l'];
    const nextFirst = cfg.next ? ctx.clock.linesIn(cfg.next)[0] : undefined;
    // one width through the chorus (look.ts CHORUS_LYRIC_W: the 9:16 hook breaks after "DO-OVERS,", not before REWIND!)
    const width = chorusLyricW(ctx.cin.portrait);
    // the chorus's card goes with its shot (handoff.ts HANDOFF): once the verse has the screen, nothing of it is drawn
    if (HANDOFF.on) {
      const secs = ctx.clock.score.sections;
      const after = secs[secs.findIndex((s) => s.id === cfg.id) + 1];
      const cut = after ? pullIn(ctx.clock, cfg.id, after.id) : undefined;
      if (cut !== undefined && t >= cut) return { ...CHORUS, place: HANDOFF.off, width };
      return { ...CHORUS, place: pl, pulse: ctx.clock.audio.kickP(t, 0.12), width };
    }
    if (nextFirst && t >= nextFirst.t0 - HANDOFF_LEAD) return { ...CHORUS, voices: { ...CHORUS.voices, lead: { font: 'display', theme: 'night' }, backing: { theme: 'night' } }, place: pl, pulse: ctx.clock.audio.kickP(t, 0.12), width };
    return { ...CHORUS, place: pl, pulse: ctx.clock.audio.kickP(t, 0.12), width };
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
    // the echo copy slides in fast on "(First try!)": more sub-frames there, or it smears as stepped copies
    samples: (_ctx, t) => {
      const T = st?.T;
      return T && Math.abs(t - T.echo1) < ECHO_WINDOW ? ECHO_SAMPLES : 8;
    },
  };
}
