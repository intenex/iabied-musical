import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { Cinema } from '../../../cinema.ts';
import { seg, smooth, hit, lerp } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { fitText, drawFitted, type FitBox } from '../../../kit/fit.ts';
import { loadFonts } from '../../../../motion/fonts.ts';
import { DAY, NIGHT } from '../look.ts';
import { C_V3, SHARED } from '../copy.ts';
import { WD } from '../palette.ts';
import { View, viewState, viewCam, viewCamPose, closePose, blendPose, arcPose, shoot, type Pose } from '../../../heroes/wd-view.ts';
import { printGrade, frame, hdr, slip, paperCanvas } from '../../../heroes/wd-print.ts';
import { chorusTimes, chorusState, chorusView, drawCounters, countersBox } from '../../../heroes/wd-chorus.ts';
import { v3Times, downbeatNear, beatNear, type V3Times } from './v3-time.ts';
import { Plate, WeekPad, type Rect, type Place, type LabelKey } from './v3-plate.ts';
import { LITHO, setPrint, labelMaterial as labelMat } from './v3-litho.ts';
import { grassTuft, TUFT, Alga, Ribosome, machineGeo, MACHINE_STONES, birdWing, planeWing, coilTorus, figMesh, figInstanced, type Fig, type CoilFig, type Mats } from './v3-figs.ts';

/**
 * VERSE 3 (builder C), 115.73–156.76 on screen: THE SCALE OF CELLS, as a
 * plate from a natural-history book. HER sings. Storyboard:
 * docs/storyboard-12.md › V3. Book: Ch. 9 (a week of experiments with
 * ribosomes, 5–10 amino acids a second; its own better tools, generation after
 * generation; diamond-strong machines the size of cells copying once an hour,
 * mostly carbon, hydrogen, oxygen and nitrogen, "to cells what airplanes are to
 * birds"; coils beyond human ingenuity for hydrogen–boron fusion; the limit is
 * shedding heat, not fuel); Ch. 6 (grass and algae: No. 09). Words: copy.ts
 * C_PLATE, C_FIGS, C_V3. Edit map: ../EDIT.md › C.
 *
 * THE MEDIUM SWITCH: from the woodblock view, the camera dives into the
 * foreground grass; on the downbeat it cuts to the same blade drawn on PLATE
 * XII of "Art Forms Beyond Nature", a chromolithograph after Haeckel (a black
 * stone ground, the figures in reserve, colour stones in litho crayon grain:
 * v3-litho.ts), and pulls back to show the plate. Each figure prints on as it
 * is sung. On the downbeat before "Fusion" it cuts back to the view.
 *
 * Shots (chosen from sub.frameT; motion on sub.t):
 *  IN    start → cutIn       the view (as ch1 left it), the counters lift off; a push down into the grass
 *  PLATE cutIn → cutOut      a rostrum over the plate (plateKeys): it holds still on each framing while its labels
 *                            print and are read; neighbouring framings are joined by eased moves, far ones by
 *                            cuts on the beat (never whips); every framing is
 *                            solved from the layout (solveFrame): labels whole, none in the lyric band:
 *        cutIn               close on Fig. 1, the blade of grass; pull back: the plate laid out
 *        → "A"               Fig. 2, an algae cell, prints and divides 1 → 2 → 4 (PROOF IT'S POSSIBLE …)
 *        "A week with ribosomes"   Fig. 3, the ribosome, prints; the RNA is read through it and the protein
 *                                  chain ticks out, 7.5 amino acids a second (5–10 PER SECOND, a running count)
 *        "the tiny factories in cells"   framed with the cell it works in
 *        (gap)               Fig. 4, the week: seven leaves torn off, DAY 1 … DAY 7
 *        "then it never needs them again"   the ribosome's colour lifts off; Fig. 5 gen. I prints
 *        (instrumental)      gens. II, III, IV, each more crystalline, each discarding the last
 *        "Diamond-hard machines"   Fig. 6, the diamond machine (C, H, O, N legend on "machines")
 *        "the size of cells"       Fig. 7: a swallow's wing beside an airliner's, a cell beside its machine:
 *                                  TO CELLS WHAT AIRPLANES ARE TO BIRDS
 *        "a copy every hour, and then"   the machine doubles across the whole plate, HOUR 1 … 7, 128 machines
 *        "Coils in shapes …"       the swarm flies in and weaves Fig. 8, fifty coils round a twisted torus of
 *                                  plasma (p + ¹¹B → 3 ⁴He); the plate, complete
 *  OUT   cutOut → end        the view again (View 2.5 → 2.9): four fusion plants rise on the hills, one on
 *                            each of "Fusion", "power", "like", "sun's"; the camera pulls back to the locked
 *                            view; a printed inset: FUEL (full: PLENTY) beside HEAT (a thermometer climbing to
 *                            HEAT LIMIT, stopping on "wall"); FUEL ISN'T THE LIMIT. GETTING RID OF THE HEAT IS.
 */

// ───────────────────────────────────────────────────────────── tweakables
/** IN: the push into the grass starts this long after the span start; the tuft it ends on */
const IN_PUSH_START = 0.1;
const GRASS_AT = new THREE.Vector3(0.66, 0.62, 8.05);
const GRASS_FROM = { land: new THREE.Vector3(0.66, 0.72, 9.3), port: new THREE.Vector3(0.66, 0.78, 9.6) };
const GRASS_FOV = { land: 30, port: 44 };
/** IN: the cut onto the plate lands on the first downbeat at least this long after the span starts */
const CUT_IN_MIN = 2.2;
/** OUT: the cut back lands on the downbeat nearest "Fusion" if it is within this window before it */
const CUT_OUT_WINDOW = 0.5;
/** the plate camera: fov per aspect; tilt 0 = square to the plate, as a rostrum camera is (the solved framings assume it); aperture */
const PLATE_FOV = { land: 30, port: 42 };
const TILT = 0;
const APERTURE = 0.01;
/** on the plate the read-along sits low (its baseline at this fraction of the frame) … */
const PLATE_LYRIC = { land: 0.92, port: 0.9 };
/** … and every camera framing keeps the bottom PLATE_BAND of the frame free of labels for it (fraction of the frame) */
const PLATE_BAND = { land: 0.21, port: 0.2 };
/** the framings' safe area: side and top margins (fractions of the frame height) and the room around the content (plate units) */
const SAFE = { side: 0.035, top: 0.04, pad: 0.1, table: 0.5 };
/** the lyric band's sides: the band spans the frame's width less this fraction each side (labels may sit whole in the bottom corners) */
const PLATE_BAND_X = { land: 0.13, port: 0.05 };
let cin_portrait = false;
/** the beat nearest t within CUT_SNAP (set in setup, where the clock is) */
let beatAt: (t: number) => number = (t) => t;
/**
 * The plate camera's moves (s): the reveal of the whole plate, a move between neighbouring framings, a move to or
 * from the whole plate. Framings far apart are joined by a CUT on the nearest beat (within CUT_SNAP s of its word),
 * never a whip: r1 whipped between them in 0.8 s at up to 150 px a frame; now the camera holds still on each.
 */
const MOVE = { reveal: 2.4, near: 1.2, wide: 1.2 };
/** the cut from Fig. 6's close to Fig. 7 lands on the beat nearest this long before "size" (s; both aspects: in 16:9 an eased
 *  tilt down the right half ran at ~42 px a frame and left Fig. 7 only 1.1 s to be read) */
const COMPARE_CUT_LEAD_P = 0.3;
/** Fig. 7's wings at the cut (sweep 10, round 8): their print runs from this long (s) before the cut to Fig. 7 (not from
 *  T.size - 0.55, about 0.3 s after it), but
 *  they are hidden until the cut, so the cut lands on wings already part printed (16:9: the cut from Fig. 6 at 137.73 was
 *  to a still-empty black plate for half a second). 9:16 keeps Fig. 6 in frame, so 0 there. `?wdfig7=0` = the old timing. */
const FIG7_LEAD = { l: 0.27, p: 0 };
const FIG7_LEAD_ON = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdfig7') === '0');
/** 16:9: from a close (Fig. 7's, the coils' push, h ≈ 4 plate units) out to the whole plate (h ≈ 12) for the swarm and for
 *  the plate complete: a cut on the beat (true), as between the other far framings; an eased 1.2 s zoom out ran at 55-70 px
 *  a frame (mv-1213). 9:16 keeps its eased moves (its closes are nearer the whole plate's size). */
const WIDE_BY_CUT = { land: true, port: false, portEnd: true };
const CUT_SNAP = 0.45;
/** a move that changes the frame's size by more than this (log ratio) zooms about a fixed point instead of panning */
const ZOOM_ABOUT = 0.5;
/** 9:16 the coils (sweep 7, window 7), as 16:9's: the whole plate holds while the swarm gathers, then a CUT on the beat
 *  nearest "mind" (the last machine has joined) onto the coils with `room` (x the tightest frame's height), and a slow
 *  push to the close, ending `endLead` s before the cut back to the whole plate on "draw" (WIDE_BY_CUT.portEnd; a cut on
 *  "shapes" showed the flying machines as big soft blobs across the caption and the lyric at this distance). The
 *  frame sits between Fig. 4/5's captions above and Fig. 7's wings below (`clear`), so the coils fill most of its width
 *  (h ~5; it was a 16-tall frame, the coils a third of its width, with the lyric on the bench under the sheet). The coils'
 *  caption and reaction sit in a column under them in 9:16 (v3-plate PORT) so the frame can be that narrow. The coils are
 *  measured by their vertices over the hold (`exact`); `pad` (plate units) leaves room for the lens's perspective (what
 *  stands off the sheet prints larger in a close frame). */
const PORT_COILS = { room: 1.06, pad: 0.08, endLead: 0.15 };
/** 16:9: the whole plate holds while the swarm gathers into Fig. 8, then a CUT on the beat nearest "mind" (after the last
 *  machine has joined the coils) onto the coils with a little room (`room` x the close's height), and a slow push over `dur`
 *  (s) to the close (h ≈ 4, LAND_RIGHT). Both framings keep Fig. 7's row (just under the coils' band) wholly out of the frame
 *  (`clear`). Sweep 7: the old 3.0 s push from the whole plate to the close zoomed about the plate's top right, so Fig. 7's
 *  row slid down under the lyric for ~1 s (145.4-146.6); the room is bounded by the ↑ 52 ADDED label on the left and the
 *  plate's title above, so it stays a gentle push (~8 %: 1.12 found no frame). */
const PUSH_LAND = { dur: 2.2, room: 1.08 };
/** room (plate units) kept between a framing and the figures it must leave wholly out (`Spec.clear`) */
const CLEAR_PAD = 0.06;
/** 9:16 Fig. 7's framing (sweep 7): it may hang off the sheet's foot (the lyric under the sheet, on the bench), with Fig. 6's
 *  machine whole above it (a frame narrow enough for the 2 x 2 grid is ~12 tall, so it holds Fig. 6 too) and its top
 *  under Fig. 4/5's captions (raised 0.1 for it in v3-plate PORT): that only fits between h ~12.2 and ~12.4, so no pad
 *  and a fine search `step`; `xBias` left of centre keeps the machine's caption whole and the grass column out of the
 *  frame (no sliver at the edge). h 12.3 (window 6; was 14.45, and 17.1 before sweep 7) */
const FIG7_PORT_FRAME = { hang: true, pad: 0, xBias: -0.1, step: 0.004 };
/** 9:16's moves to and from the whole plate (s; sweep 7: MOVE.wide's 1.2 s peaked at 30-33 px a frame at 1920 tall, over
 *  the ~25 calm guide): `swarm` out from Fig. 7's frame on "copy" (h 12.2 -> 21.3, a zoom about one point: peaks ~23,
 *  lands as the doubling ends), `coils` in to the coils after "coils" (~22), `end` out to the plate complete, starting
 *  `endAt` s from "draw" (~22; it lands ~0.35 s before the cut to OUT). The swarm's HOUR / MACHINES counter prints once
 *  the move out is `label` of its time along (the frame is most of the way out by then), so the count starts where it
 *  did with the short move. 16:9 cuts (WIDE_BY_CUT). */
const PORT_MOVE = { swarm: 2.3, label: 0.55 };
/** "never" (16:9): room around what the framing holds (plate units): the algae (Fig. 2, which the frame takes in beside the
 * ribosome), the ribosome with its ↑ PROTEIN OUT label (the chain is drawn with instances, which the solver doesn't
 * measure; it folds up under that label, so the label's box covers it) and the tools. It was 0.3 round the ribosome
 * alone, and the frame's top cut the chain and the algae's flagella (131-135, sweep 2026-10-31); a bigger pad now pushes
 * the frame's top into the plate's book line (it then falls back to the whole sheet). 9:16 frames the ribosome and its
 * tools closer already (no pad: a pad there makes the solver fall back to the whole sheet). */
const NEVER_PAD = 0.05;
/** the week's close-up: room around the pad (plate units) */
const WEEK_PAD = 0.45;
/** Fig. 3: amino acids per second (the book: 5–10) */
const ACID_RATE = 7.5;
/** Fig. 4: the first leaf tears this long after the camera arrives on the week, then one every LEAF_GAP */
const LEAF_START = 0.12;
const LEAF_GAP = 0.25;
/** the swarm: doublings (2^n machines), done by "then" + SWARM_END */
const DOUBLINGS = 7;
/** the swarm keeps its machines this far (share of a slot's spacing) clear of the counter label's box */
const SWARM_CLEAR = 0.3;
/** the swarm: a copy buds at its parent's rim this size (share of full) and grows as it slides to its slot */
const BUD_FROM = 0.15;
/** the swarm: copies born in this doubling or later print in their own slots, growing from `BUD_FROM` in place (sweep 10: the
 *  last doublings take a fifth of a second each, and 16, 32 and 64 copies sliding in from parents several slots away
 *  crossed the plate as white feathery smears, 142.0-142.5; the first four doublings still bud from their parents) */
const SWARM_IN_PLACE = 5;
const SWARM_END = 0.15;
/** the swarm into the coils: each machine's flight (s), the stagger across the swarm (s) */
const FLY_DUR = 0.9;
const FLY_STAGGER = 1.1;
/** the swarm into the coils: how far each flight curls round the coils' centre (radians, at its start); 0 = a straight
 * gather (any curl swings the machines at the plate's ends out past its edge) */
const FLY_CURL = 0;
/** OUT: the view's print number across the shot (fractional views blend) and the heat */
const OUT_VIEW = [2.5, 2.9] as const;
const OUT_HEAT = { start: 0.18, perPlant: 0.06, wall: 0.5 };
/** OUT: the thermometer's column (0..1 of its tube): before the plants, per plant, at the wall */
const MERCURY = { start: 0.12, perPlant: 0.12, wall: 0.86 };
/** OUT: where the thermometer stands in its column (0..1; the HEAT LIMIT label sits right of it) */
const THERMO_X = 0.32;
/** OUT: the gauges and caption lift off over this long before the section ends */
const GAUGES_OUT = 0.45;
/** shutter: short on the push into the grass */
const SHUTTER = { IN: 0.3, whip: 0.3, other: 0.5 };

// ───────────────────────────────────────────────────────────── state
let view: View;
let T: V3Times;
let cutIn = 118.22;
let cutOut = 150.09;
let plate: Plate;
const plateRoot = new THREE.Group();
let grass: Fig;
let alga: Alga;
let ribo: Ribosome;
let week: WeekPad;
const tools: { mesh: THREE.Mesh; mats: Mats }[] = [];
let machine: { mesh: THREE.Mesh; mats: Mats };
let bird: Fig;
let plane: Fig;
const cellCopy = new THREE.Group();
let cellMats: Mats = [];
let cmachine: { mesh: THREE.Mesh; mats: Mats };
let swarm: ReturnType<typeof figInstanced>;
let swarmSlots: THREE.Vector2[] = [];
/** each copy's parent: the nearest machine already there when it is born, each parent copying once an hour */
let swarmParent: number[] = [];
let coils: CoilFig;
const coilHolder = new THREE.Group();
let leader: THREE.Mesh;
const N_SWARM = 1 << DOUBLINGS;
/** the swarm machine's reach (its spikes' tips, model units; set in setup) */
let swarmR = 1;

type Shot = 'IN' | 'PLATE' | 'OUT';
const shotAt = (t: number): Shot => (t < cutIn ? 'IN' : t < cutOut ? 'PLATE' : 'OUT');

const place = (o: THREE.Object3D, p: Place, z = 0) => {
  o.position.set(p.x, p.y, z);
  o.scale.setScalar(p.s);
  if (p.rot) o.rotation.z = p.rot;
};

// ───────────────────────────────────────────────────────────── the plate camera

/**
 * The plate camera is a ROSTRUM: it holds still on each framing while its labels print and are read, and makes
 * eased moves between neighbouring framings (a shorter shutter, so type doesn't smear) and cuts on the beat
 * between far ones (MOVE, CUT_SNAP).
 * Each framing is SOLVED at setup from what it must show (frameFor): its figures and labels whole, every label
 * above the lyric band (PLATE_BAND), and any other printed label either wholly in the frame or wholly out of it.
 * So the framing follows the layout: move a figure or a label in v3-plate.ts and the cameras re-frame themselves.
 */
interface Spec {
  /** frame the whole sheet */
  sheet?: boolean;
  figs?: THREE.Object3D[];
  labels?: LabelKey[];
  /** extra room around the content (plate units) */
  pad?: number;
  /** no lyric on screen during this hold: no band */
  noBand?: boolean;
  /** figures that must stay wholly out of the frame (16:9's coils: Fig. 7's row under them) */
  clear?: THREE.Object3D[];
  /** a frame at least this much taller than the tightest one (room around the content without a pad, which would have
   *  the frame take in the labels round it) */
  hMul?: number;
  /** 9:16: a frame shorter than the sheet may hang off the sheet's foot by the lyric band (the band over the bench), so a
   *  figure at the foot is framed close with the lyric under the sheet (sweep 7: Fig. 7; it was a ~17-tall frame) */
  hang?: boolean;
  /** prefer the frame this far right (plate units, < 0: left) of the content's centre, within the room `hMul` gives (9:16
   *  Fig. 7: the grass column whole at the frame's left edge, not a sliver of it) */
  xBias?: number;
  /** the search's size step (share of the tightest frame; default 0.025): a key whose sizes that fit lie in a narrow
   *  window searches finer (9:16 Fig. 7: a frame under Fig. 4/5's captions fits only between h ~12.2 and ~12.4) */
  step?: number;
  /** measure the figures by their vertices, over the whole hold (9:16's coils: they turn; their box-corner bound was 1.4x
   *  their width) */
  exact?: boolean;
}
interface PlateKey {
  /** a name (labels print once the camera arrives: arrive(id)) */
  id: string;
  /** the move starts */
  t: number;
  /** the move's length (0 = a cut) */
  dur: number;
  /** a slow push (no short shutter) */
  slow?: boolean;
  rect?: Rect;
  spec?: Spec;
}
let KEYS: PlateKey[] = [];
let RECTS: Rect[] = [];

function plateKeys(portrait: boolean): PlateKey[] {
  const L = plate.L;
  const cut = (t: number) => beatAt(t);
  const wideCut = portrait ? WIDE_BY_CUT.port : WIDE_BY_CUT.land;
  const fig7 = [bird.group, plane.group, cellCopy, cmachine.mesh];
  // the cut onto the coils, once the last machine of the swarm has joined them (both aspects)
  const coilsCut = cut(Math.max(T.mind, T.coils + 0.1 + FLY_STAGGER + FLY_DUR));
  const endCut = portrait ? WIDE_BY_CUT.portEnd : WIDE_BY_CUT.land;
  const endT = cut(T.draw + 0.1);
  return [
    // the cut from the grass in the view onto the same blade on the plate
    { id: 'grass', t: cutIn, dur: 0, rect: L.cam.grassClose },
    // pull back: the plate laid out (instrumental: no lyric band)
    { id: 'full', t: cutIn + 0.15, dur: MOVE.reveal, spec: { sheet: true, noBand: true } },
    // Fig. 2, an algae cell dividing (a cut, once the whole plate has been seen)
    { id: 'alga', t: cut(cutIn + 0.15 + MOVE.reveal + 0.45), dur: 0, spec: { figs: [alga.group], labels: ['alga', 'proof'] } },
    // "A week with ribosomes, the tiny factories in cells": the ribosome beside the cell it works in (9:16: the
    // ribosome alone, a cut: the upright plate's row is too wide to hold both close; its label says where it works)
    ...(portrait
      ? [
          { id: 'ribo', t: cut(T.a1 - 0.3), dur: 0, spec: { figs: [ribo.group], labels: ['ribosome', 'rate', 'added', 'rna', 'protein'] as LabelKey[] } },
        ]
      : [{ id: 'pair', t: T.a1 - 0.6, dur: MOVE.near, spec: { figs: [alga.group, ribo.group], labels: ['alga', 'proof', 'ribosome', 'rate', 'added', 'rna', 'protein'] as LabelKey[] } }]),
    // the week (a cut)
    { id: 'week', t: cut(T.cells1End - 0.35), dur: 0, spec: { figs: [week.group], labels: ['week'], pad: WEEK_PAD } },
    // "then it never needs them again": the ribosome struck off beside its own tools, generation after generation (a cut;
    // both hold the ↑ PROTEIN OUT label whole, so the chain folded under it isn't cut (9:16 since its larger ribosome, sweep 7);
    // 16:9 holds the algae too, so the flagella aren't cut: NEVER_PAD)
    {
      id: 'never',
      t: cut(T.then1 - 0.2),
      dur: 0,
      spec: portrait
        ? { figs: [ribo.group, ...tools.map((g) => g.mesh)], labels: ['ribosome', 'protein', 'tools', 'gen0', 'gen1', 'gen2', 'gen3'] }
        : { figs: [alga.group, ribo.group, ...tools.map((g) => g.mesh)], labels: ['ribosome', 'protein', 'tools', 'gen0', 'gen1', 'gen2', 'gen3'], pad: NEVER_PAD },
    },
    // Fig. 6, the diamond machine (a cut on the beat: in both plates its close is a long way from the tools; 16:9 holds its
    // band of the right half, LAND_RIGHT in v3-plate.ts)
    { id: 'machine', t: cut(T.diamond - 0.3), dur: 0, spec: { figs: [machine.mesh], labels: ['machine', 'elements'] } },
    // Fig. 7, "the size of cells" (a cut on the beat: from Fig. 6's close (v3-plate.ts PORT) the eased pull back to the
    // whole row ran at ~79 px a frame in 9:16; in 16:9 (LAND_RIGHT) Fig. 7 is the band under Fig. 6)
    // (9:16: Fig. 6's machine is whole in it too: Fig. 7's frame is as tall as from the machine to the foot imprint)
    { id: 'compare', t: cut(T.size - COMPARE_CUT_LEAD_P), dur: 0, spec: { figs: [bird.group, plane.group, cellCopy, cmachine.mesh, ...(portrait ? [machine.mesh] : [])], labels: ['compare', 'cBird', 'cPlane', 'cCell', 'cMachine'], ...(portrait ? FIG7_PORT_FRAME : {}) } },
    // "a copy every hour": the whole plate fills (16:9: a cut, WIDE_BY_CUT)
    { id: 'swarm', t: wideCut ? cut(T.copy - 0.2) : T.copy - 0.2, dur: wideCut ? 0 : PORT_MOVE.swarm, spec: { sheet: true } },
    // Fig. 8, the coils: the whole plate holds while the swarm gathers, then a cut on the beat onto the coils with a little
    // room and a slow push in, on "mind" (16:9 PUSH_LAND, 9:16 PORT_COILS)
    ...(portrait
      ? [
          { id: 'coils', t: coilsCut, dur: 0, spec: { figs: [coilHolder], labels: ['coils', 'reaction'] as LabelKey[], clear: fig7, hMul: PORT_COILS.room, pad: PORT_COILS.pad, exact: true } },
          { id: 'push', t: coilsCut + 0.05, dur: endT - PORT_COILS.endLead - coilsCut - 0.05, slow: true, spec: { figs: [coilHolder], labels: ['coils', 'reaction'] as LabelKey[], clear: fig7, pad: PORT_COILS.pad, exact: true } },
        ]
      : [
          { id: 'coils', t: coilsCut, dur: 0, spec: { figs: [coilHolder], labels: ['coils', 'reaction'] as LabelKey[], clear: fig7, hMul: PUSH_LAND.room } },
          { id: 'push', t: coilsCut + 0.05, dur: PUSH_LAND.dur, slow: true, spec: { figs: [coilHolder], labels: ['coils', 'reaction'] as LabelKey[], clear: fig7 } },
        ]),
    // the plate, complete (a cut on the beat after "draw" in both aspects, WIDE_BY_CUT)
    { id: 'end', t: endT, dur: endCut ? 0 : MOVE.wide, spec: { sheet: true } },
  ];
}

/** the frame (plate units) a rect shows, its safe area, and the lyric band (the bottom of the frame, across the lyric's width) */
function frameOf(r: Rect, aspect: number, band: number, bandX = 0) {
  const w = r.h * aspect;
  const f = { x0: r.x - w / 2, x1: r.x + w / 2, y0: r.y - r.h / 2, y1: r.y + r.h / 2 };
  const s = { x0: f.x0 + SAFE.side * r.h, x1: f.x1 - SAFE.side * r.h, y0: f.y0 + SAFE.top * r.h, y1: f.y1 - SAFE.top * r.h };
  const b = { x0: f.x0 + bandX * w, x1: f.x1 - bandX * w, y0: f.y0, y1: f.y0 + band * r.h };
  return { f, s, b };
}

type Box = { x0: number; y0: number; x1: number; y1: number };
const boxOfLabel = (k: string): Box => {
  const b = plate.label(k).ink;
  return { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h };
};
function boxOfObj(o: THREE.Object3D, into: Box, exact = false): Box {
  o.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  o.traverseVisible((m) => {
    const mesh = m as THREE.Mesh;
    if (!mesh.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || m.name === 'outline') return;
    const g = mesh.geometry;
    if (exact && g.attributes.position) {
      // every vertex (Spec.exact): a twisted shape's box-corner bound is far wider than the shape
      const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld);
        into.x0 = Math.min(into.x0, v.x);
        into.x1 = Math.max(into.x1, v.x);
        into.y0 = Math.min(into.y0, v.y);
        into.y1 = Math.max(into.y1, v.y);
      }
      return;
    }
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox!;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(m.matrixWorld);
      into.x0 = Math.min(into.x0, v.x);
      into.x1 = Math.max(into.x1, v.x);
      into.y0 = Math.min(into.y0, v.y);
      into.y1 = Math.max(into.y1, v.y);
    }
  });
  return into;
}
const union = (a: Box, b: Box): Box => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const inside = (a: Box, s: Box) => a.x0 >= s.x0 && a.x1 <= s.x1 && a.y0 >= s.y0 && a.y1 <= s.y1;

/**
 * Solve one framing: the smallest frame (then the one most centred on its content) whose safe area holds the
 * content whole, with every other printed label either wholly in the safe area or wholly out of the frame. A
 * brute-force search over size and position (cheap, at setup); if nothing fits, the frame grows to take in the
 * labels it would cut.
 */
function solveFrame(spec: Spec, visible: Set<string>, aspect: number, bandIn: number): Rect {
  const L = plate.L;
  const band = spec.noBand ? SAFE.top : bandIn;
  const pad = spec.pad ?? SAFE.pad;
  let B: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  if (spec.sheet) B = { x0: -L.W / 2, y0: -L.H / 2, x1: L.W / 2, y1: L.H / 2 };
  for (const o of spec.figs ?? []) {
    const eb = spec.exact ? EXACT_BOX.get(o) : undefined;
    if (eb) B = union(B, eb);
    else boxOfObj(o, B, spec.exact);
  }
  for (const k of spec.labels ?? []) B = union(B, boxOfLabel(k));
  const grow = (b: Box, p: number): Box => ({ x0: b.x0 - p, y0: b.y0 - p, x1: b.x1 + p, y1: b.y1 + p });
  let C = grow(B, pad);
  const own = new Set<string>(spec.labels ?? []);
  const others = [...visible].filter((k) => !own.has(k)).map(boxOfLabel);
  const clear = (spec.clear ?? []).map((o) => grow(CLEAR_BOX.get(o) ?? boxOfObj(o, { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }), CLEAR_PAD));
  const bandX = spec.noBand ? 0 : cin_portrait ? PLATE_BAND_X.port : PLATE_BAND_X.land;
  const hang = !!spec.hang && cin_portrait;
  const ok = (r: Rect) => {
    const { f, s, b } = frameOf(r, aspect, band, bandX);
    // the frame stays on the sheet (a little of the table may show), unless it is bigger than the sheet
    const w = r.h * aspect;
    if (w < L.W && (f.x0 < -L.W / 2 - SAFE.table || f.x1 > L.W / 2 + SAFE.table)) return false;
    if (r.h < L.H && (f.y0 < -L.H / 2 - SAFE.table - (hang ? band * r.h : 0) || f.y1 > L.H / 2 + SAFE.table)) return false;
    // every other printed label: wholly out of the frame, or whole in its safe area and clear of the lyric
    if (clear.some((cb) => overlaps(cb, f))) return false;
    return others.every((lb) => !overlaps(lb, f) || (inside(lb, s) && !overlaps(lb, b)));
  };
  for (let attempt = 0; attempt < 6; attempt++) {
    const hmin = Math.max((C.y1 - C.y0) / (1 - band - SAFE.top), (C.x1 - C.x0) / (aspect - 2 * SAFE.side)) * (spec.hMul ?? 1);
    const cxC = (C.x0 + C.x1) / 2;
    const cyC = (C.y0 + C.y1) / 2;
    const step = spec.step ?? 0.025;
    for (let hs = 0; hs <= Math.round(0.75 / step); hs++) {
      const h = hmin * (1 + hs * step);
      const w = h * aspect;
      // the centre x and the frame's bottom that keep C inside the safe area
      const xLo = C.x1 + SAFE.side * h - w / 2;
      const xHi = C.x0 - SAFE.side * h + w / 2;
      const bLo = C.y1 + SAFE.top * h - h;
      const bHi = C.y0 - band * h;
      let best: Rect | null = null;
      let bestCost = Infinity;
      const N = 24;
      for (let i = 0; i <= N; i++) {
        for (let j = 0; j <= N; j++) {
          const cx = lerp(xLo, xHi, i / N);
          const fb = lerp(bLo, bHi, j / N);
          const r = { x: cx, y: fb + h / 2, h };
          if (!ok(r)) continue;
          // prefer the content centred in the safe area
          const safeCy = fb + band * h + (h * (1 - band - SAFE.top)) / 2;
          // and as little of the table past the sheet's edge as possible; a frame taller than the sheet shows its table
          // under the band, as far as the labels above let it rise (sweep 7, 9:16's Fig. 7: the analogy's caption sits at
          // the sheet's foot, so no frame under the sheet's height keeps the band under it, and centring the content
          // dropped that frame ~40 % onto the bench, the plate in the top half over an empty band; now y -5.27, was -6.80)
          const table = w < L.W ? Math.max(0, -L.W / 2 - (cx - w / 2)) + Math.max(0, cx + w / 2 - L.W / 2) : 0;
          const tableY = h >= L.H || hang ? Math.max(0, -L.H / 2 - (fb + band * h)) + Math.max(0, fb + h - L.H / 2) : 0;
          const cost = Math.abs(cx - cxC - (spec.xBias ?? 0)) + Math.abs(safeCy - cyC) + (table + tableY) * 3;
          if (cost < bestCost) {
            bestCost = cost;
            best = r;
          }
        }
      }
      if (best) return best;
    }
    // nothing fits: take in the labels the tightest frame would cut, and try again
    const h = hmin;
    const r = { x: cxC, y: C.y0 - band * h + h / 2, h };
    const { f, s, b } = frameOf(r, aspect, band, bandX);
    for (const [i, lb] of others.entries()) if (overlaps(lb, f) && (!inside(lb, s) || overlaps(lb, b))) {
      C = union(C, grow(lb, SAFE.pad * 0.5));
      if (typeof location !== 'undefined' && location.search.includes('wdcdebug')) console.warn('[wd-c] grow for', [...visible].filter((k) => !own.has(k))[i], JSON.stringify(B));
    }
  }
  const h = Math.max((C.y1 - C.y0) / (1 - band - SAFE.top), (C.x1 - C.x0) / (aspect - 2 * SAFE.side));
  return { x: (C.x0 + C.x1) / 2, y: C.y0 - band * h + h / 2, h };
}

/** each `Spec.clear` figure's box over every hold that lists it (the machine turns: one box for all those framings, so the
 *  arrival and the push agree on where Fig. 7's row is) */
const CLEAR_BOX = new Map<THREE.Object3D, Box>();
/** each `Spec.exact` figure's vertex box over every hold that lists it */
const EXACT_BOX = new Map<THREE.Object3D, Box>();

/** solve every key (at setup): the labels printed during each hold decide what may not be cut */
function solveKeys(cin: Cinema) {
  cin_portrait = cin.portrait;
  KEYS = plateKeys(cin.portrait);
  const band = cin.portrait ? PLATE_BAND.port : PLATE_BAND.land;
  plateRoot.updateMatrixWorld(true);
  CLEAR_BOX.clear();
  EXACT_BOX.clear();
  KEYS.forEach((k, i) => {
    if (!k.spec?.clear && !k.spec?.exact) return;
    const a = k.slow ? k.t : k.t + k.dur;
    const b = i + 1 < KEYS.length ? KEYS[i + 1].t : cutOut;
    for (let u = 0; u <= 1; u += 0.125) {
      posePlate(lerp(a, Math.max(a, b - 0.02), u));
      plateRoot.updateMatrixWorld(true);
      for (const o of k.spec.clear ?? []) {
        const cb = CLEAR_BOX.get(o) ?? { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
        boxOfObj(o, cb);
        CLEAR_BOX.set(o, cb);
      }
      if (k.spec.exact) for (const o of k.spec.figs ?? []) {
        const eb = EXACT_BOX.get(o) ?? { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
        boxOfObj(o, eb, true);
        EXACT_BOX.set(o, eb);
      }
    }
  });
  RECTS = KEYS.map((k, i) => {
    if (k.rect) return k.rect;
    const a = k.slow ? k.t : k.t + k.dur;
    const b = i + 1 < KEYS.length ? KEYS[i + 1].t : cutOut;
    const visible = new Set<string>();
    // what each sample shows; the figures' boxes are taken at the hold's end (the algae cell has divided by then)
    for (const u of [0, 0.5, 1]) {
      posePlate(lerp(a, Math.max(a, b - 0.02), u));
      plateRoot.updateMatrixWorld(true);
      for (const [key, lab] of plate.labels) if (lab.mesh.visible && lab.mat.uniforms.uPrint.value > 0.04) visible.add(key as string);
    }
    return solveFrame(k.spec!, visible, cin.aspect, band);
  });
  if (typeof location !== 'undefined' && location.search.includes('wdcdebug')) console.warn('[wd-c] ink', JSON.stringify([...plate.labels].map(([k, l]) => [k, +l.ink.x.toFixed(2), +(l.ink.x + l.ink.w).toFixed(2), +l.ink.y.toFixed(2), +(l.ink.y + l.ink.h).toFixed(2)])));
  if (typeof location !== 'undefined' && location.search.includes('wdcdebug')) {
    // the figures' boxes (plate units) on Fig. 7's hold, for laying out the plate
    posePlate(T.size + 0.6);
    plateRoot.updateMatrixWorld(true);
    const E = () => ({ x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
    const figs: [string, THREE.Object3D][] = [['grass', grass.group], ['machine', machine.mesh], ['bird', bird.group], ['plane', plane.group], ['cell', cellCopy], ['cmachine', cmachine.mesh], ['coils', coilHolder]];
    console.warn('[wd-c] figs', JSON.stringify(figs.map(([n, o]) => { const b = boxOfObj(o, E()); return [n, +b.x0.toFixed(2), +b.x1.toFixed(2), +b.y0.toFixed(2), +b.y1.toFixed(2)]; })));
    posePlate(T.dream);
    plateRoot.updateMatrixWorld(true);
    const cb = boxOfObj(coilHolder, E());
    // vertex-exact, with the nearest z (the plate camera's perspective enlarges what stands off the sheet)
    const ex = { ...E(), z: -Infinity };
    const v = new THREE.Vector3();
    coilHolder.traverseVisible((m) => {
      const g = (m as THREE.Mesh).geometry;
      if (!(m as THREE.Mesh).isMesh || !g?.attributes.position) return;
      const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld);
        ex.x0 = Math.min(ex.x0, v.x); ex.x1 = Math.max(ex.x1, v.x); ex.y0 = Math.min(ex.y0, v.y); ex.y1 = Math.max(ex.y1, v.y); ex.z = Math.max(ex.z, v.z);
      }
    });
    console.warn('[wd-c] coils box', JSON.stringify([+cb.x0.toFixed(2), +cb.x1.toFixed(2), +cb.y0.toFixed(2), +cb.y1.toFixed(2)]), 'exact', JSON.stringify([ex.x0, ex.x1, ex.y0, ex.y1, ex.z].map((x) => +x.toFixed(2))));
  }
  if (typeof location !== 'undefined' && location.search.includes('wdcdebug')) console.warn('[wd-c] plate keys', JSON.stringify(KEYS.map((k, i) => [k.id, +k.t.toFixed(2), +(k.t + k.dur).toFixed(2), RECTS[i].x.toFixed(2), RECTS[i].y.toFixed(2), RECTS[i].h.toFixed(2)])));
}

/** the plate camera's frame at sub-time t (a cut key switches on the FRAME's time ft, so no frame straddles it) */
function rectAt(t: number, ft = t): Rect {
  let cur = RECTS[0];
  for (let i = 0; i < KEYS.length; i++) {
    const k = KEYS[i];
    if (k.dur > 0 ? t < k.t : ft < k.t) break;
    const target = RECTS[i];
    const u = k.dur > 0 ? minJerk(seg(t, k.t, k.t + k.dur)) : 1;
    // zoom in log space so pushes feel even
    const h = Math.exp(lerp(Math.log(cur.h), Math.log(target.h), u));
    const zr = Math.log(target.h / cur.h);
    if (Math.abs(zr) > ZOOM_ABOUT) {
      // a big change of size: zoom about the one point that keeps its place on screen from the first framing to the
      // last (no pan on top of the zoom: r1's reveal panned 6 plate units while it zoomed, 150 px a frame)
      const px = (cur.x * target.h - target.x * cur.h) / (target.h - cur.h);
      const py = (cur.y * target.h - target.y * cur.h) / (target.h - cur.h);
      cur = { x: px + (cur.x - px) * (h / cur.h), y: py + (cur.y - py) * (h / cur.h), h };
    } else cur = { x: lerp(cur.x, target.x, u), y: lerp(cur.y, target.y, u), h };
  }
  return cur;
}

/** is the camera making a quick move at t (the shutter shortens) */
function whipping(t: number) {
  return KEYS.some((k) => !k.slow && k.dur > 0 && t > k.t + 0.02 && t < k.t + k.dur - 0.02);
}

function plateCam(cin: Cinema, t: number, ft = t) {
  const r = rectAt(t, ft);
  const fov = cin.portrait ? PLATE_FOV.port : PLATE_FOV.land;
  const d = r.h / 2 / Math.tan((fov * Math.PI) / 360);
  const target = new THREE.Vector3(r.x, r.y, 0);
  // the faintest breath of drift (well under a pixel a frame), and the tilt
  const dx = Math.sin(t * 0.23) * r.h * 0.0025;
  const dy = Math.sin(t * 0.19 + 1.1) * r.h * 0.002;
  const pos = new THREE.Vector3(r.x + dx, r.y - Math.sin(TILT) * d + dy, Math.cos(TILT) * d);
  cin.shot(pos, target, { fov, aperture: APERTURE * r.h, focus: pos.distanceTo(target) });
}

// ───────────────────────────────────────────────────────────── the plate's state over time

const sm = (t: number, a: number, b: number) => smooth(seg(t, a, b));
/** when the plate camera arrives at key i (its labels print once it holds still) */
const arrive = (id: string) => {
  const k = KEYS.find((x) => x.id === id);
  return k ? k.t + k.dur : cutIn;
};
/** when the camera is share u of the way (in time) through key i's move (a cut: its time) */
const along = (id: string, u: number) => {
  const k = KEYS.find((x) => x.id === id);
  return k ? k.t + u * k.dur : cutIn;
};

function genTimes() {
  const d = (T.diamond - 0.25 - T.l1End) / 2.4;
  return [T.needs, T.l1End, T.l1End + d, T.l1End + 2 * d];
}

function leafTimes() {
  return Array.from({ length: 7 }, (_, k) => arrive('week') + LEAF_START + k * LEAF_GAP);
}

/** the swarm's hours (float) at t */
const hoursAt = (t: number) => DOUBLINGS * seg(t, T.copy, T.then2 + SWARM_END);

/** the hex slots the swarm fills, nearest the machine first, clipped to the black ground */
function buildSlots() {
  const L = plate.L;
  const sp = L.swarm.spacing;
  const x0 = -L.W / 2 + L.inset[0] + sp * 0.45;
  const x1 = L.W / 2 - L.inset[2] - sp * 0.45;
  const y0 = -L.H / 2 + L.inset[1] + sp * 0.45;
  const y1 = L.H / 2 - L.inset[3] - sp * 0.45;
  const pts: THREE.Vector2[] = [];
  const dy = sp * 0.866;
  for (let r = 0; ; r++) {
    const y = y0 + r * dy;
    if (y > y1) break;
    for (let x = x0 + (r % 2 ? sp / 2 : 0); x <= x1; x += sp) pts.push(new THREE.Vector2(x, y));
  }
  // no slot under the HOUR / MACHINES counter (sweep 7: the swarm grew over it and hid the count it was counting);
  // a slot is out if a machine there would reach into the label's box
  const B = L.labels.swarm;
  const r = SWARM_CLEAR * sp;
  const free = pts.filter((p) => p.x < B.x - r || p.x > B.x + B.w + r || p.y < B.y - r || p.y > B.y + B.h + r);
  const c = new THREE.Vector2(L.machine.x, L.machine.y);
  free.sort((a, b) => a.distanceTo(c) - b.distanceTo(c));
  return free.slice(0, N_SWARM);
}

/**
 * Who copies whom: in hour g the 2^(g-1) machines already there each make one copy, and every copy buds off the
 * NEAREST of them (a greedy match), so it slides one slot over to its own place. (r1 sent copy k out of copy
 * k - 2^(g-1), often across the plate, through the machines already there, in a blur.)
 */
function buildParents(slots: THREE.Vector2[]) {
  const parent = [0];
  for (let g = 1; 1 << (g - 1) < slots.length; g++) {
    const n = 1 << (g - 1);
    const used = new Set<number>();
    for (let k = n; k < Math.min(2 * n, slots.length); k++) {
      let best = 0;
      let bd = Infinity;
      for (let p = 0; p < n; p++) {
        if (used.has(p)) continue;
        const d = slots[p].distanceTo(slots[k]);
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
      used.add(best);
      parent[k] = best;
    }
  }
  return parent;
}

function poseSwarm(t: number) {
  const L = plate.L;
  const h = hoursAt(t);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const inst = swarm.inst;
  const flyStart = T.coils + 0.1;
  const coilW = coils.targets;
  const holderM = coilHolder.matrixWorld;
  for (let k = 0; k < N_SWARM; k++) {
    // born in hour g (copy k comes from copy k - 2^(g-1)), sliding out of its parent to its own slot
    const g = k === 0 ? 0 : Math.floor(Math.log2(k)) + 1;
    const born = g === 0 ? 0 : g - 1;
    const u = k === 0 ? 1 : minJerk(seg(h, born, born + 0.85));
    const parent = swarmParent[k] ?? 0;
    const from = swarmSlots[parent];
    const to = swarmSlots[k];
    // a copy buds at its parent's rim (their spikes' tips touching) and grows as it slides to its slot (sweep 7: it
    // was born half-size inside the parent and slid out through its shell)
    const grow = BUD_FROM + (1 - BUD_FROM) * u;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy) || 1;
    const r0 = swarmR * L.swarm.s * (1 + BUD_FROM);
    const along = k === 0 ? 0 : g >= SWARM_IN_PLACE ? dist : lerp(Math.min(r0, dist), dist, u);
    let x = k === 0 ? to.x : from.x + (dx / dist) * along;
    let y = k === 0 ? to.y : from.y + (dy / dist) * along;
    let z = 0;
    let s = L.swarm.s * (k === 0 || h >= born ? grow : 0);
    if (k > 0 && h < born) s = 0;
    // into the coils: each flies to a point on a coil, shrinking as it arrives
    const fs = flyStart + (k / N_SWARM) * FLY_STAGGER;
    const fu = seg(t, fs, fs + FLY_DUR);
    if (fu > 0) {
      const tgt = coilW[(k * 2) % coilW.length].clone().applyMatrix4(holderM);
      const f = minJerk(fu);
      // a slight curl as they gather (FLY_CURL), always turning toward the plate's middle row so no flight leaves
      // the sheet (r1 curled 1.6 rad either way: the far ones swung off the plate and across the lyric)
      const cx = L.coils.x;
      const cy = L.coils.y;
      const ang = (1 - f) * FLY_CURL * (Math.sign((cx - x) * (y - cy)) || 1);
      const mx = lerp(x, tgt.x, f);
      const my = lerp(y, tgt.y, f);
      const rx = mx - cx;
      const ry = my - cy;
      x = cx + rx * Math.cos(ang) - ry * Math.sin(ang);
      y = cy + rx * Math.sin(ang) + ry * Math.cos(ang);
      z = f * 0.2;
      s *= 1 - f * 0.92;
      if (fu >= 1) s = 0;
    }
    e.set(0.4 + t * 0.6 + k * 0.7, t * 0.45 + k * 1.3, k * 0.37);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s));
    swarm.mesh.setMatrixAt(k, m);
    inst.setX(k, s > 0 ? 1 : 0);
  }
  swarm.mesh.instanceMatrix.needsUpdate = true;
  inst.needsUpdate = true;
  swarm.mesh.visible = t >= T.copy - 0.05 && t < T.coils + FLY_STAGGER + FLY_DUR + 0.3;
}

function posePlate(t: number, ft = t) {
  const L = plate.L;
  const lab = (k: string, v: number) => plate.label(k).print(v);
  // the furniture is printed
  for (const k of ['book', 'plate', 'drawn', 'printed', 'title']) lab(k, 1);
  // Fig. 1 and 2
  setPrint(grass.mats, 1);
  lab('grass', sm(t, arrive('full'), arrive('full') + 0.4));
  const pa = sm(t, cutIn + 0.55, cutIn + 1.6);
  setPrint(alga.mats, pa);
  alga.group.visible = pa > 0.001;
  alga.pose(t, 2 * seg(t, cutIn + 2.5, T.a1 - 0.15));
  lab('alga', sm(t, arrive('full') + 0.1, arrive('full') + 0.5));
  lab('proof', sm(t, arrive('alga'), arrive('alga') + 0.4));
  // Fig. 3 the ribosome
  const pr = sm(t, T.a1 - 0.5, T.a1 + 0.6);
  const gr = 0.88 * sm(t, T.never, T.never + 0.8);
  setPrint(ribo.mats, pr, gr);
  ribo.group.visible = pr > 0.001;
  ribo.pose(t, Math.max(0, Math.min(t, T.never) - T.ribosomes) * ACID_RATE);
  lab('ribosome', sm(t, T.ribosomes - 0.3, T.ribosomes + 0.2));
  lab('rate', sm(t, T.ribosomes + 0.1, T.ribosomes + 0.5));
  lab('added', sm(t, T.ribosomes, T.ribosomes + 0.3));
  lab('rna', sm(t, T.factories - 0.25, T.factories + 0.15));
  lab('protein', sm(t, T.factories - 0.1, T.factories + 0.3));
  // the magnified-from leader: a dotted ring on the cell, lines to the ribosome
  (leader.material as THREE.ShaderMaterial).uniforms.uPrint.value = sm(t, T.cells1 - 0.15, T.cells1 + 0.3) * (1 - sm(t, T.cells1End + 0.4, T.cells1End + 0.9));
  leader.visible = !plate.portrait && (leader.material as THREE.ShaderMaterial).uniforms.uPrint.value > 0.001;
  // Fig. 4 the week: printed by the cut to it and hidden before it (on the frame's time, as the cut is): its print-in
  // used to show in the shot before, half cut at the frame's bottom under the read-along (16:9 126.7-127.1)
  week.print(ft >= arrive('week') ? sm(t, arrive('week') - 0.45, arrive('week')) : 0);
  week.pose(t, leafTimes());
  lab('week', sm(t, arrive('week'), arrive('week') + 0.35));
  // Fig. 5 the tools, generation by generation
  const gt = genTimes();
  tools.forEach((g, k) => {
    const p = sm(t, gt[k] - 0.1, gt[k] + 0.55);
    const gh = k < 3 ? 0.78 * sm(t, gt[k + 1] + 0.15, gt[k + 1] + 0.7) : 0;
    setPrint(g.mats, p, gh);
    g.mesh.visible = p > 0.001;
    g.mesh.rotation.set(0.35 + Math.sin(t * 0.3 + k) * 0.1, t * (0.3 + k * 0.08) + k, 0);
    lab(`gen${k}`, p);
  });
  lab('tools', sm(t, gt[0] - 0.1, gt[0] + 0.35));
  // Fig. 6 the machine (it becomes the swarm's first copy on "copy")
  const pm = sm(t, T.diamond - 0.3, T.diamond + 0.7);
  setPrint(machine.mats, pm);
  const shrink = sm(t, T.copy - 0.1, T.copy + 0.3);
  machine.mesh.visible = pm > 0.001 && shrink < 0.999;
  place(machine.mesh, { ...L.machine, s: lerp(L.machine.s, L.swarm.s * 0.55, shrink) }, 0);
  machine.mesh.rotation.set(0.3 + Math.sin(t * 0.21) * 0.12, t * 0.32, 0.1);
  lab('machine', sm(t, arrive('machine'), arrive('machine') + 0.4) * (1 - sm(t, T.copy, T.copy + 0.3)));
  lab('elements', sm(t, T.machines - 0.1, T.machines + 0.35) * (1 - sm(t, T.copy, T.copy + 0.3)));
  // Fig. 7 the comparison
  // (the wings print once the cut to Fig. 7 has landed, not into the bottom of Fig. 6's close)
  const pwFrom = Math.max(T.size - 0.55, arrive('compare'));
  // FIG7_LEAD: the print starts `lead` before, the wings show from pwFrom (the cut) on
  // (on the frame's time, as the cut is: week.print does the same)
  const lead = FIG7_LEAD_ON ? (cin_portrait ? FIG7_LEAD.p : FIG7_LEAD.l) : 0;
  const cutAt = arrive('compare');
  const pw = lead === 0 ? sm(t, pwFrom, pwFrom + 0.8) : ft >= cutAt ? sm(t, cutAt - lead, cutAt - lead + 0.8) : 0;
  const pc = sm(t, T.cells2 - 0.6, T.cells2 + 0.15);
  setPrint(bird.mats, pw);
  setPrint(plane.mats, pw);
  setPrint(cellMats, pc);
  setPrint(cmachine.mats, pc);
  bird.group.visible = plane.group.visible = pw > 0.001;
  cellCopy.visible = cmachine.mesh.visible = pc > 0.001;
  cmachine.mesh.rotation.set(0.3, t * 0.32, 0.1);
  for (const k of ['cBird', 'cPlane']) lab(k, sm(t, arrive('compare'), arrive('compare') + 0.35));
  for (const k of ['cCell', 'cMachine']) lab(k, pc * sm(t, arrive('compare'), arrive('compare') + 0.35));
  lab('compare', sm(t, arrive('compare') + 0.1, arrive('compare') + 0.5));
  // the swarm
  poseSwarm(t);
  const swarmLab = along('swarm', PORT_MOVE.label);
  lab('swarm', sm(t, swarmLab - 0.2, swarmLab + 0.15) * (1 - sm(t, T.coils + 0.5, T.coils + 0.9)));
  // Fig. 8 the coils
  coils.group.rotation.set(0, 0.6 + t * 0.16, 0);
  const pcoil = sm(t, T.coils + 0.45, T.shapes + 1.0);
  const pplasma = sm(t, T.human - 0.3, T.mind + 0.4);
  setPrint(coils.coilMats, pcoil);
  setPrint(coils.plasmaMats, pplasma);
  coilHolder.visible = pcoil > 0.001 || pplasma > 0.001;
  lab('coils', sm(t, arrive('coils'), arrive('coils') + 0.4));
  lab('reaction', sm(t, T.dream - 0.3, T.dream + 0.15));
}

// ───────────────────────────────────────────────────────────── OUT: the view with its fusion plants

/** fusion (0..1): plant k rises to finish on word k ("Fusion", "power", "like", "sun's") */
function fusionAt(t: number) {
  const W = [T.fusion, T.power, T.like, T.suns];
  let f = 0;
  W.forEach((w, k) => {
    f += 0.25 * minJerk(seg(t, w - 0.4, w + 0.2));
  });
  return f;
}
const plantsAt = (t: number) => fusionAt(t) * 4;

function mercuryAt(t: number) {
  const base = MERCURY.start + MERCURY.perPlant * plantsAt(t);
  const top = base + (MERCURY.wall - (MERCURY.start + 4 * MERCURY.perPlant)) * minJerk(seg(t, T.heats, T.wall + 0.12));
  return Math.min(MERCURY.wall, top);
}

function outCam(cin: Cinema, t: number) {
  const k = minJerk(seg(t, cutOut + 0.5, T.heats - 0.1));
  // an arc: the view turns from the far hills to the near birds at an even rate (a target lerp bunched the whole
  // turn into the move's last half second); no shake on "wall" (the thermometer's stop is the hit)
  shoot(cin, arcPose(closePose(cin, 'hills'), viewCamPose(cin), k));
}

/** the printed inset of the two gauges (FUEL beside HEAT) and the caption under them */
function drawGauges(cin: Cinema, t: number) {
  const c = cin.hud;
  // prints on after "Fusion"; lifts off in the last GAUGES_OUT s (ch2 opens on the bare view)
  const show = sm(t, T.fusion + 0.2, T.fusion + 0.7) * (1 - sm(t, T.end - GAUGES_OUT, T.end));
  if (show <= 0) return;
  const B = countersBox(cin);
  const box = cin.portrait ? { x: B.x, y: B.y, w: B.w * 0.62, h: B.h } : { x: B.x + B.w * 0.12, y: B.y, w: B.w * 0.62, h: B.h * 0.74 };
  c.save();
  c.globalAlpha = show;
  // the inset's sheet: washi with a double keyline (a koma-e, as the counters' is)
  c.fillStyle = '#F3E9D0';
  c.fillRect(box.x, box.y, box.w, box.h);
  c.globalAlpha = show * 0.7;
  c.fillStyle = c.createPattern(paperTex(), 'repeat')!;
  c.fillRect(box.x, box.y, box.w, box.h);
  c.globalAlpha = show;
  const b = Math.max(2, box.h * 0.012);
  c.strokeStyle = WD.sumi;
  c.lineWidth = b * 1.6;
  c.strokeRect(box.x + b * 2, box.y + b * 2, box.w - b * 4, box.h - b * 4);
  c.lineWidth = b * 0.6;
  c.strokeRect(box.x + b * 4.5, box.y + b * 4.5, box.w - b * 9, box.h - b * 9);
  const pad = b * 9;
  const inner = { x: box.x + pad, y: box.y + pad, w: box.w - pad * 2, h: box.h - pad * 2 };
  const colW = inner.w / 2;
  const labH = inner.h * 0.15;
  const noteH = inner.h * 0.13;
  const tubeTop = inner.y + labH + inner.h * 0.04;
  const tubeBot = inner.y + inner.h - noteH - inner.h * 0.04;
  // FUEL: a tank gauge, full
  gauge(c, inner.x, colW, tubeTop, tubeBot, 1, WD.prussian, false, t);
  // HEAT: a thermometer with the limit ruled near its top
  const lim = tubeBot - (tubeBot - tubeTop) * MERCURY.wall;
  // the thermometer stands left of centre in its column; the limit is ruled across it and labelled to its right
  gauge(c, inner.x + colW, colW, tubeTop, tubeBot, mercuryAt(t), WD.vermilion, true, t, THERMO_X);
  c.strokeStyle = WD.vermilion;
  c.lineWidth = b * 1.2;
  c.beginPath();
  c.moveTo(inner.x + colW * (1 + THERMO_X - 0.16), lim);
  c.lineTo(inner.x + colW * 1.98, lim);
  c.stroke();
  const hitK = hit(t, T.wall, 0.25);
  c.fillStyle = WD.vermilion;
  const lx = inner.x + colW * (1 + THERMO_X + 0.2);
  const rl = fitText(c, SHARED.counters.limit, { x: lx, y: lim - labH * 1.25, w: inner.x + colW * 2 - lx, h: labH * 1.15 }, { id: 'world/v3/gauge/limit', family: 'Fraunces', weight: 700, maxSize: labH * (0.42 + 0.08 * hitK), minSize: 8, upper: true, tracking: 0.06, align: 'left', valign: 'bottom', maxLines: 2, padding: 1 });
  drawFitted(c, rl);
  // labels
  c.fillStyle = WD.sumi;
  const lf = (text: string, x: number, id: string) => {
    const r = fitText(c, text, { x, y: inner.y, w: colW, h: labH }, { id, family: 'Fraunces', weight: 700, maxSize: labH * 0.8, minSize: 8, upper: true, tracking: 0.1, align: 'center', valign: 'middle', maxLines: 1, padding: 1 });
    drawFitted(c, r);
  };
  lf(C_V3.fuel, inner.x, 'world/v3/gauge/fuel');
  lf(C_V3.heat, inner.x + colW, 'world/v3/gauge/heat');
  c.fillStyle = WD.prussian;
  const rn = fitText(c, C_V3.fuelNote, { x: inner.x, y: inner.y + inner.h - noteH, w: colW, h: noteH }, { id: 'world/v3/gauge/plenty', family: 'Fraunces', weight: 600, italic: true, maxSize: noteH * 0.8, minSize: 8, align: 'center', valign: 'middle', maxLines: 1, padding: 1 });
  drawFitted(c, rn);
  c.restore();
  // the caption slip, on "heat's"
  const cap = sm(t, T.heats - 0.1, T.heats + 0.35) * (1 - sm(t, T.end - GAUGES_OUT, T.end));
  if (cap > 0) {
    const cb = cin.portrait ? { x: B.x, y: B.y + B.h + 14, w: B.w, h: B.h * 0.36 } : { x: box.x, y: box.y + box.h + 12, w: box.w, h: box.h * 0.36 };
    slip(c, cb, C_V3.caption, { id: 'world/v3/caption', reveal: cap, size: cin.portrait ? 44 : 40, maxLines: 2 });
  }
}

let PAPER: HTMLCanvasElement | null = null;
const paperTex = () => (PAPER ??= paperCanvas(512, 512, { base: '#F3E9D0', seed: 77 }));

/** one printed gauge: a glass tube with a bulb (thermometer) or a tank (fuel), filled to `level` */
function gauge(c: CanvasRenderingContext2D, x: number, w: number, top: number, bot: number, level: number, ink: string, bulb: boolean, t: number, at = 0.5) {
  const cx = x + w * at;
  const tw = Math.min(w * (bulb ? 0.2 : 0.42), (bot - top) * 0.2);
  const bR = tw * 1.15;
  const tubeBot = bulb ? bot - bR * 1.6 : bot;
  // the fill (a printed colour block with a little wobble at its edge)
  const fillTop = tubeBot - (tubeBot - top) * level;
  c.fillStyle = ink;
  c.fillRect(cx - tw / 2 + 2, fillTop, tw - 4, tubeBot - fillTop);
  if (bulb) {
    c.beginPath();
    c.arc(cx, bot - bR, bR, 0, Math.PI * 2);
    c.fill();
  }
  // the meniscus shimmers in the heat
  if (bulb) {
    c.strokeStyle = 'rgba(255,240,220,0.5)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(cx - tw / 2 + 4, fillTop + 3 + Math.sin(t * 9) * 1.2);
    c.lineTo(cx + tw / 2 - 4, fillTop + 3 - Math.sin(t * 9) * 1.2);
    c.stroke();
  }
  // the keyline of the glass, and its ticks
  c.strokeStyle = WD.sumi;
  c.lineWidth = Math.max(2, tw * 0.09);
  c.beginPath();
  c.moveTo(cx - tw / 2, tubeBot);
  c.lineTo(cx - tw / 2, top + tw / 2);
  c.arc(cx, top + tw / 2, tw / 2, Math.PI, 0);
  c.lineTo(cx + tw / 2, tubeBot);
  if (bulb) {
    const a = Math.asin(Math.min(1, tw / 2 / bR));
    c.moveTo(cx + tw / 2, tubeBot);
    c.arc(cx, bot - bR, bR, -Math.PI / 2 + a, -Math.PI / 2 - a + Math.PI * 2);
  } else {
    c.lineTo(cx - tw / 2, tubeBot);
  }
  c.stroke();
  c.lineWidth = Math.max(1.2, tw * 0.05);
  for (let i = 1; i < 10; i++) {
    const y = tubeBot - ((tubeBot - top) * i) / 10;
    c.beginPath();
    c.moveTo(cx + tw / 2 + 3, y);
    c.lineTo(cx + tw / 2 + (i % 5 ? 9 : 16), y);
    c.stroke();
  }
}

// ───────────────────────────────────────────────────────────── the section

/** the ch1 state the section opens on (so the cut from ch1 is seamless) */
let ch1T: ReturnType<typeof chorusTimes>;

const section: CinemaSection = {
  async setup(ctx) {
    await loadFonts();
    T = v3Times(ctx);
    ch1T = chorusTimes(ctx, 'ch1');
    cutIn = downbeatNear(ctx, T.start + CUT_IN_MIN + 0.3);
    if (cutIn < T.start + CUT_IN_MIN) cutIn = downbeatNear(ctx, cutIn + 3.6);
    const db = downbeatNear(ctx, T.fusion);
    cutOut = db <= T.fusion && T.fusion - db < CUT_OUT_WINDOW ? db : T.fusion - 0.12;
    beatAt = (t) => beatNear(ctx, t, CUT_SNAP);
    view = new View();
    ctx.group.add(view.group);
    // the plate
    const portrait = ctx.cin.portrait;
    plate = new Plate(portrait);
    plateRoot.add(plate.group);
    const L = plate.L;
    grass = grassTuft(portrait ? 8.4 : 6.6, portrait ? TUFT.portSpread : 1);
    place(grass.group, L.grass);
    alga = new Alga();
    place(alga.group, L.alga);
    ribo = new Ribosome();
    place(ribo.group, L.ribosome);
    week = new WeekPad();
    place(week.group, L.week);
    [0.12, 0.42, 0.72, 1].forEach((r, k) => {
      const g = figMesh(machineGeo({ regular: r, detail: 1, seed: 90 + k, atoms: k === 3, spines: true }), { ...MACHINE_STONES, rim: 0.25 + 0.35 * r, seed: 91 + k, s1: k < 2 ? '#F1E3C9' : MACHINE_STONES.s1, s2: k < 2 ? LITHO.ochre : MACHINE_STONES.s2, s3: k < 2 ? LITHO.sepia : MACHINE_STONES.s3 }, { width: 1.0 });
      place(g.mesh, L.tools[k]);
      plateRoot.add(g.mesh);
      tools.push(g);
    });
    machine = figMesh(machineGeo({ regular: 1, detail: 2, seed: 7, atoms: true }), MACHINE_STONES, { width: 1.5 });
    plateRoot.add(machine.mesh);
    bird = birdWing();
    centreFig(bird.group);
    place(bird.group, L.bird);
    plane = planeWing();
    centreFig(plane.group);
    place(plane.group, L.plane);
    // the comparison's cell: a second, still algae cell (same model, its own materials)
    const c2 = new Alga();
    c2.pose(0, 0);
    cellCopy.add(c2.group);
    cellMats = c2.mats;
    place(cellCopy, L.cell);
    cmachine = figMesh(machineGeo({ regular: 1, detail: 1, seed: 8, atoms: true }), MACHINE_STONES, { width: 1.1 });
    place(cmachine.mesh, L.cmachine);
    // the swarm: the hourly machine, 2^DOUBLINGS of them, drawn in front of everything on the plate
    const swarmGeo = machineGeo({ regular: 1, detail: 1, seed: 9, atoms: true });
    swarmGeo.computeBoundingSphere();
    swarmR = swarmGeo.boundingSphere!.radius * 0.92;
    swarm = figInstanced(swarmGeo, N_SWARM, { ...MACHINE_STONES, plateZ: 0.9 }, { width: 1.0 });
    for (const m of swarm.mats) m.uniforms.uPlateZ.value = 0.9;
    swarmSlots = buildSlots();
    swarmParent = buildParents(swarmSlots);
    // the coils
    coils = coilTorus();
    coils.group.rotation.set(0, 0, 0);
    coilHolder.add(coils.group);
    coilHolder.rotation.x = 0.55;
    place(coilHolder, L.coils);
    coilHolder.rotation.x = 0.55;
    // the leader from the cell to the ribosome (a dotted ring and two lines, printed in pale ochre)
    leader = buildLeader(L.alga, L.ribosome);
    plateRoot.add(grass.group, alga.group, ribo.group, week.group, bird.group, plane.group, cellCopy, cmachine.mesh, swarm.mesh, coilHolder);
    ctx.group.add(plateRoot);
    // solve the plate camera's framings from the layout (whole labels, the lyric band clear)
    solveKeys(ctx.cin);
  },
  prepare(ctx, t) {
    if (shotAt(t) !== 'PLATE') return;
    const n = Math.floor(Math.max(0, Math.min(t, T.never) - T.ribosomes) * ACID_RATE);
    plate.setDynamic('added', C_V3.added(n));
    const h = Math.floor(hoursAt(t) + 1e-6);
    plate.setDynamic('swarm', C_V3.hours(h), C_V3.machines(1 << h));
  },
  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    const shot = shotAt(sub.frameT);
    view.group.visible = shot !== 'PLATE';
    plateRoot.visible = shot === 'PLATE';
    if (shot === 'IN') {
      // the view as ch1 left it (View 2 with the chorus on top), then the push into the grass
      const s = chorusState(ch1T, t);
      view.update(chorusView(s, viewState(2)), t);
      const from = viewCam(cin); // the locked view as ch1 left it (still)
      const k = minJerk(seg(t, T.start + IN_PUSH_START, cutIn));
      const to: Pose = { pos: cin.portrait ? GRASS_FROM.port : GRASS_FROM.land, target: GRASS_AT, fov: cin.portrait ? GRASS_FOV.port : GRASS_FOV.land };
      shoot(cin, blendPose(from, to, k));
      printGrade(cin);
      cin.scene.background = hdr(WD.washi);
      return;
    }
    if (shot === 'PLATE') {
      plateRoot.updateMatrixWorld(true);
      posePlate(t, sub.frameT);
      plateCam(cin, t, sub.frameT);
      printGrade(cin);
      cin.scene.background = hdr(LITHO.ground);
      return;
    }
    // OUT
    const vn = lerp(OUT_VIEW[0], OUT_VIEW[1], seg(t, cutOut, T.end));
    const heat = OUT_HEAT.start + OUT_HEAT.perPlant * plantsAt(t) + (OUT_HEAT.wall - OUT_HEAT.start - 4 * OUT_HEAT.perPlant) * minJerk(seg(t, T.heats, T.wall + 0.2));
    view.update(viewState(vn, { fusion: fusionAt(t), heat: heat + hit(t, T.wall, 0.3) * 0.08 }), t);
    outCam(cin, t);
    printGrade(cin);
    cin.scene.background = hdr(WD.washi);
  },
  hud(ctx, t) {
    const cin = ctx.cin;
    const shot = shotAt(t);
    if (shot === 'IN') {
      const k = seg(t, T.start + IN_PUSH_START, cutIn);
      frame(cin, { view: 2, alpha: 1 - smooth(seg(k, 0.5, 0.92)) });
      drawCounters(cin, chorusState(ch1T, t, { hideAt: T.start + 0.02 }));
      return;
    }
    if (shot === 'OUT') {
      frame(cin, { view: 2, alpha: smooth(seg(t, cutOut, cutOut + 0.35)) });
      drawGauges(cin, t);
    }
  },
  lyrics: (ctx, t) => (shotAt(t) === 'OUT' ? { ...DAY, place: 'low' } : { ...NIGHT, place: ctx.cin.portrait ? PLATE_LYRIC.port : PLATE_LYRIC.land }),
  shutter: (ctx, t) => (shotAt(t) === 'IN' ? SHUTTER.IN : shotAt(t) === 'PLATE' && whipping(t) ? SHUTTER.whip : SHUTTER.other),
};

/** move a figure's children so its bounding box is centred on the group's origin (so a Place is the figure's centre) */
function centreFig(g: THREE.Group) {
  g.updateMatrixWorld(true);
  const c = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3());
  for (const ch of g.children) ch.position.sub(new THREE.Vector3(c.x, c.y, 0));
}

/** the dotted "magnified from" leader: a ring on the cell and two lines to the ribosome */
function buildLeader(a: Place, b: Place) {
  const pa = new THREE.Vector2(a.x + 0.12 * a.s, a.y + 0.1 * a.s);
  const pb = new THREE.Vector2(b.x, b.y);
  const r0 = 0.09 * a.s;
  const r1 = 0.95 * b.s;
  const pts: number[] = [];
  const dot = (x: number, y: number, s: number) => {
    // a little quad per dot
    pts.push(x - s, y - s, 0, x + s, y - s, 0, x + s, y + s, 0, x - s, y - s, 0, x + s, y + s, 0, x - s, y + s, 0);
  };
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    dot(pa.x + Math.cos(ang) * r0, pa.y + Math.sin(ang) * r0, 0.012);
  }
  const d = pb.clone().sub(pa);
  const nrm = new THREE.Vector2(-d.y, d.x).normalize();
  for (const sgn of [-1, 1]) {
    const s0 = pa.clone().addScaledVector(nrm, sgn * r0);
    const s1 = pb.clone().addScaledVector(nrm, sgn * r1).addScaledVector(d.clone().normalize(), -r1 * 0.6);
    const len = s0.distanceTo(s1);
    const n = Math.floor(len / 0.09);
    for (let i = 0; i <= n; i++) {
      const p = s0.clone().lerp(s1, i / n);
      dot(p.x, p.y, 0.011);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const c = document.createElement('canvas');
  c.width = c.height = 4;
  const cx = c.getContext('2d')!;
  cx.fillStyle = LITHO.ochre;
  cx.fillRect(0, 0, 4, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  const uv = new Float32Array((pts.length / 3) * 2).fill(0.5);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, labelMat(tex));
  m.position.z = 0.006;
  m.renderOrder = 5;
  return m;
}


export default section;
