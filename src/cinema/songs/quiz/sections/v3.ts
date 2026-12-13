import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, clamp01, lerp, hit, easeInOutCubic } from '../../../kit/anim.ts';
import { slamDip } from './cam-kick.ts';
import { minJerk } from '../../../kit/motion.ts';
import { FloorRow, plaqueTimes } from '../../../heroes/qz-plaques.ts';
import { Puppet, armsAt } from '../../../heroes/qz-puppets.ts';
import { Podium, Lectern } from '../../../heroes/qz-podium.ts';
import { QzStudio, STUDIO, studioBeat, gradeStudio } from '../../../heroes/qz-studio.ts';
import { VOICES, VOICES_ON_PAPER } from '../look.ts';
import { V3 } from '../copy.ts';
import { QZ } from '../palette.ts';
import { v3Times, type V3Times } from './v3-time.ts';
import { plateFonts } from './v2-props.ts';
import { caption } from './v2-hud.ts';
import { BlueprintChart, BP } from './v3-blueprint.ts';
import { Outside } from './v3-lawn.ts';
import { TextbookPlate } from './v3-plate.ts';
/** the slow creeps in on the studio shots (A, B1, B2, C1, C2, D1, F) ease in and out between their words (round 3:
 *  linear, each started and stopped on a corner: the probe's kink at 86.57) */
const creep = (t: number, a: number, b: number) => smooth(seg(t, a, b));
/** (r3, mv-cam-d) shot A's creep in (fraction of the way to its target). A starts with the section (≈86.55) and is cut
 *  0.1 s before "What's", so its 10 % creep ran in 0.4 s and was cut at its fastest (5.8 / 8.9 px a frame, 16:9 /
 *  9:16): A holds still, like the end of the chorus it continues */
const A_CREEP = 0;

/**
 * VERSE 3 · ≈85.9 → ≈106.2 · QUESTION THREE: THE SMALLEST FACTORY (builder C).
 * Storyboard: docs/storyboard-09.md (V3, and Style fidelity: the blueprint and
 * the textbook plate). Book: Ch. 6, the third question: the smallest
 * solar-powered factory that builds a full copy of itself from raw materials.
 * The skeptic guesses a theoretical design ten metres on a side, "never
 * actually been built" (the book's skeptic says it copies itself in about a
 * WEEK: the lyric's "years of toil" is his bluster, shown only as YEARS? on HIS
 * GUESS). The host: look outside: a blade of grass; an algae cell, a few
 * microns across, solar-powered, full of ribosomes, copies itself in hours.
 *
 * Shots (chosen by the frame's time):
 *   A  start → "What's"     "Question three!": the hostess takes card 3; QUESTION 3 lands on the board
 *   B1 "What's" → board     "What's the smallest little factory that builds copies of itself …": the
 *                            hostess reads it from her card; the caption SMALLEST SELF-COPYING FACTORY?
 *   B2 board → "Self"       "… from sunlight, air and soil?": the tote board: SUNLIGHT, AIR, SOIL land
 *                            in rows 1–3 on their words, each with its ✓ lamp
 *   C1 "Self" → "fantasy"   SKEPTIC "Self-copying machines? A fantasy!": close at his podium, scoffing
 *   C2 "fantasy" → "Look"   MEDIUM SWITCH: HIS GUESS as a BLUEPRINT on a pull-down chart: it unrolls,
 *                            the factory draws itself (wood furnace, smelter, clay kiln, circuit shop,
 *                            assembly hall, conveyor, a smoking chimney) with BUILDS A COPY OF ITSELF to a
 *                            dashed COPY; "Ten meters": the 10 m dimension (AT LEAST); "years of toil":
 *                            the BUILD TIME calendar's months crossed off, YEARS?; the title block
 *                            HIS GUESS · SIZE: 10 m · NOT TO SCALE, and NEVER BUILT stamped on "toil"
 *   D1 "Look" → "blade"     "Look outside!": over the hostess's shoulder as she turns and points: the
 *                            chart flies, the curtain parts, the back wall rolls up: DAYLIGHT, a lawn,
 *                            the first sun in the film pouring onto the stage
 *   D2 "blade" → "algae"    "A blade of grass!": out on the lawn: exhibit 3, one blade under a big brass
 *                            magnifier (its cells packed with chloroplasts in the lens); the camera dives
 *                            into the lens; caption A SOLAR-POWERED FACTORY THAT BUILDS COPIES OF ITSELF
 *   E  "algae" → plaque     MEDIUM SWITCH: PLATE 9 in a 1960s textbook (CMYK halftone, the plate's serif
 *                            caption): one algae cell; SOLAR PANELS (chloroplast), ASSEMBLY LINES
 *                            (ribosomes), BLUEPRINT (DNA) on their words; "too small to see": the scale
 *                            bar A FEW MICRONS WIDE; "copy": the cell pinches into two (fig. a, fig. b);
 *                            "hours": A COPY IN HOURS
 *   F  plaque → end         "Ooooh!": the apron in the daylight from the open door: plaque 3 drops and
 *                            slams (builder E: ALREADY DONE BY: A BLADE OF GRASS); the OOOH! sign; the
 *                            audience leans in; NATURE ALREADY BUILT ONE, SO A SUPERINTELLIGENCE COULD TOO
 * Words: copy.ts V3. Word times: v3-time.ts. Exhibits: v3-blueprint.ts, v3-lawn.ts, v3-plate.ts.
 * Set and cast: builder A's qz-studio.ts, builder B's qz-puppets.ts / qz-podium.ts, builder E's
 * qz-plaques.ts. Edit map: ../EDIT.md (C · V2 + V3).
 */

// ---------------------------------------------------------------- tweakables
const SL = STUDIO.slots;
/** the blueprint chart's roller (stage-local): centre stage, downstage of the curtain */
const CHART_AT = new THREE.Vector3(0.3, 3.45, -1.6);
/** C2: the chart unrolls from this long before "fantasy" (the cut to it) over UNROLL s */
const UNROLL_LEAD = 0.3;
const UNROLL = 0.5;
/** C2: the line work draws over LINES_DUR from the unroll's end */
const LINES_DUR = 0.95;
/** D1: the chart rolls back up from "Look" over ROLLUP; the door rolls up from DOOR_LEAD after "Look" for DOOR_DUR */
const ROLLUP = 0.3;
const DOOR_LEAD = 0.05;
const DOOR_DUR = 0.9;
/** D1: the hostess turns to point upstage over TURN s, from this long before "Look" */
const TURN_LEAD = 0.25;
const TURN = 0.45;
/** D2: the dive into the lens ends this long before "algae" (the lens fills the frame, then the cut) */
const DIVE_END = 0.1;
/** E: the pull back from the cell to the plate ends this long after "see" (s) */
const E_PULL_END = 0.45;
/** E: the cell divides from "copy" over DIVIDE_DUR */
const DIVIDE_DUR = 0.75;
/** E → F: the cut to the apron this long before plaque 3 lands (we see it fall) */
const F_LEAD = 0.3;
/** 9:16 F (plaque 3 into its slot, "Ooooh!"; sweep 10 r9, critic9 AAA 5): the lower 30% of the tall frame was the house
 *  floor in the dark. The aim sits this much higher (m), so the foot is the apron's lit edge and its bulbs, as v2's G
 *  (`G_FOOT_P`). `&qzfootf=0` on the studio URL shows the old aim. */
const F_FOOT_P = { dy: 0.5, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzfootf') !== '0' };
/** F → F2: the cut from the plaque to the sunlit house wide (OOOH! sign, audience) this long after "Ooooh" */
const F2_CUT = 0.75;
/** D1/F2: the daylight: the studio's own banks dim to these levels as the door opens */
const SUN_STUDIO = { foh: 0.4, down: 0.3, mid: 0.35, up: 0.25, back: 0.7 };
/** where the plate's book lies (far off the set, its own little world) */
const PLATE_AT = new THREE.Vector3(200, 0, 0);
/** cameras (landscape / portrait): position, target, fov (stage-local; the plate's are relative to PLATE_AT) */
const CAM = {
  A: { l: { pos: new THREE.Vector3(-2.35, 1.45, 4.1), tgt: new THREE.Vector3(-4.0, 1.75, 0.2), fov: 30 }, p: { pos: new THREE.Vector3(-2.7, 2.0, 4.9), tgt: new THREE.Vector3(-3.85, 1.25, 0.6), fov: 46 } },
  B1: { l: { pos: new THREE.Vector3(-4.75, 1.62, 3.35), tgt: new THREE.Vector3(-3.4, 1.42, 1.1), fov: 30 }, p: { pos: new THREE.Vector3(-4.55, 1.6, 3.75), tgt: new THREE.Vector3(-3.5, 1.35, 1.1), fov: 44 } },
  B2: { l: { pos: new THREE.Vector3(-2.15, 2.55, 2.35), tgt: new THREE.Vector3(-3.25, 2.55, -2.3), fov: 34 }, p: { pos: new THREE.Vector3(-4.6, 2.3, 3.0), tgt: new THREE.Vector3(-5.3, 2.6, -2.6), fov: 50 } },
  C1: { l: { pos: new THREE.Vector3(4.55, 1.5, 3.2), tgt: new THREE.Vector3(3.62, 1.4, 1.1), fov: 28 }, p: { pos: new THREE.Vector3(4.4, 1.45, 3.8), tgt: new THREE.Vector3(3.62, 1.12, 1.1), fov: 44 } },
  C2: { l: { pos: new THREE.Vector3(0.42, 1.92, 3.6), tgt: new THREE.Vector3(0.3, 1.86, -1.6), fov: 38 }, p: { pos: new THREE.Vector3(0.3, 2.0, 2.6), tgt: new THREE.Vector3(-0.35, 2.05, -1.6), fov: 56 } },
  D1: { l: { pos: new THREE.Vector3(-4.6, 2.5, 10.4), tgt: new THREE.Vector3(0.6, 2.0, -6.5), fov: 38 }, p: { pos: new THREE.Vector3(-3.6, 3.2, 11.8), tgt: new THREE.Vector3(0.2, 3.7, -6.5), fov: 56 } },
  D2a: { l: { pos: new THREE.Vector3(0.3, 0.3, -7.0), tgt: new THREE.Vector3(-0.02, 0.25, -7.95), fov: 36 }, p: { pos: new THREE.Vector3(0.22, 0.32, -6.85), tgt: new THREE.Vector3(-0.02, 0.27, -7.95), fov: 52 } },
  D2b: { l: { pos: new THREE.Vector3(-0.005, 0.205, -7.6), tgt: new THREE.Vector3(-0.02, 0.2, -7.95), fov: 34 }, p: { pos: new THREE.Vector3(-0.01, 0.205, -7.5), tgt: new THREE.Vector3(-0.02, 0.2, -7.95), fov: 50 } },
  E0: { l: { pos: new THREE.Vector3(0.587, 0.0, 0.7), tgt: new THREE.Vector3(0.587, 0.0, 0), fov: 30 }, p: { pos: new THREE.Vector3(0.587, 0.0, 0.72), tgt: new THREE.Vector3(0.587, 0.0, 0), fov: 44 } },
  E1: { l: { pos: new THREE.Vector3(0.14, -0.02, 2.1), tgt: new THREE.Vector3(0.14, -0.02, 0), fov: 34 }, p: { pos: new THREE.Vector3(0.5, 0.0, 2.32), tgt: new THREE.Vector3(0.5, 0.0, 0), fov: 44 } },
  F: { l: { pos: new THREE.Vector3(0.55, 2.3, 5.05), tgt: new THREE.Vector3(0.0, 0.42, 2.9), fov: 34 }, p: { pos: new THREE.Vector3(0.0, 3.2, 6.2), tgt: new THREE.Vector3(0.0, 0.5, 2.9), fov: 58 } },
  F2: { l: { pos: new THREE.Vector3(-1.4, 2.7, 15.2), tgt: new THREE.Vector3(-1.2, 2.6, -3.5), fov: 44 }, p: { pos: new THREE.Vector3(-1.6, 2.8, 15.6), tgt: new THREE.Vector3(-1.6, 3.2, -3.5), fov: 62 } },
};
const APERTURE = { wide: 0.016, close: 0.006, macro: 0.0012 };

// ---------------------------------------------------------------- state
/**
 * A and B1 (sweep 7): the follow spot finds the hostess at her lectern (from the front of house, right). Under the
 * left FOH alone her beehive shadowed the raised arm, and the card-holding forearm read as a dark grey tube.
 * level multiplies the follow lamp (heroes/qz-studio.ts LAMPS.follow); y is the pool's aim height (m), radius its size.
 */
const B1_FOLLOW = { level: 0.55, y: 1.45, radius: 0.75 };
/**
 * A and B1 (sweep 10 r4): the question-three card. The lens is at her right and sees the card's underside, which no
 * lamp reaches: it rendered as a solid black slab. Now she reads it (`face` 'her': the printed side toward her and the
 * lens) and the shadow side takes the set's bounce (`fill`, heroes/qz-puppets-parts.ts CARD_FILL): the same cream card
 * with its red 3, dim. `&qzcard3=0` on the studio URL shows the old slab.
 */
const CARD3 = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzcard3') !== '0',
  face: 'her' as const,
  fill: 0.42,
};
/** D1 "Look outside!": the follow's level on her with the banks down for the daylight: without it she was a grey shape against the sun as she sang (sweep 8) */
const D1_FOLLOW = 0.42;
/**
 * B1's read-along (mv7-09, tenth pass): its own ground, off the hostess's dress. 16:9: four rows right of her, over the
 * curtain's dark foot, the floor strip and the lectern's black top (x / width keep it short of the right-hand
 * pillar); 9:16: four rows on the lectern's flat front, between its black top and the teal panel. place = the last
 * row's baseline (fraction of the frame height), x its centre, width the band's width (fractions of the frame width).
 */
/** E (16:9): the read-along on the left page's white margin, narrow (three rows) so it clears the halftone cell from the
 *  first frame (at x 0.27, width 0.4 "too small to see," and "few hours!" ran onto the cell's dots until the push-in
 *  moved it; sweep 10 r3 critic item 7) */
/** B1 in 9:16 (question three, "What's the smallest little factory that builds copies of itself from sunlight, air and
 *  soil?"): the line sits on the lectern's yellow front, and in the hostess's gold the words not yet sung were gold on
 *  gold, the last row on the lectern's emblem (sweep 10 r8, critic row 11). It is inked dark there, as a line printed
 *  on the lectern, and seated a little higher, clear of the emblem; the kit's pale pad is turned down to `scrim` (the
 *  yellow front carries dark ink by itself), and the type a touch smaller so four rows stand between the lectern's top
 *  and the emblem through the whole push (`ride`: the block goes down the frame with the lectern as the camera pushes,
 *  by less than the kit's tolerance for a moved line). "Question three!" has gone by the cut to this shot (`goneBy`: in the new ink
 *  it would fade over the lectern's dark top). `&qzq3=0` on the studio URL shows the old gold. */
const B1_LYRIC_P = { place: 0.824, ride: 0.02, x: 0.655, width: 0.46, scale: 0.93, scrim: 0.5 };
const Q3_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzq3') !== '0';
/**
 * 9:16, sweep 10 r11 (critic10 row 5; `&qzline9=0` on the studio URL shows the old places). Each place holds from its
 * shot's cut, never moving mid-shot.
 * `A`: "Question three!" (A, 86.1-87.0) sat at the very foot of the frame, small, under the lectern, where a phone's
 * controls cover it: it is inked on the lectern's yellow front above the emblem, as B1's line that follows it is
 * (B1_LYRIC_P's ink, a touch smaller), with no pad (`scrim` 0: the yellow carries dark ink by itself; at 0.5 the pale pad
 * spread past both sides of the lectern onto the dark set). `ooh`: v3's last line, "Ooooh!", is still sung when the bonus cuts in (the
 * cut: the bonus's first line - `PULL_LEAD`, video.ts sectionAt's pull-in), and kept F2's place over the cut, printed
 * on the hostess's beehive (106.2-106.6): from the cut it sits on the dark right of her raised arm, under the board.
 */
const LINE9_P = {
  A: { place: 0.712, x: 0.57, scale: 0.86, scrim: 0 },
  ooh: { place: 0.71, x: 0.8 },
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzline9') !== '0',
};
/** video.ts sectionAt's pull-in: a section with a sung pickup comes in this long before its first word (its LEAD) */
const PULL_LEAD = 0.12;
const E_LYRIC_L = { place: 0.8, x: 0.125, width: 0.21 };
/**
 * E (9:16, sweep 10 r4 critic row 5): the algae line starts while the white page still fills the frame, cream type on
 * the kit's grey shade: its unsung words nearly vanished until the pull-back brought the green baize under it (101).
 * A band of the same baize sits under the line from the cut (`top`: its edge, a fraction of the frame height; `feather`:
 * the edge's softness; `rgb`: the baize as it renders under the line; `a`: its opacity) and dissolves into the real
 * baize as the pull-back brings it in (`out`: the pull-back's progress, start and end of the dissolve).
 * `&qzband=0` on the studio URL shows the line on the page.
 */
const E_BAND_P = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzband') !== '0',
  top: 0.872,
  feather: 0.022,
  rgb: [40, 86, 25],
  a: 0.97,
  out: [0.6, 0.8],
};
/** E (16:9): the plate's labels start writing this long after "cell" (s): the out-of-focus SOLAR PANELS label came up
 *  under the read-along's row ends at 100.3 while the camera was still close; by about 100.7 the pull-back has carried
 *  it clear (sweep 10 r3) */
const E_LABEL_LAG = 0.45;
const LYRIC_PLACE = {
  B1: { l: { place: 0.86, x: 0.65, width: 0.36 }, p: { place: 0.84, x: 0.65, width: 0.48 } },
  // 16:9 C1: the skeptic's "Self-copying machines? A fantasy!…" on the dark green wainscot right of him (sweep 7: at
  // 'low' it lay across his jacket and the desk)
  C1: { l: { place: 0.82, x: 0.82, width: 0.3 } },
};
type Shot = 'A' | 'B1' | 'B2' | 'C1' | 'C2' | 'D1' | 'D2' | 'E' | 'F' | 'F2';
interface State {
  T: V3Times;
  studio: QzStudio;
  hostess: Puppet;
  skeptic: Puppet;
  podium: Podium;
  lectern: Lectern;
  row: FloorRow;
  plaqueT: number;
  chart: BlueprintChart;
  out: Outside;
  plate: TextbookPlate;
  plateRoot: THREE.Group;
  plateLight: THREE.Group;
}
const ST = new WeakMap<SectionCtx, State>();

function shotAt(S: State, t: number): Shot {
  const T = S.T;
  if (t < T.whats - 0.1) return 'A';
  if (t < T.sunlight - 0.5) return 'B1';
  if (t < T.self - 0.1) return 'B2';
  if (t < T.fantasy - UNROLL_LEAD - 0.02) return 'C1';
  if (t < T.look - 0.08) return 'C2';
  if (t < T.blade - 0.15) return 'D1';
  if (t < T.algae - 0.05) return 'D2';
  if (t < S.plaqueT - F_LEAD) return 'E';
  if (t < T.ooh + F2_CUT) return 'F';
  return 'F2';
}

const camOf = (k: keyof typeof CAM, P: boolean) => (P ? CAM[k].p : CAM[k].l);
function camLerp(a: keyof typeof CAM, b: keyof typeof CAM, u: number, P: boolean, ease = easeInOutCubic) {
  const A = camOf(a, P);
  const B = camOf(b, P);
  const e = ease(clamp01(u));
  return { pos: A.pos.clone().lerp(B.pos, e), tgt: A.tgt.clone().lerp(B.tgt, e), fov: lerp(A.fov, B.fov, e) };
}
function behind(p: THREE.Vector3, yaw: number, d = 0.45) {
  return p.clone().add(new THREE.Vector3(-Math.sin(yaw) * d, 0, -Math.cos(yaw) * d));
}

/** the blueprint's drawing state at t (pure) */
function chartState(T: V3Times, t: number) {
  const t0 = T.fantasy - UNROLL_LEAD + UNROLL * 0.6;
  return {
    lines: clamp01((t - t0) / LINES_DUR),
    labels: clamp01((t - t0 - LINES_DUR * 0.55) / 0.6),
    dim: clamp01((t - T.ten + 0.05) / (T.least - T.ten + 0.1)),
    copy: clamp01((t - T.wide) / 0.55),
    cal: clamp01((t - T.andYears + 0.05) / (T.toil - T.andYears)) * 12,
    years: clamp01((t - T.years + 0.02) / 0.25),
    block: clamp01((t - t0 - 0.2) / 0.6),
    stamp: clamp01((t - T.toil) / 0.12),
  };
}

const section: CinemaSection = {
  async setup(ctx) {
    const cin = ctx.cin;
    cin.renderer.shadowMap.enabled = true;
    const T = v3Times(ctx);
    await plateFonts();
    const studio = await QzStudio.create(cin);
    ctx.group.add(studio.group);
    const env = studio.env;
    // the board: QUESTION 3, then the three inputs, each with its ✓ lamp on its word
    studio.board
      .land(0, T.question, V3.question)
      .land(1, T.sunlight, V3.inputs[0])
      .lamp(1, T.sunlight + 0.12, 'yes')
      .land(2, T.air, V3.inputs[1])
      .lamp(2, T.air + 0.12, 'yes')
      .land(3, T.soil, V3.inputs[2])
      .lamp(3, T.soil + 0.12, 'yes')
      .compile();
    const hostess = new Puppet('hostess', { env });
    const skeptic = new Puppet('skeptic', { env });
    studio.stage.add(hostess.group, skeptic.group);
    const [podium, lectern, row] = await Promise.all([Podium.create(cin), Lectern.create(cin), FloorRow.create(cin, ctx.clock), hostess.ready, skeptic.ready]);
    hostess.speak(ctx.clock.linesIn('v3').filter((l) => l.voice === 'lead'));
    skeptic.speak(ctx.clock.linesIn('v3').filter((l) => l.voice === 'duet'));
    studio.stage.add(podium.group, lectern.group, row.group);
    podium.place({ pos: SL.podium, yaw: SL.podiumYaw });
    lectern.place({ pos: SL.lectern, yaw: SL.lecternYaw });
    row.place({ pos: SL.floor.pos });
    // aim shot F at plaque 3's real seat (read once, after a settled update: pure from here on)
    row.update(T.t1);
    const p3 = row.anchor(2).clone();
    for (const k of ['l', 'p'] as const) {
      const dx = p3.x - CAM.F[k].tgt.x;
      CAM.F[k].tgt.x += dx;
      CAM.F[k].pos.x += dx;
    }
    const plaqueT = plaqueTimes(ctx.clock)[2];
    // the blueprint chart, centre stage
    const chart = new BlueprintChart(env);
    chart.group.position.copy(CHART_AT);
    studio.stage.add(chart.group);
    // the outside: lawn, sky, the sun; the magnifier and the blade
    const out = new Outside(env);
    out.buildSign();
    studio.outside.add(out.group);
    // the textbook, far off the set with its own light
    const plateRoot = new THREE.Group();
    plateRoot.position.copy(PLATE_AT);
    const plate = new TextbookPlate();
    plateRoot.add(plate.group);
    const plateLight = new THREE.Group();
    plateRoot.add(plateLight);
    ctx.group.add(plateRoot);
    ST.set(ctx, { T, studio, hostess, skeptic, podium, lectern, row, plaqueT, chart, out, plate, plateRoot, plateLight });
  },

  prepare(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    const T = S.T;
    const shot = shotAt(S, t);
    if (shot === 'C2' || shot === 'D1') S.chart.draw(chartState(T, t));
    if (shot === 'E') {
      S.plate.draw({
        divide: clamp01((t - T.copy + 0.05) / DIVIDE_DUR),
        labels: clamp01((t - T.cell - (ctx.cin.portrait ? 0 : E_LABEL_LAG)) / (T.see - T.cell + 0.2 - (ctx.cin.portrait ? 0 : E_LABEL_LAG))),
        scale: clamp01((t - T.small) / 0.4),
        copy: clamp01((t - T.hours + 0.05) / 0.35),
        t,
      });
    }
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const S = ST.get(ctx)!;
    const { T, studio } = S;
    const cin = ctx.cin;
    const P = cin.portrait;
    const t = sub.t;
    const shot = shotAt(S, sub.frameT);
    const onPlate = shot === 'E';
    cin.scene.background = new THREE.Color(onPlate ? 0x0d0c0a : QZ.black);
    studio.group.visible = !onPlate;
    S.plateRoot.visible = onPlate;

    // ---- camera
    let c: { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number };
    let ap = APERTURE.wide;
    switch (shot) {
      case 'A':
        c = camLerp('A', 'A', 0, P);
        c.pos.lerp(c.tgt, creep(t, T.t0, T.whats) * A_CREEP);
        break;
      case 'B1':
        c = camLerp('B1', 'B1', 0, P);
        c.pos.lerp(c.tgt, creep(t, T.whats, T.sunlight) * 0.08);
        ap = APERTURE.close;
        break;
      case 'B2':
        c = camLerp('B2', 'B2', 0, P);
        c.pos.lerp(c.tgt, creep(t, T.sunlight - 0.5, T.self) * 0.1);
        break;
      case 'C1':
        c = camLerp('C1', 'C1', 0, P);
        c.pos.lerp(c.tgt, creep(t, T.self, T.fantasy) * 0.07);
        ap = APERTURE.close;
        break;
      case 'C2': {
        c = camLerp('C2', 'C2', 0, P);
        c.pos.lerp(c.tgt, creep(t, T.fantasy - 0.3, T.look) * 0.06);
        if (P) {
          // portrait: pan along the sheet from the factory to the calendar and the title block
          // (from "Ten" to just after "years": the pan in 0.4 s ran at 67 px/frame, polish pass)
          const u = minJerk(seg(t, T.ten - 0.1, T.years + 0.25));
          c.pos.x += u * 1.45;
          c.tgt.x += u * 1.45;
        }
        break;
      }
      case 'D1':
        c = camLerp('D1', 'D1', 0, P);
        c.pos.lerp(c.tgt, creep(t, T.look, T.blade) * 0.06);
        break;
      case 'D2':
        // one slow push on the blade into the lens, at rest just before the cut (polish pass: an accelerating dive into
        // the lens, 51 px/frame, then a cut onto a fast pull-back, 93 px/frame, read as a whoosh)
        c = camLerp('D2a', 'D2b', seg(t, T.blade - 0.15, T.algae - DIVE_END), P, minJerk);
        ap = APERTURE.macro;
        break;
      case 'E': {
        // out of the lens onto the plate: start still on the cell, one eased pull back to the page by E_PULL_END after "see"
        const u = seg(t, T.algae - 0.05, T.see + E_PULL_END);
        c = camLerp('E0', 'E1', u, P, minJerk);
        c.pos.add(PLATE_AT);
        c.tgt.add(PLATE_AT);
        c.pos.lerp(c.tgt, creep(t, T.makes, S.plaqueT) * 0.08);
        ap = 0.004;
        break;
      }
      case 'F':
        // from above: plaque 3 falls past the lens into its slot, the sunlit deck behind it
        c = camLerp('F', 'F', 0, P);
        if (P && F_FOOT_P.on) c.tgt.y += F_FOOT_P.dy;
        c.pos.lerp(c.tgt, creep(t, S.plaqueT - F_LEAD, T.ooh + F2_CUT) * 0.1);
        break;
      default:
        // the gasp: the whole studio from the house, daylight pouring through the open door over the audience
        c = camLerp('F2', 'F2', 0, P);
        c.pos.z -= seg(t, T.ooh + F2_CUT, T.t1) * 0.8;
    }
    const kick = shot === 'F' ? S.row.kick(t) : 0;
    const sh = slamDip(kick); // (round 3: no shake(), cam-kick.ts)
    c.pos.add(sh);
    cin.shot(c.pos, c.tgt, { fov: c.fov, aperture: ap });

    // ---- the studio: the plinth stays down; the door rolls up on "Look outside!"; daylight
    const door = smooth(seg(t, T.look + DOOR_LEAD, T.look + DOOR_LEAD + DOOR_DUR));
    const curtain = smooth(seg(t, T.look - 0.1, T.look + 0.5));
    const sun = door;
    const oooh = t >= T.ooh ? 0.75 + 0.25 * hit(t, T.ooh, 0.5) : 0;
    const chartFocus = shot === 'C2';
    studio.update(cin, {
      t,
      ...studioBeat(ctx.clock, t),
      // as the door opens the tungsten banks dim and the daylight takes over: a warm key from the sun's direction
      lights: { foh: lerp(chartFocus ? 0.45 : 0.9, SUN_STUDIO.foh, sun), down: lerp(0.85, SUN_STUDIO.down, sun), mid: lerp(0.8, SUN_STUDIO.mid, sun), up: lerp(0.7, SUN_STUDIO.up, sun), back: lerp(1, SUN_STUDIO.back, sun), spill: lerp(0.8, 0.3, sun), follow: shot === 'A' || shot === 'B1' ? B1_FOLLOW.level : shot === 'D1' ? D1_FOLLOW : 0 },
      follow: { target: behind(SL.lectern, SL.lecternYaw).setY(B1_FOLLOW.y), radius: B1_FOLLOW.radius },
      special: { pos: new THREE.Vector3(-2.2, 12.0, -17), target: new THREE.Vector3(0.2, 0, -1.5), color: 0xfff1d6, power: (shot === 'F' ? 0 : 150) * sun, angle: 0.26 },
      plinth: { rise: 0, glow: 0 },
      curtain,
      door,
      signs: { oooh },
      audience: { lean: t >= T.ooh ? smooth(seg(t, T.ooh, T.ooh + 0.5)) : 0 },
      haze: lerp(1, 0.55, sun),
      deck: { reflect: shot === 'F' ? 0.12 : lerp(1, 0.25, sun) },
      bulbs: lerp(1, 0.55, sun),
      chase: 0.85,
    });
    gradeStudio(cin, { exposure: 1.02, bloom: 0.32, warmth: lerp(1, 0.6, sun) });
    S.row.update(t);

    // ---- the chart: unrolls on "fantasy", rolls back up on "Look"
    const tDown = T.fantasy - UNROLL_LEAD + UNROLL;
    const unroll = smooth(seg(t, T.fantasy - UNROLL_LEAD, tDown)) * (1 - smooth(seg(t, T.look, T.look + ROLLUP)));
    S.chart.pose(unroll, t, tDown);
    S.chart.group.visible = unroll > 0.002;

    // ---- outside
    // F: calm the daylight behind the plaque (the shafts and the floor patch would blow it out from above)
    S.out.update(t, { sun, wind: 1, shafts: shot === 'F' ? 0.08 : 1, patch: shot === 'F' ? 0.08 : 1, key: shot === 'F' ? 0.1 : 1 });

    // ---- the cast
    const lift = seg(t, T.t0 + 0.05, T.t0 + 0.5);
    S.lectern.update(t, { taken: lift >= 1 ? 3 : 2, lift: lift > 0 && lift < 1 ? { n: 3, u: lift } : undefined });
    const turn = smooth(seg(t, T.look - TURN_LEAD, T.look - TURN_LEAD + TURN));
    const toDoor = new THREE.Vector3(0, 2.2, -6.5);
    S.hostess.update(t, {
      pos: behind(SL.lectern, SL.lecternYaw),
      yaw: lerp(SL.lecternYaw, 2.62, turn),
      frameT: sub.frameT,
      arms: (u: number) => armsAt(u, [
        [T.t0 - 0.2, 'take'],
        [T.question, 'cardUp'],
        [T.smallest, 'cardUp'],
        [T.look - 0.1, 'point'],
        [T.blade + 0.6, 'present'],
      ]),
      card: lift >= 1 ? 3 : 0,
      ...(CARD3.on && (shot === 'A' || shot === 'B1') ? { cardFace: CARD3.face, cardFill: CARD3.fill } : {}),
      // (to the door: the eyes lead the turn and the head follows eased; a switched look snapped her head at turn 0.3)
      ...(shot === 'A' || shot === 'B1' ? { look: c.pos } : { lookKeys: [[0, new THREE.Vector3(3.6, 1.5, 1.1)], [T.look - TURN_LEAD + 0.1 * TURN, toDoor]] as [number, THREE.Vector3][] }),
      smile: shot === 'D1' ? 1 : 0.6,
      brow: shot === 'B1' ? 0.35 : 0.1,
    });
    S.skeptic.update(t, {
      pos: behind(SL.podium, SL.podiumYaw),
      yaw: SL.podiumYaw,
      frameT: sub.frameT,
      arms: (u: number) => armsAt(u, [
        [T.t0, 'crossArms'],
        [T.machines - 0.1, 'scoff'],
        [T.fantasy + 0.6, 'crossArms', 0.55], // (the fold back eased over 0.55 s: review round 2)
      ]),
      look: shot === 'C1' ? c.pos : new THREE.Vector3(0.3, 2.2, -1.6),
      brow: shot === 'C1' ? -0.25 : 0,
      browL: shot === 'C1' ? 0.7 : 0,
      lean: -0.05,
    });
    S.podium.update(t, { score: 0, answer: smooth(seg(t, T.self, T.self + 0.15)) * (1 - smooth(seg(t, T.look, T.look + 0.3))) });

    // ---- the plate's light
    S.plate.pose(onPlate ? 1.0 : 0);

    // ---- focus per shot
    let focus: number | undefined;
    if (shot === 'A') focus = c.pos.distanceTo(S.hostess.anchor('head'));
    if (shot === 'B1') focus = c.pos.distanceTo(S.hostess.anchor('head'));
    if (shot === 'C1') focus = c.pos.distanceTo(S.skeptic.anchor('head'));
    if (shot === 'C2') focus = c.pos.distanceTo(S.chart.uv(0.5, 0.5));
    if (shot === 'D1') focus = c.pos.distanceTo(S.hostess.anchor('head')) * 1.6;
    if (shot === 'D2') focus = c.pos.distanceTo(S.out.anchor('lens'));
    if (shot === 'F') focus = c.pos.distanceTo(S.row.anchor(2));
    if (shot === 'D1' || shot === 'F2') focus = c.pos.distanceTo(new THREE.Vector3(0, 1.2, 0));
    if (shot === 'E') focus = c.pos.distanceTo(S.plate.anchor('page'));
    if (focus !== undefined) cin.shot(c.pos, c.tgt, { fov: c.fov, aperture: ap, focus });

    // ---- grade per shot
    if (shot === 'E') {
      cin.grade.exposure = 0.95;
      cin.grade.bloom = 0.12;
      cin.grade.halation = 0.08;
      cin.grade.vignette = 0.3;
      cin.grade.saturation = 1.0;
      cin.grade.contrast = 1.04;
      cin.grade.aberration = 0.15;
      cin.grade.gain = [1, 1, 1];
    }
    if (shot === 'D2') {
      cin.grade.exposure = 1.0;
      cin.grade.bloom = 0.28;
      cin.grade.gain = [1.02, 1, 0.97];
    }
    if (shot === 'D1' || shot === 'F' || shot === 'F2') {
      // daylight: neutral-to-warm whites, more saturation (green lawn, blue sky), the tungsten no longer pushed warm
      cin.grade.exposure = lerp(1.0, shot === 'F' ? 0.85 : 0.95, sun);
      cin.grade.bloom = lerp(0.32, 0.16, sun);
      cin.grade.halation = lerp(0.32, 0.12, sun);
      cin.grade.contrast = lerp(1.08, 1.14, sun);
      cin.grade.saturation = lerp(1.06, 1.14, sun);
      cin.grade.gain = [lerp(1.04, 1.0, sun), 1, lerp(0.95, 1.02, sun)];
    }
  },

  hud(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    const { T } = S;
    const cin = ctx.cin;
    const P = cin.portrait;
    const shot = shotAt(S, t);
    if (shot === 'E' && P && E_BAND_P.on) {
      // the baize under the algae line before the pull-back brings the real one in (E_BAND_P)
      const u = seg(t, T.algae - 0.05, T.see + E_PULL_END);
      const a = E_BAND_P.a * (1 - smooth(seg(u, E_BAND_P.out[0], E_BAND_P.out[1])));
      if (a > 0.002) {
        const c = cin.hud;
        const y0 = cin.H * (E_BAND_P.top - E_BAND_P.feather);
        const y1 = cin.H * E_BAND_P.top;
        const [r, g, b] = E_BAND_P.rgb;
        const grad = c.createLinearGradient(0, y0, 0, y1);
        grad.addColorStop(0, `rgba(${r},${g},${b},0)`);
        grad.addColorStop(1, `rgba(${r},${g},${b},${a})`);
        c.save();
        c.fillStyle = grad;
        c.fillRect(0, y0, cin.W, y1 - y0);
        c.fillStyle = `rgba(${r},${g},${b},${a})`;
        c.fillRect(0, y1, cin.W, cin.H - y1);
        c.restore();
      }
    }
    if (shot === 'D2') {
      const a = clamp01((t - T.blade) / 0.2) * (1 - seg(t, T.algae - 0.3, T.algae - 0.05));
      caption(cin, V3.grassTag, { id: 'quiz/v3/grass', y: P ? 0.2 : 0.14, a, glow: 1 });
    }
    if (shot === 'F2') {
      const a = clamp01((t - T.ooh - F2_CUT) / 0.15);
      caption(cin, V3.ai, { id: 'quiz/v3/ai', y: P ? 0.84 : 0.85, a, glow: 1 });
    }
  },

  lyrics(ctx, t): LyricLook {
    const S = ST.get(ctx);
    const shot = S ? shotAt(S, t) : 'A';
    const P = ctx.cin.portrait;
    // (9:16 LINE9_P.ooh: "Ooooh!" from the bonus's cut, on the dark beside her)
    if (P && LINE9_P.on && S && shot === 'F2') {
      const first = ctx.clock.linesIn('bonus')[0];
      if (first && t >= first.t0 - PULL_LEAD) return { ...VOICES, voices: { ...VOICES.voices, backing: { theme: 'gold', scale: 2.0 } }, place: LINE9_P.ooh.place, x: LINE9_P.ooh.x };
    }
    // on the plate: landscape over the empty lower half of the left-hand page; portrait on the grass below the page
    if (shot === 'E') return P ? { ...VOICES, place: 0.95 } : { ...VOICES_ON_PAPER, ...E_LYRIC_L };
    if (shot === 'F') return { ...VOICES, voices: { ...VOICES.voices, backing: { theme: 'gold', scale: 2.2 } }, place: P ? 0.2 : 'high' };
    if (shot === 'F2') return { ...VOICES, voices: { ...VOICES.voices, backing: { theme: 'gold', scale: 2.0 } }, place: P ? 0.62 : 0.66, x: P ? 0.5 : 0.62 };
    // B2: the board fills the left, the line sits beside it over the dark stage (never across the WOULD IT? panel)
    if (shot === 'B2') return P ? { ...VOICES, place: 0.9 } : { ...VOICES, place: 0.55, x: 0.76, width: 0.4 };
    if (shot === 'C2') return { ...VOICES, place: P ? 0.88 : 0.9 };
    // D1: the daylight is behind the words: ink them dark over the sunlit haze in the doorway, above the plaque rail
    // (16:9: right of the hostess, on the pale deck: centred it lay across her)
    if (shot === 'D1') return { ...VOICES_ON_PAPER, ...(P ? { place: 0.58 } : { place: 0.72, x: 0.66, width: 0.5 }) };
    if (shot === 'D2') return { ...VOICES, place: P ? 0.84 : 'low' };
    if (shot === 'C1' && !P) return { ...VOICES, ...LYRIC_PLACE.C1.l };
    // A (portrait): below the gold lectern's top, over its dark teal base
    // (9:16 LINE9_P.A: on the lectern's front in B1's ink)
    if (shot === 'A' && P && LINE9_P.on && Q3_ON && S) return { ...VOICES_ON_PAPER, ...LINE9_P.A, goneBy: S.T.whats - 0.1 };
    if (shot === 'A') return { ...VOICES, place: P ? 0.93 : 'low', ...(P && Q3_ON && S ? { goneBy: S.T.whats - 0.1 } : {}) };
    // B1: off her dress (LYRIC_PLACE.B1)
    if (shot === 'B1' && P && Q3_ON && S) {
      const { ride, ...look } = B1_LYRIC_P;
      return { ...VOICES_ON_PAPER, ...look, place: look.place + ride * smooth(seg(t, S.T.whats - 0.1, S.T.sunlight - 0.5)), goneBy: S.T.whats - 0.1 };
    }
    if (shot === 'B1') return { ...VOICES, ...(P ? LYRIC_PLACE.B1.p : LYRIC_PLACE.B1.l) };
    return { ...VOICES, place: P ? 0.84 : 'low' };
  },
};

export default section;

void BP;
