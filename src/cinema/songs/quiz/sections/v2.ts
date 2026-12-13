import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, clamp01, lerp, hit, easeInOutCubic } from '../../../kit/anim.ts';
import { slamDip } from './cam-kick.ts';
import { wobble, springKick } from '../../../kit/motion.ts';
import { callout, HUD } from '../../../hud.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { FloorRow, plaqueTimes } from '../../../heroes/qz-plaques.ts';
import { Puppet, armsAt } from '../../../heroes/qz-puppets.ts';
import { Podium, Lectern, verdict, applyVerdictGrade, drawVerdict, buzzLamp } from '../../../heroes/qz-podium.ts';
import { VOICES, VOICES_ON_PAPER } from '../look.ts';
import { V2 } from '../copy.ts';
import { QZ } from '../palette.ts';
import { v2Times, type V2Times } from './v2-time.ts';
import { Computer, PART_IDS, XRAY, type PartId } from './v2-computer.ts';
import { RadioRings, PhoneStand } from './v2-radio.ts';
import { qzcEnv, plateFonts } from './v2-props.ts';
import { caption, chip, partCard } from './v2-hud.ts';
import { xrayFilm, waxRing, waxArrow, waxLabel } from './v2-xray.ts';
import { YesLamp } from './v2-verdict.ts';
import { QzStudio, STUDIO, studioBeat, gradeStudio } from '../../../heroes/qz-studio.ts';

/**
 * VERSE 2 · ≈54.9 → ≈75.1 · QUESTION TWO: THE GUTTED COMPUTER (builder C).
 * Storyboard: docs/storyboard-09.md (V2, and Style fidelity: the X-ray). Book:
 * Ch. 6, the quiz show's second question: rip out the Wi-Fi antenna and chip,
 * the speakers, the hard drives (they can be spun to make noise) and the
 * microphones (they can be run in reverse as speakers); can the mind inside
 * still talk to the outside? Yes: reading the right memory cells at the right
 * frequencies sends radio that NEARBY phones pick up (GSMem, 2015).
 *
 * Shots (chosen by the frame's time, so no frame blends two shots):
 *   A  start → "Rip"        "Question two!": the hostess takes card 2 from her lectern and holds it
 *                            up; the tote board reads QUESTION 2; the plinth rises out of its trap
 *                            with the computer under the glass dome
 *   B  "Rip" → "Can"        "Rip out the wifi, mics, the speakers, every drive": the dome lifts
 *                            away; on each word a part springs out of the open case (a coil spring
 *                            pops out of its empty socket and keeps boinging), arcs into the chrome
 *                            wire bin REMOVED and its brass tag drops onto the rail: WI-FI ·
 *                            MICROPHONES (can be run backwards as speakers) · SPEAKERS · DRIVES
 *                            (can be spun to make noise)
 *   C  "Can" → "Not"        "Can the mind inside still get a message out?": into the case: the AI's
 *                            MIND lights Cherenkov blue in the chips and pulses out along the traces;
 *                            a little HELLO? flies to each empty socket (the springs still boinging
 *                            there) and bonks: no way out
 *   D1 "Not" → "It's"       SKEPTIC "Not a peep!": close on him at his podium, arms crossed; his NO lamp
 *   D2 "It's" → "Ding"      "It's sealed up tight!": the side panel slams on (on "sealed"), the SEALED
 *                            band wraps round, the dome drops back on "tight"
 *   E  "Ding" → "Work"      "Ding ding!", THE VERDICT: the sealed box beside the skeptic at his podium. He said "Not a
 *                            peep!", so on the first "ding" the box answers: its power light comes on green, a YES lamp
 *                            (the twin of his NO lamp) springs up inside the jar, gold ✓ on the box; on the second a red
 *                            ✕ on him, his NO lamp still lit. The ding is the show's bell for the right answer: YES
 *   F1 "Work" → "radio"     MEDIUM SWITCH: an X-RAY FILM of the sealed box (the only way to see in):
 *                            density, not light (metal bright, boards faint), the film's label
 *                            SEALED CASE · 1 COMPUTER · AP, a lead L marker, DO NOT OPEN; the memory
 *                            chips flash in rhythm; a grease-pencil ring MEMORY CHIPS; on "hum" the
 *                            radio rings leave the case (RADIO WAVES!)
 *   F2 "radio" → plaque     "…radio song!": back in the studio, close on the phone on its stand nearby:
 *                            the rings sweep over it (they fade out within a couple of metres: NEARBY
 *                            phones), it finds a signal and HELLO types in; caption
 *   G  plaque fall → "Ooooh" CHOIR "Humans did that too!": low across the apron, plaque 2 drops and slams
 *                            (builder E's FloorRow lands it on "Humans"): REAL RESEARCHERS DID THIS ·
 *                            2015; on "too": SO A SUPERINTELLIGENCE COULD DO IT TOO
 *   H  "Ooooh" → end        "Ooooh!": the wide from the house: the OOOH! sign lights over the stage
 * Words: copy.ts V2. Word times: v2-time.ts. Exhibit: v2-computer.ts, v2-radio.ts, v2-xray.ts.
 * Cast and props: builder B's qz-puppets.ts / qz-podium.ts. Set: builder A's
 * heroes/qz-studio.ts (Studio Nine; everything stands on studio.stage at the slots). Edit map: ../EDIT.md (C · V2 + V3).
 */

// ---------------------------------------------------------------- tweakables
/** where things stand (world, metres; the plinth at the origin; landscape / portrait where they differ) */
const LAYOUT = {
  plinth: STUDIO.slots.plinth,
  bin: { l: new THREE.Vector3(0.98, 0, 1.38), p: new THREE.Vector3(0.1, 0, 1.6) },
  binYaw: { l: -0.26, p: -0.1 },
  phone: new THREE.Vector3(-0.78, 0, 1.82),
  phoneYaw: { l: 0.42, p: -0.5 },
  lectern: STUDIO.slots.lectern,
  lecternYaw: STUDIO.slots.lecternYaw,
  podium: STUDIO.slots.podium,
  podiumYaw: STUDIO.slots.podiumYaw,
  floorRow: STUDIO.slots.floor.pos,
};
/** the puppets stand this far behind their props (m, along the prop's facing) */
const BEHIND = 0.45;
/** A: the plinth rises out of its trap from this long before "two", landing just before "Rip" */
const RISE_LEAD = 0.35;
const RISE_END = 0.08;
/** A: the cut from the hostess to the rising plinth, this long before "two" */
const A_CUT = 0.06;
/** A: the hostess's card 2 lifts off the lectern stack over CARD_LIFT s from the section start */
const CARD_LIFT = 0.45;
/** B: the dome lifts away ending this long before "Rip" */
const DOME_LEAD = 0.05;
/** B: the turntable's turn (rad) through the ejections (0 = open side square to +z) */
const TURN_B = 0.18;
/** C: the mind lights this long before "mind" */
const MIND_LEAD = 0.25;
/** D2: the panel flies in for SLAM_DUR and lands exactly on "sealed"; the band wraps from "up" */
const SLAM_DUR = 0.2;
const BAND_DUR = 0.5;
/** D1 (16:9): the skeptic's "Not a peep! It's sealed up tight!" in rows right of his NO sign, over the dark set wall
 *  (sweep 7: at 'low' it lay across his chest and the desk's edge, between the buzzer and the sign) */
const D1_LYRIC_L = { place: 0.95, x: 0.87, width: 0.22 };
/** D2: the dome drops back over DOME_DROP, landing on "tight" */
const DOME_DROP = 0.28;
/** F1: the X-ray "fires" (a flash, then the film builds) */
const XRAY_FIRE = 0.18;
/** F1 → F2: the cut back to the studio this long AFTER "radio" (the rings leave the case in the X-ray first) */
const F2_LAG = 0.28;
/** F2 → G: the cut to the apron this long before plaque 2 lands (so we see it fall) */
const G_LEAD = 0.3;
/** 9:16 G: the camera's aim this much higher (m), tilting it up so the frame's foot is the apron's lit edge and not the
 *  flat brown house floor below it (the bottom seventh, 70.4-72.5; sweep 10 r8, critic row 13). `&qzfoot=0` on the
 *  studio URL shows the old framing. */
const G_FOOT_P = { dy: 0.5, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzfoot') !== '0' };
/** B: each part's card (centre, as fractions of the frame; width in design units) */
const PART_CARD = { l: { x: 0.74, y: 0.45, w: 620, size: 50 }, p: { x: 0.5, y: 0.86, w: 980, size: 74 } };
/** H: the cut from the OOOH! sign (H1) to the house wide (H2), this long after "Ooooh" starts */
const H_CUT = 0.9;
/** H: the captions' height (fraction of the frame), over the dark audience */
const CAPTION_Y_H = { l: 0.85, p: 0.84 };
/** H1: the researchers' caption (portrait: at the top, over the dark flies; the board is below the sign) */
const CAPTION_Y_H1 = { l: 0.85, p: 0.14 };
/** F1 (9:16): the caption's height: under the film's box, between it and RADIO WAVES! (sweep 8: at 0.2 it arrived on top of the grease pencil's MEMORY CHIPS) */
const F1_CAPTION_P = 0.645;
/** 9:16 D1, round 9 (critic9 defects 1 and 5): at the top (D1_LYRIC_P) his line still arrived blurred right under her two
 *  rows, three rows touching (62.8-63.1), and sat grey on a grey pad on the cream screen (63.2-64.0). It hangs this much
 *  lower now, so a row of air parts the two voices, inked dark on the cream like his other lines on this screen
 *  (`VOICES_ON_PAPER`, as v1's S6/S10 in 9:16), whole on the cut (`wholeByFirst`). `&qzpeep2=0` shows round 8's place. */
const D1_PEEP_P = { place: 0.2, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzpeep2') !== '0' };
/** D2 (9:16): the read-along's place, over the dome */
const D2_LYRIC_P = 0.1;
/** 9:16 D1: his "Not a peep! It's sealed up tight!" at the top, where D2 keeps it, from the cut (sweep 10 r8, critic
 *  row 7): at 0.84 it came in blurred right under the hostess's two rows, three rows touching (62.5-63.05), and jumped to
 *  the top at D2's cut. `&qzpeep=0` on the studio URL shows the old place. */
const D1_LYRIC_P = { place: D2_LYRIC_P, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzpeep') !== '0' };
/**
 * E, the verdict: each mark's centre as an offset from its subject on screen (fractions of the frame) and its size
 * (1 = the full-frame flash). The ✓ sits on the sealed box, the ✕ on the skeptic and his podium. Both stay up to the cut.
 */
const VERDICT_MARKS = {
  l: { tick: { dx: -0.01, dy: -0.2, scale: 0.46 }, cross: { dx: 0.008, dy: -0.01, scale: 0.34 } },
  p: { tick: { dx: 0, dy: -0.11, scale: 0.6 }, cross: { dx: 0, dy: 0.005, scale: 0.38 } },
};
/** E's slow push (the share of the way to the target over the shot) */
const E_PUSH = 0.05;
/** cameras (landscape / portrait): position, target, fov */
const CAM = {
  A0: { l: { pos: new THREE.Vector3(-1.6, 1.65, 6.0), tgt: new THREE.Vector3(-3.9, 1.85, -0.2), fov: 32 }, p: { pos: new THREE.Vector3(-2.3, 1.7, 6.6), tgt: new THREE.Vector3(-3.8, 2.0, 0.4), fov: 46 } },
  A1: { l: { pos: new THREE.Vector3(-0.55, 1.05, 3.9), tgt: new THREE.Vector3(0.0, 1.05, 0.9), fov: 32 }, p: { pos: new THREE.Vector3(-0.3, 2.45, 3.9), tgt: new THREE.Vector3(0.05, 0.95, 0.9), fov: 46 } },
  B0: { l: { pos: new THREE.Vector3(0.42, 1.5, 2.55), tgt: new THREE.Vector3(0.3, 1.3, 0.95), fov: 32 }, p: { pos: new THREE.Vector3(0.22, 1.64, 2.95), tgt: new THREE.Vector3(0.16, 1.22, 1.1), fov: 46 } },
  B1: { l: { pos: new THREE.Vector3(0.86, 1.32, 2.98), tgt: new THREE.Vector3(0.72, 1.08, 1.15), fov: 32 }, p: { pos: new THREE.Vector3(0.12, 1.72, 3.55), tgt: new THREE.Vector3(0.08, 1.12, 1.25), fov: 46 } },
  C0: { l: { pos: new THREE.Vector3(0.14, 1.36, 1.68), tgt: new THREE.Vector3(-0.03, 1.24, 0.85), fov: 36 }, p: { pos: new THREE.Vector3(0.1, 1.38, 1.88), tgt: new THREE.Vector3(-0.03, 1.24, 0.85), fov: 48 } },
  C1: { l: { pos: new THREE.Vector3(0.08, 1.32, 1.46), tgt: new THREE.Vector3(-0.03, 1.23, 0.84), fov: 36 }, p: { pos: new THREE.Vector3(0.06, 1.33, 1.62), tgt: new THREE.Vector3(-0.03, 1.23, 0.84), fov: 48 } },
  D1: { l: { pos: new THREE.Vector3(2.75, 1.52, 3.3), tgt: new THREE.Vector3(3.6, 1.38, 1.1), fov: 28 }, p: { pos: new THREE.Vector3(2.8, 1.45, 3.8), tgt: new THREE.Vector3(3.6, 1.12, 1.1), fov: 44 } },
  // (16:9: aimed lower than the case's middle, so the read-along at 'low' lies under the turntable's rim, off the EXHIBIT 2 plate)
  D2: { l: { pos: new THREE.Vector3(0.62, 1.49, 2.32), tgt: new THREE.Vector3(0.0, 1.08, 0.9), fov: 36 }, p: { pos: new THREE.Vector3(0.55, 1.54, 2.8), tgt: new THREE.Vector3(0.0, 1.21, 0.9), fov: 50 } },
  // E: the sealed box near and left, the skeptic beyond it (9:16: the box low and near, the skeptic up the frame beyond it)
  E: { l: { pos: new THREE.Vector3(-1.45, 1.6, 3.75), tgt: new THREE.Vector3(1.32, 1.22, 1.0), fov: 36 }, p: { pos: new THREE.Vector3(-6.0, 4.6, 4.0), tgt: new THREE.Vector3(2.05, 1.25, 1.0), fov: 34 } },
  F1: { l: { pos: new THREE.Vector3(0.0, 1.17, 3.05), tgt: new THREE.Vector3(0.1, 1.17, 0.9), fov: 21 }, p: { pos: new THREE.Vector3(0.0, 1.13, 4.1), tgt: new THREE.Vector3(0.06, 1.13, 0.9), fov: 25 } },
  F2: { l: { pos: new THREE.Vector3(-0.45, 1.1, 2.55), tgt: new THREE.Vector3(-0.52, 1.05, 1.45), fov: 32 }, p: { pos: new THREE.Vector3(-1.1, 1.02, 2.4), tgt: new THREE.Vector3(-0.8, 1.1, 1.82), fov: 44 } },
  G: { l: { pos: new THREE.Vector3(-0.85, 2.25, 5.0), tgt: new THREE.Vector3(-1.42, 0.42, 2.9), fov: 34 }, p: { pos: new THREE.Vector3(-1.42, 2.6, 5.4), tgt: new THREE.Vector3(-1.42, 0.5, 2.9), fov: 58 } },
  H1: { l: { pos: new THREE.Vector3(-4.55, 4.55, 1.5), tgt: new THREE.Vector3(-5.45, 4.85, -2.5), fov: 32 }, p: { pos: new THREE.Vector3(-5.0, 4.55, 1.0), tgt: new THREE.Vector3(-5.45, 4.7, -2.5), fov: 48 } },
  H: { l: { pos: new THREE.Vector3(-1.2, 2.95, 15.3), tgt: new THREE.Vector3(-2.6, 2.1, -2.5), fov: 46 }, p: { pos: new THREE.Vector3(-2.0, 2.8, 15.4), tgt: new THREE.Vector3(-3.2, 3.4, -2.5), fov: 60 } },
};
const APERTURE = { wide: 0.018, close: 0.006 };
const GRADE = { exposure: 1.05, bloom: 0.4, halation: 0.22, vignette: 0.42, contrast: 1.08, saturation: 1.02 };
/** the X-ray film's grade (density on a dark film base; scatter, grain) */
const XRAY_GRADE = { exposure: 1.0, bloom: 0.32, bloomRadius: 1.0, halation: 0.04, vignette: 0.5, contrast: 1.15, saturation: 0.3, grain: 0.16, aberration: 0.2 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D1' | 'D2' | 'E' | 'F1' | 'F2' | 'G' | 'H1' | 'H';
interface State {
  T: V2Times;
  pc: Computer;
  rings: RadioRings;
  phone: PhoneStand;
  studio: QzStudio;
  hostess: Puppet;
  skeptic: Puppet;
  podium: Podium;
  lectern: Lectern;
  row: FloorRow;
  plaqueT: number;
  yes: YesLamp;
  hello: Text3D;
  emits: number[];
  props: THREE.Object3D[];
}
const ST = new WeakMap<SectionCtx, State>();

/** 16:9 E (sweep 10 r9, critic9 defect 7): D2 and E had the read-along in one place ('low'), so the kit read "Ding ding!
 *  Work the memory chips…" ahead across the cut and it came up blurred on the pedestal a fifth of a second early
 *  (65.4-65.6). E's line sits a little left of centre (more than the kit's tolerance for a moved line), so it waits for the
 *  cut and arrives whole on it (`wholeByFirst`), as in ch2's E_LYRIC_L. `&qzv2lead=0` on the studio URL shows the old read-ahead. */
const E_LEAD_L = { x: 0.465, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzv2lead') !== '0' };
function shotAt(S: State, t: number): Shot {
  const T = S.T;
  if (t < T.rip - 0.12) return 'A';
  if (t < T.can - 0.12) return 'B';
  if (t < T.not - 0.1) return 'C';
  if (t < T.its - 0.08) return 'D1';
  if (t < T.ding1 - 0.1) return 'D2';
  if (t < T.work - 0.1) return 'E';
  if (t < T.radio + F2_LAG) return 'F1';
  if (t < S.plaqueT - G_LEAD) return 'F2';
  if (t < T.ooh - 0.1) return 'G';
  if (t < T.ooh + H_CUT) return 'H1';
  return 'H';
}

const camOf = (k: keyof typeof CAM, P: boolean) => (P ? CAM[k].p : CAM[k].l);
function camLerp(a: keyof typeof CAM, b: keyof typeof CAM, u: number, P: boolean) {
  const A = camOf(a, P);
  const B = camOf(b, P);
  const e = easeInOutCubic(clamp01(u));
  return { pos: A.pos.clone().lerp(B.pos, e), tgt: A.tgt.clone().lerp(B.tgt, e), fov: lerp(A.fov, B.fov, e) };
}

/** a prop's puppet spot: BEHIND m back from the prop along its facing */
function behind(p: THREE.Vector3, yaw: number) {
  return p.clone().add(new THREE.Vector3(-Math.sin(yaw) * BEHIND, 0, -Math.cos(yaw) * BEHIND));
}

/** 9:16: HELLO?'s centre stays within this fraction of the half-width from the frame's centre (the slots it bonks on the
 *  case's right lie outside the tall frame: it left at the right edge, sweep 10 r3 critic item 8; r4: 0.66 still put the
 *  "?" on the frame's edge at its widest bonk, 0.42 keeps the word a letter's width inside) */
const HELLO_EDGE_P = 0.42;
/** 9:16: and no higher than this (NDC y): its last bonk sat on THE AI'S MIND label at the case's top */
const HELLO_TOP_P = 0.42;
const HELLO_OVER_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzhello') !== '0';

/** the HELLO? flight inside the case (the bonks land on the dead ends the parts left) */
function helloPath(S: State, t: number) {
  const T = S.T;
  const keys: [number, string][] = [
    [T.mind, 'cpu'],
    [T.inside + 0.12, 'wifiSlot'],
    [T.still + 0.3, 'hddSlot'],
    [T.message + 0.15, 'spkSlot'],
    [T.out + 0.1, 'micSlot'],
  ];
  const pts = keys.map(([, a]) => S.pc.anchorWorld(a));
  let i = 0;
  while (i < keys.length - 1 && t > keys[i + 1][0]) i++;
  let bonk = 0;
  for (let k = 1; k < keys.length; k++) bonk = Math.max(bonk, hit(t, keys[k][0], 0.12));
  if (i >= keys.length - 1) return { p: pts[pts.length - 1], bonk };
  const u = seg(t, keys[i][0], keys[i + 1][0]);
  const p = pts[i].clone().lerp(pts[i + 1], easeInOutCubic(u));
  p.y += Math.sin(u * Math.PI) * 0.03;
  return { p, bonk };
}

/** the memory chips' rhythm: a travelling pattern lit on every half beat (0..1 per chip) */
function chipRhythm(ctx: SectionCtx, S: State, t: number, i: number) {
  const T = S.T;
  if (t < T.work - 0.05) return 0;
  const beat = ctx.clock.map.timeToBeat(t);
  const b = Math.floor(beat * 2);
  const fr = beat * 2 - b;
  const stick = i >> 3;
  const k = i & 7;
  const on = (k + stick * 3 + b * 5) % 8 < 3 ? 1 : 0;
  return on * Math.exp(-fr * 2.2) * clamp01((t - T.work + 0.05) / 0.2);
}

const section: CinemaSection = {
  async setup(ctx) {
    const cin = ctx.cin;
    cin.renderer.shadowMap.enabled = true;
    const T = v2Times(ctx);
    await plateFonts();
    const S = await QzStudio.create(cin);
    ctx.group.add(S.group);
    const env = S.env;
    S.board.land(0, T.question, V2.question).compile();
    const pc = new Computer(env, { eject: { wifi: T.wifi, mic: T.mics, spk: T.speakers, hdd1: T.every, hdd2: T.drive } });
    await pc.ready;
    // the case follows the turntable (posed from S.plinthTop each sub-frame) but lives outside the
    // studio's group, so the X-ray shot can hide the whole set and keep it
    ctx.group.add(pc.caseRoot, pc.partsRoot);
    S.stage.add(pc.binRoot);
    if (pc.exhibit) S.plinthTop.add(pc.exhibit);
    const rings = new RadioRings({ reach: 1.9, speed: 1.5, lat: 7 });
    ctx.group.add(rings.mesh);
    const phone = new PhoneStand(env);
    S.stage.add(phone.group);
    const yes = new YesLamp(env);
    S.plinthTop.add(yes.group);
    pc.caseRoot.add(yes.pilot);
    const hostess = new Puppet('hostess', { env });
    const skeptic = new Puppet('skeptic', { env });
    S.stage.add(hostess.group, skeptic.group);
    const [podium, lectern, row] = await Promise.all([Podium.create(cin), Lectern.create(cin), FloorRow.create(cin, ctx.clock), hostess.ready, skeptic.ready]);
    hostess.speak(ctx.clock.linesIn('v2').filter((l) => l.voice === 'lead'));
    skeptic.speak(ctx.clock.linesIn('v2').filter((l) => l.voice === 'duet'));
    S.stage.add(podium.group, lectern.group, row.group);
    podium.place({ pos: LAYOUT.podium, yaw: LAYOUT.podiumYaw });
    lectern.place({ pos: LAYOUT.lectern, yaw: LAYOUT.lecternYaw });
    row.place({ pos: LAYOUT.floorRow });
    // aim shot G at plaque 2's real seat (read once, after a settled update: pure from here on)
    row.update(T.t1);
    const p2 = row.anchor(1).clone();
    for (const k of ['l', 'p'] as const) {
      const dx = p2.x - CAM.G[k].tgt.x;
      CAM.G[k].tgt.x += dx;
      CAM.G[k].pos.x += dx;
    }
    const plaqueT = plaqueTimes(ctx.clock)[1];
    const hello = text3d(V2.hello, { font: 'monoMed', size: 0.024, color: QZ.cherenkovHot, intensity: 3.2 });
    // (16:9: HELLO? draws over the case's struts: on its way to the drive slot it passed behind one and read "HEL C",
    //  61.9-62.1; sweep 10 r8, critic row 16. It flies inside the open case, in front of everything it passes in this framing.
    //  `&qzhello=0` on the studio URL shows the old depth test.)
    if (!ctx.cin.portrait && HELLO_OVER_ON) {
      (hello.material as THREE.Material).depthTest = false;
      hello.renderOrder = 20;
    }
    ctx.group.add(hello);
    // the radio shells: one per half beat from "hum" on
    const emits: number[] = [];
    const b0 = Math.ceil(ctx.clock.map.timeToBeat(T.hum - 0.02) * 2) / 2;
    for (let b = b0; ; b += 0.5) {
      const tt = ctx.clock.map.beatToTime(b);
      if (tt > T.t1 + 1) break;
      emits.push(tt);
    }
    ST.set(ctx, { T, pc, rings, phone, studio: S, hostess, skeptic, podium, lectern, row, plaqueT, yes, hello, emits, props: [S.group, pc.partsRoot] });
  },

  prepare(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    const T = S.T;
    // the phone's screen: asleep; a signal found as the first ring reaches it; HELLO types in on "radio song"
    const awake = clamp01((t - T.hum - 0.35) / 0.2);
    const bars = awake <= 0 ? 0 : Math.min(4, 1 + Math.floor((t - T.hum - 0.35) / 0.08));
    const msg = V2.phoneMsg;
    const n = t < T.radio + 0.05 ? 0 : Math.min(msg.length, 1 + Math.floor(((t - T.radio - 0.05) / Math.max(0.3, T.song - T.radio)) * msg.length));
    S.phone.screen({ bars, head: awake > 0 ? V2.phoneHead : '', msg: msg.slice(0, n), glow: awake, ping: awake > 0 ? ((t - T.hum) * 1.2) % 1 : 0 });
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const S = ST.get(ctx)!;
    const { T, pc, studio } = S;
    const cin = ctx.cin;
    const P = cin.portrait;
    const k = P ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(S, sub.frameT);
    const xray = shot === 'F1';
    cin.scene.background = new THREE.Color(xray ? XRAY.bg : QZ.black);
    for (const o of S.props) o.visible = !xray;

    // ---- camera (posed first: the studio's update reads it; the focus is set again at the end)
    let c: { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number };
    let ap = APERTURE.wide;
    switch (shot) {
      case 'A':
        // A0 the hostess and the board; cut on "two" to A1, the plinth rising out of its trap
        c = camLerp('A0', 'A0', 0, P);
        if (sub.frameT >= T.two - A_CUT) {
          c = camLerp('A1', 'A1', 0, P);
          c.pos.y += seg(t, T.two - A_CUT, T.rip) * 0.12;
        } else c.pos.lerp(c.tgt, seg(t, T.t0, T.two) * 0.08);
        break;
      case 'B':
        c = camLerp('B0', 'B1', seg(t, T.wifi - 0.3, T.speakers + 0.2), P);
        ap = APERTURE.close;
        break;
      case 'C':
        c = camLerp('C0', 'C1', seg(t, T.can - 0.12, T.not), P);
        ap = APERTURE.close * 0.6;
        break;
      case 'D1':
        c = camLerp('D1', 'D1', 0, P);
        c.pos.lerp(c.tgt, seg(t, T.not - 0.1, T.its) * 0.06);
        ap = APERTURE.close;
        break;
      case 'D2':
        c = camLerp('D2', 'D2', 0, P);
        c.pos.lerp(c.tgt, smooth(seg(t, T.its, T.ding1)) * 0.12);
        ap = APERTURE.close;
        break;
      case 'E':
        c = camLerp('E', 'E', 0, P);
        c.pos.lerp(c.tgt, smooth(seg(t, T.ding1 - 0.1, T.work)) * E_PUSH);
        ap = APERTURE.close * 0.5;
        break;
      case 'F1':
        c = camLerp('F1', 'F1', 0, P);
        c.pos.z -= seg(t, T.work, T.radio + F2_LAG) * 0.15;
        ap = 0;
        break;
      case 'F2':
        c = camLerp('F2', 'F2', 0, P);
        c.pos.x += seg(t, T.radio, S.plaqueT) * 0.05;
        ap = APERTURE.close;
        break;
      case 'G':
        // from above: the plaque falls past the lens into its slot; the dark deck behind the lyric
        c = camLerp('G', 'G', 0, P);
        if (P && G_FOOT_P.on) c.tgt.y += G_FOOT_P.dy;
        c.pos.lerp(c.tgt, seg(t, S.plaqueT - G_LEAD, T.ooh) * 0.1);
        break;
      case 'H1':
        // the OOOH! sign bangs on, close and legible
        c = camLerp('H1', 'H1', 0, P);
        c.pos.lerp(c.tgt, seg(t, T.ooh - 0.1, T.ooh + H_CUT) * 0.12);
        break;
      default:
        c = camLerp('H', 'H', 0, P);
        c.pos.y += seg(t, T.ooh + H_CUT, T.t1) * 0.1;
        c.pos.z -= seg(t, T.ooh + H_CUT, T.t1) * 0.8;
    }
    // the verdict's flashes; the skeptic flinches, the camera doesn't
    const vBox = verdict(t, T.ding1, 'ding');
    const vHim = verdict(t, T.ding2, 'buzz');
    // (round 3: the parts' pops and the seal kick nothing; a plaque's slam dips: cam-kick.ts)
    const sh = shot === 'G' ? slamDip(S.row.kick(t)) : new THREE.Vector3();
    c.pos.add(sh);
    const roll = 0;
    cin.shot(c.pos, c.tgt, { fov: c.fov, aperture: ap, roll });

    // ---- the studio: the plinth rises with the computer, the dome flies off for the ejections and
    // comes back down on "tight"; the exhibit spot; the OOOH! sign and the audience's lean
    const rise = smooth(seg(t, T.two - RISE_LEAD, T.rip - RISE_END));
    const domeUp = smooth(seg(t, T.rip - DOME_LEAD - 0.4, T.rip - DOME_LEAD));
    const domeDown = smooth(seg(t, T.tight - DOME_DROP, T.tight));
    let turn = lerp(-0.4, TURN_B, smooth(seg(t, T.t0, T.rip)));
    if (t > T.its) turn = lerp(turn, 0, smooth(seg(t, T.its, T.ding1)));
    const oooh = t >= T.ooh ? 1 : 0;
    const closeShot = shot === 'B' || shot === 'C' || shot === 'D2';
    studio.update(cin, {
      t,
      ...studioBeat(ctx.clock, t),
      lights: { foh: closeShot ? 0.55 : 0.9, down: 0.85, mid: 0.8, up: 0.7, back: 1, exhibit: 1.2, spill: 0.8 },
      // the special: a small cool spot on the bin's tags while the parts land, then on the phone
      special:
        shot === 'A' || shot === 'B' || shot === 'C' || shot === 'D1' || shot === 'D2'
          ? { pos: new THREE.Vector3(1.6, 3.0, 4.2), target: LAYOUT.bin[k].clone().setY(0.85), color: 0xfff1dc, power: P ? 3 : 4, angle: 0.26 }
          : { pos: new THREE.Vector3(-0.2, 3.2, 3.6), target: LAYOUT.phone.clone().setY(1.0), color: 0xdfe8ff, power: shot === 'F2' ? 30 : 12, angle: 0.22 },
      plinth: { rise, turn, dome: 1 - domeUp * (1 - domeDown), glow: 0.6 },
      signs: { oooh },
      audience: { lean: t >= T.ooh ? smooth(seg(t, T.ooh, T.ooh + 0.5)) : 0 },
      haze: closeShot ? 0.6 : 1,
      deck: { reflect: shot === 'G' ? 0.3 : 1 },
      chase: 0.85,
    });
    gradeStudio(cin, { exposure: 1.02, bloom: 0.32 });
    studio.plinthTop.updateWorldMatrix(true, false);
    studio.plinthTop.matrixWorld.decompose(pc.caseRoot.position, pc.caseRoot.quaternion, pc.caseRoot.scale);
    if (pc.exhibit) {
      pc.exhibit.position.set(0, 0.035, 0.34);
      pc.exhibit.rotation.set(-0.4, 0, 0);
    }
    pc.binRoot.position.copy(LAYOUT.bin[k]);
    pc.binRoot.rotation.y = LAYOUT.binYaw[k];
    S.phone.group.position.copy(LAYOUT.phone);
    S.phone.group.rotation.y = LAYOUT.phoneYaw[k];
    S.row.update(t);

    // ---- the cast
    const lift = seg(t, T.t0 + 0.05, T.t0 + 0.05 + CARD_LIFT);
    S.lectern.update(t, { taken: lift >= 1 ? 2 : 1, lift: lift > 0 && lift < 1 ? { n: 2, u: lift } : undefined });
    const toPlinth = LAYOUT.plinth.clone().setY(1.2);
    S.hostess.update(t, {
      pos: behind(LAYOUT.lectern, LAYOUT.lecternYaw),
      yaw: LAYOUT.lecternYaw,
      frameT: sub.frameT,
      arms: (u: number) => armsAt(u, [
        [T.t0 - 0.2, 'take'],
        [T.question, 'cardUp'],
        [T.rip, 'present'],
        [T.ding1, 'mic'],
        [T.work + 0.4, 'present'],
      ]),
      card: lift >= 1 ? 2 : 0,
      look: shot === 'A' && t < T.two ? c.pos : toPlinth,
      smile: 0.5,
      brow: 0.1,
    });
    // the skeptic: smug at us as the shot opens, his head turns to the box as it answers, a flinch at the ✕
    const flinch = Math.max(0, springKick(t, T.ding2, 2.2, 0.35));
    S.skeptic.update(t, {
      pos: behind(LAYOUT.podium, LAYOUT.podiumYaw),
      yaw: LAYOUT.podiumYaw,
      frameT: sub.frameT,
      arms: (u: number) => armsAt(u, [
        [T.t0, 'crossArms'],
        [T.peep - 0.05, 'scoff'],
        [T.sealed + 0.2, 'crossArms', 0.55], // (the fold back eased over 0.55 s: review round 2)
      ]),
      ...(shot === 'E' ? { lookKeys: [[T.ding1 - 0.1, c.pos], [T.ding1 + 0.04, toPlinth]] as [number, THREE.Vector3][] } : { look: shot === 'D1' ? c.pos : toPlinth }),
      brow: shot === 'D1' ? -0.3 : shot === 'E' ? 0.35 * smooth(seg(t, T.ding1, T.ding1 + 0.2)) - 0.4 * flinch : 0,
      browL: shot === 'D1' ? 0.6 : 0,
      eyesOpen: shot === 'E' ? 1 + 0.2 * flinch : undefined,
      lean: -0.06 - 0.12 * flinch,
    });
    // his NO lamp stays lit through the verdict: he said no, and the ✕ lands on it
    S.podium.update(t, { score: 0, answer: smooth(seg(t, T.not - 0.05, T.not + 0.1)) * (1 - smooth(seg(t, T.work, T.work + 0.3))), buzz: buzzLamp(t, T.ding2) });
    S.yes.update(t, T.ding1, T.work);

    // ---- the exhibit
    const mind = clamp01((t - (T.mind - MIND_LEAD)) / 0.3);
    let panel = 0;
    if (t > T.sealed - SLAM_DUR) {
      const u = seg(t, T.sealed - SLAM_DUR, T.sealed);
      panel = u * u;
      if (t > T.sealed) panel = 1 + Math.max(0, wobble(t, T.sealed, 9, 0.06)) * 0.6;
    }
    const seal = smooth(seg(t, T.up - 0.05, T.up - 0.05 + BAND_DUR));
    pc.setXray(xray);
    const flashOn = (tt: number) => S.emits.some((e) => tt >= e && tt < e + 0.1);
    pc.update({ t, mind, panel, seal, lamp: (1 - mind * 0.7) * (1 - smooth(seg(t, T.sealed - 0.1, T.sealed))), chip: (i) => (chipRhythm(ctx, S, t, i) + (flashOn(t) && t > T.hum ? 0.7 : 0)) * (xray ? 0.4 : 1) });

    // ---- HELLO? inside the case (shot C only)
    const showHello = shot === 'C' && t > T.mind - 0.05;
    S.hello.visible = showHello;
    if (showHello) {
      const h = helloPath(S, t);
      // 9:16: the dead ends on the case's right lie past the tall frame's edge; keep HELLO? inside it (HELLO_EDGE_P)
      if (cin.portrait) {
        cin.camera.updateMatrixWorld(true);
        const v = h.p.clone().project(cin.camera);
        if (Math.abs(v.x) > HELLO_EDGE_P || v.y > HELLO_TOP_P) {
          v.x = Math.sign(v.x) * Math.min(Math.abs(v.x), HELLO_EDGE_P);
          v.y = Math.min(v.y, HELLO_TOP_P);
          h.p.copy(v.unproject(cin.camera));
        }
      }
      S.hello.position.copy(h.p);
      S.hello.quaternion.copy(cin.camera.quaternion);
      S.hello.scale.set(1 + h.bonk * 0.35, 1 - h.bonk * 0.3, 1);
    }

    // ---- radio rings from the case (from "hum"): in the X-ray and in the studio
    const ringGain = shot === 'F1' ? 0.6 : shot === 'F2' ? 1 : shot === 'G' ? 1 - seg(t, S.plaqueT - 0.1, S.plaqueT + 0.3) * 0.85 : 0.2;
    S.rings.update(t, pc.anchorWorld('chips'), S.emits.filter((e) => e >= T.hum - 0.01), ringGain);

    // ---- final lens: focus on the subject of each shot
    let focus: number | undefined;
    if (shot === 'C') focus = c.pos.distanceTo(pc.anchorWorld('cpu'));
    if (shot === 'D1') focus = c.pos.distanceTo(S.skeptic.anchor('head'));
    if (shot === 'E') focus = c.pos.distanceTo(pc.anchorWorld('caseCentre'));
    if (shot === 'A') focus = c.pos.distanceTo(t < T.two ? S.hostess.anchor('head') : pc.anchorWorld('caseCentre'));
    if (shot === 'F2') {
      const dPhone = c.pos.distanceTo(S.phone.screenWorld());
      const dCase = c.pos.distanceTo(pc.anchorWorld('chips'));
      focus = lerp(dCase, dPhone, smooth(seg(t, T.radio + F2_LAG - 0.05, T.radio + F2_LAG + 0.25)));
    }
    if (shot === 'G') focus = c.pos.distanceTo(S.row.anchor(1));
    if (shot === 'H1') focus = c.pos.distanceTo(studio.anchor('oooh'));
    if (focus !== undefined) cin.shot(c.pos, c.tgt, { fov: c.fov, aperture: ap, roll, focus });

    // ---- grade
    if (shot === 'C') {
      cin.grade.exposure = 0.98;
      cin.grade.bloom = 0.5;
    }
    if (xray) {
      Object.assign(cin.grade, XRAY_GRADE);
      cin.grade.lift = [0.004, 0.006, 0.01];
      cin.grade.gain = [1, 1, 1];
      const fire = hit(t, T.work - 0.1, XRAY_FIRE);
      cin.grade.flash = fire * 0.5;
      cin.grade.flashColor = [0.8, 0.9, 1.0];
      cin.grade.exposure = smooth(seg(t, T.work - 0.1, T.work + 0.15)) + 0.15;
    }
    if (shot === 'E') {
      applyVerdictGrade(cin, vBox);
      applyVerdictGrade(cin, vHim);
    }
  },

  hud(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    const { T, pc } = S;
    const cin = ctx.cin;
    const P = cin.portrait;
    const shot = shotAt(S, t);
    // C: the mind's callout
    if (shot === 'C') {
      const a = clamp01((t - T.mind) / 0.25) * (1 - seg(t, T.not - 0.3, T.not - 0.1));
      const p = cin.project(pc.anchorWorld('cpu'));
      if (p.visible) callout(cin.hud, p.x, p.y, 40, p.x + (P ? -150 : -280), p.y - (P ? 280 : 190), V2.mind, '', a, HUD.blue, 2.1);
    }
    // E: the verdict: the gold ✓ on the box on the first "ding", the red ✕ on him on the second; both stay to the cut
    if (shot === 'E') {
      const M = VERDICT_MARKS[P ? 'p' : 'l'];
      const box = cin.project(pc.anchorWorld('caseCentre'));
      const him = cin.project(S.podium.anchor('front'));
      drawVerdict(cin, t, T.ding1, 'ding', [box.x / cin.W + M.tick.dx, box.y / cin.H + M.tick.dy], { scale: M.tick.scale, hold: true });
      drawVerdict(cin, t, T.ding2, 'buzz', [him.x / cin.W + M.cross.dx, him.y / cin.H + M.cross.dy], { scale: M.cross.scale, hold: true });
    }
    // F1: the X-ray film, the grease-pencil notes
    if (shot === 'F1') {
      xrayFilm(cin, { id: 'quiz/v2/film', a: 1, label: V2.film.label, marker: V2.film.marker, warn: V2.film.warn, edge: V2.film.edge });
      const p = cin.project(pc.anchorWorld('ram'));
      if (p.visible) {
        const rx = P ? 70 : 64;
        const ry = P ? 170 : 150;
        waxRing(cin, p.x, p.y, rx, ry, seg(t, T.memory - 0.05, T.memory + 0.35), 1, 4);
        const lx = p.x + (P ? 60 : 330);
        const ly = p.y + (P ? -260 : -40);
        waxArrow(cin, lx - (P ? -40 : 20), ly + (P ? 20 : 30), p.x + rx * (P ? 0.5 : 0.9), p.y + (P ? -ry * 0.85 : -ry * 0.5), seg(t, T.chips - 0.05, T.chips + 0.2), 1, 6);
        waxLabel(cin, V2.wax.chips, lx - (P ? 160 : 30), ly - (P ? 20 : 0), { id: 'quiz/v2/wax-chips', a: clamp01((t - T.chips) / 0.15), maxW: P ? 420 : 380 });
      }
      if (t > T.hum) {
        const pc2 = cin.project(pc.anchorWorld('caseCentre'));
        const wx = P ? cin.W * 0.5 : pc2.x + 430;
        const wy = P ? cin.H * 0.72 : pc2.y + 170;
        const wa = clamp01((t - T.hum - 0.05) / 0.12);
        waxLabel(cin, V2.wax.radio, wx, wy, { id: 'quiz/v2/wax-radio', a: wa, maxW: P ? 520 : 420, align: P ? 'center' : 'left', seed: 9 });
        if (!P) waxArrow(cin, wx - 10, wy - 40, pc2.x + 250, pc2.y - 30, seg(t, T.hum + 0.05, T.hum + 0.25), wa, 11);
      }
    }
    // F1 (late) and F2: the plain caption; F2 adds NEARBY by the phone
    if ((shot === 'F1' && t > T.right) || shot === 'F2') {
      const a = shot === 'F2' ? 1 : clamp01((t - T.right) / 0.2);
      caption(cin, V2.caption, { id: 'quiz/v2/caption', y: P ? (shot === 'F1' ? F1_CAPTION_P : 0.2) : 0.13, x: P ? 0.5 : 0.6, w: P ? 0.84 : 0.42, a, glow: 1 });
    }
    if (shot === 'F2') {
      const p = cin.project(S.phone.topWorld());
      if (p.visible) chip(cin, V2.nearby, p.x + (P ? 0 : 40), p.y - (P ? 70 : 60), { id: 'quiz/v2/nearby', a: clamp01((t - T.radio - F2_LAG) / 0.15) });
    }
    // B: the two parts whose removal needs a reason get a card (title + why) with a leader to the flying part
    if (shot === 'B') {
      const L = PART_CARD[P ? 'p' : 'l'];
      const pops = [T.wifi, T.mics, T.speakers, T.every, T.t1 + 10];
      const cards: [string, string, string, number][] = [
        ['mic', V2.parts.mics.tag, V2.parts.mics.sub, 1],
        [t < T.drive ? 'hdd1' : 'hdd2', V2.parts.drives.tag, V2.parts.drives.sub, 3],
      ];
      for (const [id, title, sub, i] of cards) {
        const t0 = pops[i];
        const t1 = pops[i + 1];
        if (t < t0 - 0.02 || t >= t1 - 0.04) continue;
        const a = clamp01((t - t0 + 0.02) / 0.1) * (1 - seg(t, t1 - 0.12, t1 - 0.04));
        const pp = cin.project(pc.partWorld(id as PartId));
        partCard(cin, title, sub, { id: `quiz/v2/part-${i}`, x: L.x * cin.W, y: L.y * cin.H, w: L.w, size: L.size, a, to: pp.visible ? pp : null });
      }
    }
    // H1 → H: who did it, then what it means for AI (after the choir's line, over the dark audience)
    if (shot === 'H1' && t > T.ooh + 0.1) {
      caption(cin, V2.researchers, { id: 'quiz/v2/researchers', y: CAPTION_Y_H1[P ? 'p' : 'l'], a: clamp01((t - T.ooh - 0.1) / 0.2) });
    }
    if (shot === 'H') {
      caption(cin, V2.ai, { id: 'quiz/v2/ai', y: CAPTION_Y_H[P ? 'p' : 'l'], a: clamp01((t - T.ooh - H_CUT) / 0.15), glow: 1 });
    }
  },

  lyrics(ctx, t): LyricLook {
    const S = ST.get(ctx);
    const shot = S ? shotAt(S, t) : 'A';
    const P = ctx.cin.portrait;
    const high: Shot[] = ['B', 'G'];
    const place: LyricLook['place'] = high.includes(shot) ? (P ? 0.2 : 'high') : shot === 'F1' ? (P ? 0.86 : 0.88) : P ? 0.84 : 'low';
    if (shot === 'H1') return { ...VOICES, voices: { ...VOICES.voices, backing: { theme: 'gold', scale: 2.2 } }, place: P ? 0.7 : 0.7, x: P ? 0.5 : 0.72 };
    if (shot === 'H') return { ...VOICES, voices: { ...VOICES.voices, backing: { theme: 'gold', scale: 2.0 } }, place: P ? 0.62 : 0.66, x: P ? 0.5 : 0.62 };
    if (shot === 'E' && !P && E_LEAD_L.on) return { ...VOICES, place, x: E_LEAD_L.x, wholeByFirst: true };
    if (shot === 'D1' && !P) return { ...VOICES, ...D1_LYRIC_L };
    if (shot === 'D1' && P && D1_LYRIC_P.on && D1_PEEP_P.on) return { ...VOICES_ON_PAPER, place: D1_PEEP_P.place, wholeByFirst: true };
    if (shot === 'D1' && P && D1_LYRIC_P.on) return { ...VOICES, place: D1_LYRIC_P.place };
    // (9:16: over the dome on the dark curtain; at the usual place it lay across the REMOVED sign in the foreground)
    if (shot === 'D2' && P) return { ...VOICES, place: D2_LYRIC_P };
    return { ...VOICES, place };
  },
};

export default section;
