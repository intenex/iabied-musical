import * as THREE from 'three';
import type { CinemaSection, SectionCtx, } from '../../../song.ts';
import type { Cinema, SubFrame } from '../../../cinema.ts';
import { seg, smooth, lerp } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { withoutTextAudit } from '../../../kit/fit.ts';
import { DAY, NIGHT_PRINT } from '../look.ts';
import { SHARED, D_BR } from '../copy.ts';
import { WD } from '../palette.ts';
import { View, viewState, viewPose, viewCamPose, closePose, blendPose, shoot, type Pose, type ViewParams } from '../../../heroes/wd-view.ts';
import { printGrade, frame, hdr, slip, frameInset, cartouche, seal, setSheet } from '../../../heroes/wd-print.ts';
import { brTimes, type BrTimes } from './br-time.ts';
import { Diagram } from './br-diagram.ts';
import { NightSky } from './br-night.ts';
import { Sheet } from './br-panels.ts';
import { SteamWave } from './br-steam.ts';
import { drawThermo, type ThermoBox } from './br-thermo.ts';

/**
 * BRIDGE (builder D), 185.34–228.14 on screen: the routes to black, then probes to every star. BOTH and the
 * choir, a wall of sound (the drums stop at 213.4; the last two "Probes to every star" float).
 * Storyboard: docs/storyboard-12.md › BR. Brief: docs/book/12-the-world-doesnt-end-when-you-die.md (rows
 * "So it lets the Earth get hot" → "Probes to every star"). Book: Ch. 9 (the heat limit; a hotter Earth
 * radiates more, so it lets the Earth get hot; the oceans boil off as coolant; or solar cells over the
 * crops; or the Sun dark behind Dyson swarms; one way or another, the world fades to black; the Earth made
 * into factories, computers and probes to other stars). Words: copy.ts D_BR (+ SHARED.views, cartouche).
 * Edit map: ../EDIT.md › D.
 *
 * Shots (chosen from sub.frameT; motion within them on sub.t):
 *  A  DIAGRAM   185.34 → "So"          a printed plate, two Earths: today's, and one that HEATS on "hotter
 *                                      world"; on "sheds heat faster" it throws off ×16 the heat arrows and
 *                                      fills with machines. HOTTER RADIATES MORE.     "A hotter world sheds heat faster"
 *  B  HEAT      "So" → "Not"           the locked view (View 3): the blue bleaches to white and ochre; the
 *                                      thermometer slip prints on and climbs           "So it lets the Earth get hot"
 *  C  HATE      "Not" → "The"(4)       a push to the birds on the wire; NOT HATE. WE'RE MADE OF ATOMS …   "Not from hate, we're just in the way"
 *  D  BOIL      "The"(4) → "Solar"     back to the view: the thermometer passes WATER BOILS on "boil", steam
 *                                      rises off the sea in Hokusai curls, the swallows leave; the cartouche
 *                                      re-prints No. 4 · THE WIRE, EMPTY; THE SEA BECOMES ITS COOLANT.   "The oceans boil away to cool its machines"
 *  E  TRIPTYCH  "Solar" → "Probes"(1)  the print slides left: sheet 1 of a triptych (stacked in 9:16); sheet 2
 *                                      prints on, the wheat turning to solar glass (No. 5); on "Until" sheet 3,
 *                                      the swarm wrapping the sun (No. 6). Each sheet an OR. On "and the sky
 *                                      goes dark" black ink floods all three: ONE WAY OR ANOTHER …   "Solar panels … / Until it wraps the sun and the sky goes dark"
 *  F  NIGHT     "Probes"(1) → 228.14   the woodblock night print (FIREWORKS FOR NO ONE): probe trails like
 *                                      Hiroshige's fireworks fan out to the stars; each star reached turns
 *                                      machine blue; wave by wave (once per "Probes") until every star is
 *                                      blue; the camera tilts up into the sky (bd opens on a sky)   "Probes to every star" ×3
 */

// ───────────────────────────────────────────────────────────── tweakables (seconds, relative to sung words)
/** A → B: the cut to the view lands this long before "So" */
const CUT_AB = 0.06;
/** A: the plate prints on over this long from the section's start */
const A_PRINT = 0.55;
/** A: the second Earth heats from "hotter" (− lead) to "sheds"; its extra arrows join from "sheds" to "heat" + this */
const A_HEAT_LEAD = 0.1;
const A_MORE_TAIL = 0.35;
/** A: the hot Earth's label prints over [hotter + a, hotter + b] (as it starts to heat); the cool one with the plate */
const HOT_LABEL = [-0.1, 0.35] as const;
/** E: the verdict ONE WAY OR ANOTHER… is laid over the header from "and" (line 6) + a, opaque after b s (the header
 * stays whole under it: r2 faded one out and the other in, and the dark slip read as a blank grey bar between) */
const VERDICT_IN = [-0.05, 0.14] as const;
/** E: the verdict plate's box in 9:16 (x and width, fractions of the inset frame). Round 10: it was 0.05 / 0.9 and
 *  lay over the top of the night print's cartouche (top right) while that printed, 210.3-211.8; 0.13 / 0.74 stops it
 *  short of the cartouche column, centred, its two rows unchanged. `?wdverdict=0` is the old box */
const VERDICT_BOX_P = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdverdict') === '0') ? { x: 0.13, w: 0.74 } : { x: 0.05, w: 0.9 };
/** A: the plate's slow push (fraction of the distance) */
const A_PUSH = 1;
/** B–D: the view's heat: at "So", by "way", by "machines" */
const HEAT = { start: 0.55, way: 0.88, end: 1 };
/** B–D: the share of plots still farmed (View 3 = 0.3) */
const FIELD = 0.28;
/** C: how far the push to the birds goes (0 = the locked view, 1 = the close framing) */
const PUSH_BIRDS = 0.72;
/** D: the steam rises from "boil" − a to "machines" + b; the swallows leave from "cool" − a to the line's end + b */
const STEAM = [0.15, 0.4] as const;
const FLY = [0.25, 0.3] as const;
/** D: how much of the view's own steam billows (0..1) rise with the wave (kept low so the wave's body reads) */
const STEAM_PUFFS = 0.2;
/** D: the Great Wave of steam rises off the sea from "boil" − a to "machines" + b */
const WAVE = [0.2, 0.2] as const;
/** D → E: the thermometer and the caption leave over this long AFTER the cut on "Solar", on the sheet as it begins to
 *  shrink, where they stood (sweep 10: both vanished in the cut's one frame, inside what reads as one shot, and the pole and the sun they
 *  had covered popped in; the caption has only been up 1.4 s, so it is not faded out before the cut) */
const CARDS_OUT = 0.33;
/** D (9:16 only): the wave slides this far left (world x) so the narrow frame holds its crest */
const WAVE_SHIFT_P = -16;
/** the thermometer (°C) at each word: "So", end of line 2, "The"(4), "boil", end of line 4 */
const THERMO = { so: 15, l2: 58, the4: 92, boil: 100, end: 300 };
/** the thermometer slip's box as fractions of the image area (l = 16:9, p = 9:16) */
const THERMO_BOX = { l: { x: 0.03, y: 0.12, w: 0.13, h: 0.62 }, p: { x: 0.04, y: 0.165, w: 0.21, h: 0.31 } };
/** caption slips (C, D): box as fractions of the image area */
const CAP_BOX = { l: { x: 0.2, y: 0.05, w: 0.44, h: 0.13 }, p: { x: 0.04, y: 0.045, w: 0.76, h: 0.09 } };
/** E: the shrink of the print into sheet 1, the sheets printing on, the ink over all three (per-sheet stagger) */
// sweep 9: 1.45 s (at 0.8 the view flew into sheet 1 at ~76 px a frame, the fastest move in a calm film; now ~40, eased)
const SHRINK = 1.45;
/** round 9: sheet 2's rub starts `a` s after "Solar", as the shrink settles (at 1.42 the glass came on only at "once",
 *  the picture a beat behind "Solar panels where the wheat"); `?wdrub=0` is the old 1.42 */
const S2_EARLY = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdrub') === '0'), a: 1.0 };
const S2_PRINT = [S2_EARLY.on ? S2_EARLY.a : 1.42, 1.65] as const; // from "Solar" + a (once sheet 1 has shrunk) to "panels" + b
const S3_PRINT = [-0.1, 0.65] as const; // around "Until"
const INK = { lead: 0.05, dur: 1.35, stagger: 0.28 };
/** E: the gutter between sheets and the band above them for the header (design units) */
const GUTTER = { l: 18, p: 16 };
const BAND = { l: 92, p: 124 };
/** E (9:16): the stacked sheets end at this fraction of the frame height, clear of the lyric slip */
const P_STACK_BOTTOM = 0.755;
/** E → F: the sheets merge back into one print over this span before "Probes"(1), once the ink has covered all three
 * (r1 took 0.56 s: the sheets' borders flew off in a smear of doubled lines) */
const MERGE = [1.0, 0.06] as const; // from "Probes"(1) − a to "Probes"(1) − b
/** E → F: the three sheets' cartouches, seals and route slips leave over this long from the merge's start (r3: fading
 * across the whole merge, the pale slips greyed into blank bars over the inked sheets) */
const MERGE_OUT = 0.14;
/** E → F: the side sheets' key lines go under the ink over this long from the merge's start, so they slide off as plain
 * black sheets (sweep 7: they slid off as ghost copies of the middle sheet's view, doubled wires and hills at the edges) */
const SIDE_FADE = 0.4;
/** F: the night print's cartouche prints down with its words over this long from "Probes"(1), as a wipe (r3: its pale
 * box faded in ahead of the words, a blank grey bar on the night sky for ~8 frames) */
const NIGHT_CART_IN = 0.9;
/** F: the night cartouche's CJK fit (wd-print CARTOUCHE_CJK): in ja and zh-Hans the short title is capped below the
 *  column's thickness and centred in it (it crossed the slip's keyline in 9:16); English is untouched. `?wdcartfit=0` is the old slip */
const NIGHT_CART_FIT = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdcartfit') === '0');
/** F: the camera tilts up into the sky (degrees by 228.0) */
const TILT = { l: 16, p: 27 };
/** F: the map key's box (design units) */
const LEGEND = { w: 300, h: 56 };
/** F: the night's grade lets machine light bloom this much */
const NIGHT_GLOW = 0.55;

// ───────────────────────────────────────────────────────────── state
let view: View;
let diagram: Diagram;
let night: NightSky;
let steam: SteamWave;
let sheets: Sheet[] = [];
let cards: THREE.Group;
let T: BrTimes;
/** where the main camera looks at the triptych's cards (far from everything) */
const CARDS_AT = new THREE.Vector3(0, -900, 0);

type Shot = 'A' | 'BCD' | 'E' | 'F';
function shotAt(ft: number): Shot {
  if (ft < T.so - CUT_AB) return 'A';
  if (ft < T.solar) return 'BCD';
  if (ft < T.probes1 - MERGE[1]) return 'E';
  return 'F';
}

// ───────────────────────────────────────────────────────────── the view's states
/** the heat route (shots B–D, then sheet 1): the sky bleaches, the sea boils, the swallows leave */
function heatState(t: number): ViewParams {
  const heat = lerp(HEAT.start, HEAT.way, minJerk(seg(t, T.so, T.way))) + (HEAT.end - HEAT.way) * seg(t, T.way, T.machines);
  const steam = STEAM_PUFFS * smooth(seg(t, T.boil - STEAM[0], T.machines + STEAM[1]));
  const flyOff = seg(t, T.cool - FLY[0], T.l4End + FLY[1]);
  return viewState(3, {
    heat,
    steam,
    field: FIELD,
    birds: 4,
    flyOff,
    singing: (1 - 0.55 * seg(t, T.so, T.l2End)) * (1 - seg(t, T.cool - 0.4, T.cool)),
    smoke: 1,
    androids: 1 - 0.6 * seg(t, T.the4, T.machines),
    humans: 0,
    sun: 0.72,
  });
}
/** the glass route (sheet 2): the wheat becomes solar glass; the swallows leave after "grew" */
function glassState(t: number): ViewParams {
  const g = minJerk(seg(t, T.wheat - 0.25, T.grew + 0.5));
  return viewState(3, { heat: HEAT.start, field: FIELD * (1 - g), glass: g, birds: 4, flyOff: seg(t, T.grew + 0.1, T.l5End + 0.9), singing: 0.8, sun: 0.72, humans: 0 });
}
/** the swarm route (sheet 3): the swarm wraps the sun on "wraps the sun"; the swallows leave */
function swarmState(t: number): ViewParams {
  const d = minJerk(seg(t, T.wraps - 0.1, T.sun + 0.6));
  return viewState(3, { heat: HEAT.start * (1 - 0.4 * d), field: FIELD, sunDim: d, birds: 4, flyOff: seg(t, T.sun + 0.2, T.and6 + 0.3), singing: 0.8 * (1 - d), sun: 0.72, humans: 0 });
}
/** the Great Wave of steam (the heat route only) */
function steamAt(t: number, heat: number, ink = 0) {
  steam.update(t, minJerk(seg(t, T.boil - WAVE[0], T.machines + WAVE[1])), heat, ink);
}
/** black ink over sheet i (0..1) */
function inkK(i: number, t: number) {
  const a = T.and6 - INK.lead + i * INK.stagger;
  return smooth(seg(t, a, a + INK.dur));
}
/** the night print */
function nightState(t: number): ViewParams {
  // the sun has set below the hills (sun < 0, outside the documented 0..1); a clear night: no clouds
  return viewState(7, { ink: 1, inkBirds: 1, sunDim: 1, sun: -0.6, birds: 0, steam: 0, smoke: 0, wind: 0.2, clouds: 0 });
}

// ───────────────────────────────────────────────────────────── cameras
/** the camera's far clip: the default, and the night's (the 9:16 tilt sees the sky plane > 400 away) */
const DEFAULT_FAR = 400;
const NIGHT_FAR = 1400;
function setFar(cin: Cinema, far: number) {
  if (cin.camera.far === far) return;
  cin.camera.far = far;
  cin.camera.updateProjectionMatrix();
}
/** the locked pose for the other aspect (the triptych's sheets are tall in 16:9 and wide in 9:16) */
function sheetPose(cin: Cinema): Pose {
  return viewPose({ portrait: !cin.portrait } as Cinema);
}
/** C/D: the push to the birds and back */
function viewShotCam(cin: Cinema, t: number) {
  const kIn = minJerk(seg(t, T.not - 0.35, T.way));
  const kOut = minJerk(seg(t, T.the4 - 0.2, T.machines + 0.2));
  const k = kIn * (1 - kOut) * PUSH_BIRDS;
  const p = blendPose(viewCamPose(cin, { push: 0.03 * seg(t, T.so, T.not) }), closePose(cin, 'birds'), k);
  shoot(cin, p);
}
/** F: the locked view tilting up into the night sky */
function nightPose(cin: Cinema, t: number): Pose {
  const p = viewPose(cin);
  const k = minJerk(seg(t, T.probes1 - 0.3, T.end - 0.15));
  const deg = (cin.portrait ? TILT.p : TILT.l) * k;
  const dir = p.target.clone().sub(p.pos);
  const flat = Math.hypot(dir.x, dir.z);
  const ang = Math.atan2(dir.y, flat) + (deg * Math.PI) / 180;
  const target = p.pos.clone().add(new THREE.Vector3((dir.x / flat) * Math.cos(ang), Math.sin(ang), (dir.z / flat) * Math.cos(ang)).multiplyScalar(dir.length()));
  return { pos: p.pos, target, fov: p.fov };
}

// ───────────────────────────────────────────────────────────── the triptych's layout
interface Rect { x: number; y: number; w: number; h: number }
/** the three sheets' rectangles (design units) */
function sheetRects(cin: Cinema): Rect[] {
  const R = frameInset(cin);
  const g = cin.portrait ? GUTTER.p : GUTTER.l;
  const band = cin.portrait ? BAND.p : BAND.l;
  if (!cin.portrait) {
    const w = (R.w - 2 * g) / 3;
    return [0, 1, 2].map((i) => ({ x: R.x + i * (w + g), y: R.y + band, w, h: R.h - band }));
  }
  // 9:16: the stack stops above the lyric slip
  const h = (cin.H * P_STACK_BOTTOM - R.y - band - 2 * g) / 3;
  return [0, 1, 2].map((i) => ({ x: R.x, y: R.y + band + i * (h + g), w: R.w, h }));
}
const full = (cin: Cinema): Rect => ({ x: 0, y: 0, w: cin.W, h: cin.H });
const lerpRect = (a: Rect, b: Rect, k: number): Rect => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) });
/** E: each sheet's rect at time t (sheet 1 shrinks from the full frame; all merge back before the night) */
function rectsAt(cin: Cinema, t: number): Rect[] {
  const rs = sheetRects(cin);
  const ks = minJerk(seg(t, T.solar - 0.05, T.solar - 0.05 + SHRINK));
  const km = minJerk(seg(t, T.probes1 - MERGE[0], T.probes1 - MERGE[1]));
  const out = rs.map((r, i) => (i === 0 ? lerpRect(full(cin), r, ks) : r));
  if (km <= 0) return out;
  // merge: the middle sheet opens to the full frame, the side sheets slide off with it
  const mid = lerpRect(rs[1], full(cin), km);
  const sx = mid.w / rs[1].w;
  const sy = mid.h / rs[1].h;
  return out.map((r) => ({ x: mid.x + (r.x - rs[1].x) * sx, y: mid.y + (r.y - rs[1].y) * sy, w: r.w * sx, h: r.h * sy }));
}
/** a sheet's camera: blends from the main framing (when it fills the frame) to the sheet framing */
function sheetLens(cin: Cinema, rect: Rect): Pose {
  return blendPose(viewPose(cin), sheetPose(cin), lensK(cin, rect));
}
/** how far a sheet's lens has gone from the main framing (0) to the sheet framing (1), eased */
function lensK(cin: Cinema, rect: Rect): number {
  const R = sheetRects(cin)[0];
  // how far this rect is from the full frame toward a sheet (by width in 16:9, by height in 9:16)
  const k = cin.portrait ? (cin.H - rect.h) / (cin.H - R.h) : (cin.W - rect.w) / (cin.W - R.w);
  return minJerk(Math.min(1, Math.max(0, k)));
}

// ───────────────────────────────────────────────────────────── update
function show(o: { view?: boolean; diagram?: boolean; night?: boolean; cards?: boolean }) {
  view.group.visible = !!o.view;
  steam.group.visible = false;
  diagram.group.visible = !!o.diagram;
  night.group.visible = !!o.night;
  cards.visible = !!o.cards;
}

function poseA(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  show({ diagram: true });
  diagram.layout(cin.portrait);
  diagram.update(t, {
    print: smooth(seg(t, T.start, T.start + A_PRINT)),
    heat: minJerk(seg(t, T.hotter - A_HEAT_LEAD, T.sheds)),
    more: seg(t, T.sheds, T.heat1 + A_MORE_TAIL),
    fast: minJerk(seg(t, T.faster - 0.1, T.faster + 0.5)),
    machines: 3 + 13 * seg(t, T.heat1, T.l1End),
    between: minJerk(seg(t, T.hotter - 0.25, T.hotter + 0.45)),
    since: t - T.start,
  });
  const p = diagram.cam(cin.portrait, A_PUSH * minJerk(seg(t, T.start, T.so)));
  shoot(cin, p);
  cin.scene.background = hdr(WD.washi);
}

function poseBCD(ctx: SectionCtx, t: number) {
  show({ view: true });
  view.update(heatState(t), t);
  steam.group.position.x = ctx.cin.portrait ? WAVE_SHIFT_P : 0;
  steamAt(t, heatState(t).heat);
  viewShotCam(ctx.cin, t);
  ctx.cin.scene.background = hdr(WD.washi);
}

const SHEET_INK = hdr(WD.ink);
function poseE(ctx: SectionCtx, sub: SubFrame) {
  const cin = ctx.cin;
  const t = sub.t;
  const rects = rectsAt(cin, t);
  const states = [heatState(t), glassState(t), swarmState(t)].map((s, i) => ({ ...s, ink: inkK(i, t), inkBirds: inkK(i, t) }));
  const printOn = [
    { a: -1e9, b: -1e9 + 1 },
    { a: T.solar + S2_PRINT[0], b: T.panels + S2_PRINT[1] },
    { a: T.until + S3_PRINT[0], b: T.until + S3_PRINT[1] },
  ];
  show({ view: true });
  // 9:16: the wave leaves the heat view's place (WAVE_SHIFT_P) for the wide sheet's with the lens, as sheet 1 shrinks
  // (sweep 10, round 4: it was 0 from the cut's first frame, so the wave and its steam hopped right by 16 units,
  // about a tenth of the frame, in one frame at "Solar" while the cards and the rest of the print held)
  steam.group.position.x = cin.portrait ? WAVE_SHIFT_P * (1 - lensK(cin, rects[0])) : 0;
  cin.scene.background = hdr(WD.washi);
  const px = cin.scale;
  sheets.forEach((sh, i) => {
    const r = rects[i];
    const visible = r.x < cin.W && r.y < cin.H && r.x + r.w > 0 && r.y + r.h > 0 && t >= printOn[i].a - 0.05;
    sh.quad.visible = visible;
    if (!visible) return;
    view.update(states[i], t);
    if (i === 0) steamAt(t, states[0].heat, states[0].ink);
    else steam.update(t, 0);
    // the sheet printing on: the key first, then every colour block rubbed on by the baren
    const u = seg(t, printOn[i].a, printOn[i].b);
    const key = smooth(seg(u, 0, 0.45));
    const col = seg(u, 0.25, 1);
    view.passes(
      { key, sky: col, sun: col, hills: col, sea: col, field: col, road: col, factory: col, clouds: col, birds: col, poles: col, androids: col },
      { sky: 1 - col, sun: 1 - col, hills: 1 - col, sea: 1 - col, field: 1 - col, road: 1 - col, factory: 1 - col, clouds: 1 - col, birds: 1 - col, poles: 1 - col, androids: 1 - col },
    );
    const lens = sheetLens(cin, r);
    sh.render(cin.renderer, cin.scene, { pos: lens.pos, target: lens.target, fov: lens.fov }, r.w * px, r.h * px, sub.k, sub.n);
    sh.mat.uniforms.uFade.value = i === 1 ? 0 : smooth(seg(t, T.probes1 - MERGE[0], T.probes1 - MERGE[0] + SIDE_FADE));
    sh.mat.uniforms.uInk.value.copy(SHEET_INK);
  });
  steam.update(t, 0);
  // leave the view fully printed for anyone after us
  view.passes({ key: 1, sky: 1, sun: 1, hills: 1, sea: 1, field: 1, road: 1, factory: 1, clouds: 1, birds: 1, poles: 1, androids: 1 });
  show({ cards: true });
  cin.shot(CARDS_AT, CARDS_AT.clone().add(new THREE.Vector3(0, 0, -10)), { fov: 30, aperture: 0 });
  cin.camera.updateMatrixWorld(true);
  sheets.forEach((sh, i) => {
    const r = rects[i];
    sh.place(cin.camera, cin.W, cin.H, 30, r.x, r.y, r.x + r.w, r.y + r.h, 10 - i * 0.01);
  });
}

function poseF(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  show({ view: true, night: true });
  view.update(nightState(t), t);
  night.setPortrait(cin.portrait);
  night.update(t, { sky: smooth(seg(t, T.probes1 - MERGE[1] - 0.05, T.probes1 + 0.5)), stars: seg(t, T.probes1 - 0.2, T.probes1 + 1.6) });
  setFar(cin, NIGHT_FAR);
  shoot(cin, nightPose(cin, t));
  cin.scene.background = hdr(WD.ink);
}

// ───────────────────────────────────────────────────────────── HUD
const inImage = (cin: Cinema, b: { l: Rect; p: Rect }): Rect => {
  const R = frameInset(cin);
  const B = cin.portrait ? b.p : b.l;
  return { x: R.x + B.x * R.w, y: R.y + B.y * R.h, w: B.w * R.w, h: B.h * R.h };
};

function hudA(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  const c = cin.hud;
  frame(cin, { title: D_BR.diagram.cartouche, cartoucheReveal: smooth(seg(t, T.start, T.start + 0.5)) });
  const D = D_BR.diagram;
  const lab = (i: number, main: string, sub: string, a: number) => {
    const p = cin.project(diagram.anchor(i, 'label'));
    const w = cin.portrait ? 440 : 420;
    const h = cin.portrait ? 96 : 90;
    slip(c, { x: p.x - w / 2, y: p.y - h / 2, w, h }, main, { id: `world/br/diagram/label${i}`, reveal: a, sub, size: cin.portrait ? 36 : 32, voice: 'title' });
  };
  const aL = seg(t, T.start + 0.3, T.start + 0.75);
  lab(0, D.cool, D.coolTemp, aL);
  // the hot Earth's label prints as it starts to heat, already HOT (r2 showed A COOL EARTH under it for a moment,
  // then swapped the words in one frame)
  lab(1, D.hot, D.hotTemp, seg(t, T.hotter + HOT_LABEL[0], T.hotter + HOT_LABEL[1]));
  const aT = seg(t, T.faster, T.faster + 0.35);
  if (aT > 0) {
    const p = cin.project(diagram.anchor(1, 'times'));
    const w = cin.portrait ? 300 : 280;
    const h = cin.portrait ? 76 : 70;
    slip(c, { x: p.x - w / 2, y: p.y - h / 2, w, h }, D.times, { id: 'world/br/diagram/times', reveal: aT, size: cin.portrait ? 40 : 36, voice: 'caption', paper: '#F6D9C2' });
  }
  const aC = seg(t, T.heat1, T.heat1 + 0.4);
  if (aC > 0) slip(c, inImage(cin, { l: { x: 0.24, y: 0.025, w: 0.5, h: 0.09 }, p: { x: 0.04, y: 0.025, w: 0.76, h: 0.065 } }), D.caption, { id: 'world/br/diagram/caption', reveal: aC, size: cin.portrait ? 38 : 34 });
}

function hudBCD(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  const c = cin.hud;
  const reprint = t >= T.machines;
  frame(cin, { view: reprint ? 4 : 3, cartoucheReveal: reprint ? smooth(seg(t, T.machines, T.machines + 0.9)) : 1 });
  // the thermometer
  const temp = thermoAt(t);
  const tb = inImage(cin, THERMO_BOX);
  drawThermo(c, tb as ThermoBox, temp, { reveal: smooth(seg(t, T.so - 0.1, T.so + 0.4)), portrait: cin.portrait, boilFlash: Math.max(0, 1 - Math.abs(t - T.boil) / 0.5) });
  // captions
  const cap = inImage(cin, CAP_BOX);
  const aHate = seg(t, T.hate, T.hate + 0.4) * (1 - seg(t, T.the4 + 0.4, T.the4 + 0.8));
  if (aHate > 0) slip(c, cap, D_BR.hate, { id: 'world/br/hate', reveal: aHate, size: cin.portrait ? 34 : 30 });
  const aBoil = seg(t, T.machines, T.machines + 0.4);
  if (aBoil > 0) slip(c, cap, D_BR.boil, { id: 'world/br/boil', reveal: aBoil, sub: D_BR.boilSub, size: cin.portrait ? 40 : 36 });
}

function thermoAt(t: number) {
  if (t < T.so) return THERMO.so;
  if (t < T.l2End) return lerp(THERMO.so, THERMO.l2, minJerk(seg(t, T.so, T.l2End)));
  if (t < T.the4) return lerp(THERMO.l2, THERMO.the4, seg(t, T.l2End, T.the4));
  if (t < T.boil) return lerp(THERMO.the4, THERMO.boil, seg(t, T.the4, T.boil));
  return lerp(THERMO.boil, THERMO.end, minJerk(seg(t, T.boil, T.l4End)));
}

function splitCart(s: string): [string, string] {
  const i = s.indexOf(' · ');
  return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 3)];
}

function hudE(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  const c = cin.hud;
  const rects = rectsAt(cin, t);
  const km = minJerk(seg(t, T.probes1 - MERGE[0], T.probes1 - MERGE[1]));
  const ks = minJerk(seg(t, T.solar - 0.05, T.solar - 0.05 + SHRINK));
  // the whole sheet's margin (the triptych hangs on one board of washi); the first print's own frame fades out
  frame(cin, { parts: { margin: true, border: false, cartouche: false, seal: false, edition: true, publisher: true } });
  if (ks < 1) frame(cin, { view: 4, alpha: 1 - ks, parts: { margin: false, border: true, cartouche: true, seal: true, edition: false, publisher: false } });
  // the heat view's thermometer and caption fade over the cut's first moments (CARDS_OUT), where they stood (the sheet
  // has barely begun to shrink; scaled with it, their rows of type drifted against each other)
  const co = 1 - smooth(seg(t, T.solar, T.solar + CARDS_OUT));
  if (co > 0.01) {
    drawThermo(c, inImage(cin, THERMO_BOX) as ThermoBox, thermoAt(t), { reveal: co, portrait: cin.portrait });
    slip(c, inImage(cin, CAP_BOX), D_BR.boil, { id: 'world/br/boil', reveal: co, sub: D_BR.boilSub, size: cin.portrait ? 40 : 36 });
  }
  const tri = 1 - km;
  const views = [4, 5, 6];
  const shown = [1, seg(t, T.solar + S2_PRINT[0], T.solar + S2_PRINT[0] + 0.3), seg(t, T.until + S3_PRINT[0], T.until + S3_PRINT[0] + 0.3)];
  // the sheets lie under the margin, as the prints themselves do: their borders, cartouches and slips are cut at
  // the image area (plus the border's width), so while a sheet is bigger than it (sheet 1 shrinking from the
  // full frame; all three opening out in the merge) none of it draws across the margin's publisher line and
  // edition note. Its words are meant to be cut there then, so that drawing is exempt from the text-fit audit.
  const RI = frameInset(cin);
  const EDGE = 3;
  rects.forEach((r, i) => {
    const a = shown[i] * (1 - seg(t, T.probes1 - MERGE[0], T.probes1 - MERGE[0] + MERGE_OUT)) * (i === 0 ? ks : 1);
    if (a <= 0) return;
    c.save();
    c.beginPath();
    c.rect(RI.x - EDGE, RI.y - EDGE, RI.w + 2 * EDGE, RI.h + 2 * EDGE);
    c.clip();
    c.beginPath();
    c.globalAlpha = a;
    const within = r.x >= RI.x - 0.5 && r.y >= RI.y - 0.5 && r.x + r.w <= RI.x + RI.w + 0.5 && r.y + r.h <= RI.y + RI.h + 0.5;
    const draw = () => {
      // each sheet's keyblock border
      c.strokeStyle = WD.sumi;
      c.lineWidth = 3;
      c.strokeRect(r.x, r.y, r.w, r.h);
      // its cartouche and seal (SHARED titles), top right inside the sheet
      const v = SHARED.views.find((x) => x.n === views[i])!;
      const cw = cin.portrait ? 40 : 46;
      const ch = cin.portrait ? Math.min(300, r.h * 0.66) : 330;
      const cx = r.x + r.w - 14 - cw;
      const cy = r.y + 14;
      cartouche(c, { x: cx, y: cy, w: cw, h: ch }, splitCart(SHARED.cartouche(v.n, v.title)), { id: `world/br/tri/cart${i}`, reveal: smooth(seg(t, (i === 0 ? T.machines : i === 1 ? T.solar + S2_PRINT[0] : T.until + S3_PRINT[0]), (i === 0 ? T.machines : i === 1 ? T.solar + S2_PRINT[0] : T.until + S3_PRINT[0]) + 0.6)) });
      if (!cin.portrait) seal(c, cx + cw / 2, cy + ch + 22, cw * 0.62, { reveal: 1 });
      else seal(c, cx - 26, cy + 18, cw * 0.7, { reveal: 1 });
      // the route's slip, top left
      const [main, sub] = D_BR.triptych.routes[i];
      const rb = cin.portrait ? { x: r.x + 14, y: r.y + 14, w: r.w * 0.36, h: 92 } : { x: r.x + 14, y: r.y + 14, w: r.w * 0.6, h: 100 };
      slip(c, rb, main, { id: `world/br/tri/route${i}`, reveal: smooth(seg(t, i === 0 ? T.solar + 0.3 : i === 1 ? T.solar + S2_PRINT[0] + 0.2 : T.until + 0.4, (i === 0 ? T.solar + 0.3 : i === 1 ? T.solar + S2_PRINT[0] + 0.2 : T.until + 0.4) + 0.4)), sub, size: cin.portrait ? 34 : 34, voice: 'title' });
    };
    if (within) draw();
    else withoutTextAudit(draw);
    c.restore();
  });
  // the band over the sheets: the header, then (on "and the sky") the verdict
  const R = frameInset(cin);
  const band = cin.portrait ? BAND.p : BAND.l;
  const hb = { x: R.x + R.w * (cin.portrait ? 0.08 : 0.24), y: R.y + 8, w: R.w * (cin.portrait ? 0.84 : 0.52), h: band - 16 };
  // (it stays whole until the verdict, laid over it, is opaque: a fade between them showed a blank bar)
  const aH = seg(t, T.solar + SHRINK * 0.55, T.solar + SHRINK) * (1 - seg(t, T.and6 + VERDICT_IN[0] + VERDICT_IN[1], T.and6 + VERDICT_IN[0] + VERDICT_IN[1] + 0.02)) * tri;
  if (aH > 0) slip(c, hb, D_BR.triptych.header, { id: 'world/br/tri/header', reveal: aH, size: cin.portrait ? 44 : 42, voice: 'title' });
  verdict(cin, t);
}

/** "ONE WAY OR ANOTHER, THE WORLD FADES TO BLACK." from "and" (line 6) into the night print's first second */
function verdict(cin: Cinema, t: number) {
  const a = seg(t, T.and6 + VERDICT_IN[0], T.and6 + VERDICT_IN[0] + VERDICT_IN[1]) * (1 - seg(t, T.probes1 + 1.0, T.probes1 + 1.5));
  if (a <= 0) return;
  const R = frameInset(cin);
  const band = cin.portrait ? BAND.p : BAND.l;
  const hb = { x: R.x + R.w * (cin.portrait ? VERDICT_BOX_P.x : 0.17), y: R.y + 8, w: R.w * (cin.portrait ? VERDICT_BOX_P.w : 0.66), h: band - 16 };
  slip(cin.hud, hb, D_BR.triptych.black, { id: 'world/br/tri/black', reveal: a, size: cin.portrait ? 40 : 40, voice: 'title', paper: '#2A2622', ink: '#EFE6D2' });
}

function hudF(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  const c = cin.hud;
  frame(cin, { title: D_BR.night.cartouche, cartoucheReveal: smooth(seg(t, T.probes1, T.probes1 + NIGHT_CART_IN)), cartoucheWipe: true, cartoucheFit: NIGHT_CART_FIT, sealReveal: seg(t, T.probes1 + 0.6, T.probes1 + 1.0) });
  verdict(cin, t);
  const R = frameInset(cin);
  // what the Earth became (first "Probes", from "every")
  const aC = seg(t, T.every1, T.every1 + 0.4) * (1 - seg(t, T.probes2 - 0.8, T.probes2 - 0.3));
  if (aC > 0) slip(c, inImage(cin, { l: { x: 0.03, y: 0.05, w: 0.5, h: 0.11 }, p: { x: 0.04, y: 0.045, w: 0.74, h: 0.08 } }), D_BR.night.converted, { id: 'world/br/night/converted', reveal: aC, size: cin.portrait ? 34 : 30, paper: '#2A2622', ink: '#EFE6D2' });
  // the map key: a machine-blue dot = a claimed star (from the first star claimed to the end)
  const n = night.claimed(t);
  const aK = n > 0 ? seg(t, T.every1 - 0.3, T.every1 + 0.2) : 0;
  if (aK > 0) {
    const kb = cin.portrait ? { x: R.x + 18, y: R.y + R.h * 0.15, ...LEGEND } : { x: R.x + 18, y: R.y + R.h - LEGEND.h - 22, ...LEGEND };
    c.save();
    c.globalAlpha = aK;
    slip(c, { x: kb.x + 46, y: kb.y, w: kb.w - 46, h: kb.h }, D_BR.night.legend, { id: 'world/br/night/legend', size: 22, paper: '#2A2622', ink: '#EFE6D2', align: 'left' });
    c.fillStyle = '#2A2622';
    c.fillRect(kb.x, kb.y, 42, kb.h);
    c.fillStyle = WD.cherenkov;
    c.beginPath();
    c.arc(kb.x + 21, kb.y + kb.h / 2, 7, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = WD.cherenkov;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(kb.x + 21, kb.y + kb.h / 2, 12, 0, Math.PI * 2);
    c.stroke();
    // the glow version, so the key's dot is the same light as the stars
    cin.glow.fillStyle = WD.cherenkov;
    cin.glow.globalAlpha = aK * 0.6;
    cin.glow.beginPath();
    cin.glow.arc(kb.x + 21, kb.y + kb.h / 2, 7, 0, Math.PI * 2);
    cin.glow.fill();
    cin.glow.globalAlpha = 1;
    c.restore();
  }
}

// ───────────────────────────────────────────────────────────── the section
const section: CinemaSection = {
  setup(ctx) {
    T = brTimes(ctx);
    view = new View();
    ctx.group.add(view.group);
    steam = new SteamWave();
    ctx.group.add(steam.group);
    diagram = new Diagram();
    ctx.group.add(diagram.group);
    night = new NightSky(ctx.cin.portrait);
    night.schedule({ w1: T.probes1, w1Burst: T.probes1 + 1.15, w1Arrive: T.star1 + 0.25, w2: T.probes2, w2Arrive: T.p2End + 0.15, w3: T.probes3, w3Arrive: T.p3End - 0.05 });
    ctx.group.add(night.group);
    cards = new THREE.Group();
    sheets = [0, 1, 2].map(() => new Sheet(ctx.cin.pxW, ctx.cin.pxH));
    for (const s of sheets) cards.add(s.quad);
    ctx.group.add(cards);
  },
  update(ctx, sub) {
    setSheet(1);
    const shot = shotAt(sub.frameT);
    if (shot !== 'F') setFar(ctx.cin, DEFAULT_FAR);
    if (shot === 'A') poseA(ctx, sub.t);
    else if (shot === 'BCD') poseBCD(ctx, sub.t);
    else if (shot === 'E') poseE(ctx, sub);
    else poseF(ctx, sub.t);
    if (shot === 'F') printGrade(ctx.cin, { night: true, glow: NIGHT_GLOW });
    else printGrade(ctx.cin);
  },
  hud(ctx, t) {
    const shot = shotAt(t);
    if (shot === 'A') hudA(ctx, t);
    else if (shot === 'BCD') hudBCD(ctx, t);
    else if (shot === 'E') hudE(ctx, t);
    else hudF(ctx, t);
  },
  lyrics: (ctx, t) => (shotAt(t) === 'F' ? { ...NIGHT_PRINT, place: 'low' } : { ...DAY, place: 'low' }),
};
export default section;
