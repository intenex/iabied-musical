import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, hit, clamp01 } from '../../../kit/anim.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { VOICES } from '../look.ts';
import { SHARED, OUTRO } from '../copy.ts';
import { SH } from '../palette.ts';
import { ShHall, HALL, gradeExposure, gradeLog } from '../../../heroes/sh-hall.ts';
import { HALL_NIGHT } from '../../../heroes/sh-hall-night.ts';
import { ShLog } from '../../../heroes/sh-log.ts';
import { CAST, Engineer, engLightOn, followPath } from './engineers.ts';
import { Darkroom } from '../../../heroes/sh-darkroom.ts';
import { drawCaption, drawTag } from '../../../heroes/sh-caption.ts';
import { nightHour, runClock } from '../night.ts';
import { outroTimes, type OutroTimes } from './intro-time.ts';
import { Exterior, EXT } from './intro-exterior.ts';
import { ContactSheet } from './outro-sheet.ts';
import { Office } from './outro-office.ts';
import { glide, steadyOn } from './cam.ts';
import { freshBackground } from './fresh-bg.ts';

/**
 * OUTRO · 223.6 → 273.7 · the morning after. THE LOG reads the morning report one sentence at a time (each prints on
 * builder B's printer: the canonical program types it with the voice), then Sable whispers "Good morning." Builder A.
 * Storyboard: docs/storyboard-10.md (OUTRO). Book: Ch. 7, the next morning: several modest theorems; a new internal
 * language the interpreters haven't made sense of, "pretty common with new models"; a few last gradients reinforce
 * the thinking that proved them (Sable chose those reinforcements); release; a springtime Monday, hundreds of
 * megacorporations upgraded.
 *
 * Shots (chosen by frame time; words from intro-time.ts › outroTimes):
 *   O0  start → "Hour"            the final chorus's hall carried on: dawn rising through the skylight, every trail
 *                                 violet, the tripod's shutter still open (E ends at dawn 0.42, violet 1, seeds 0.22)
 *   O1  "Hour" → "Results"        the lens and the timer: the leaf shutter snaps shut on "Hour" (the trails stop
 *                                 growing and freeze), the timer reads 16:00:00
 *   O2  "Results" → "Several"     the control room in the morning: two engineers come back with coffee, seen from behind
 *                                 and lean over the printer; the fan-fold stack is huge; STAFF ON SITE: 2
 *   O3  "Several" → "Model"       the night's film as a contact sheet under the desk lamp: three frames circled in
 *                                 grease pencil, ✓ MODEST — SHIP IT
 *   O4  "Model" → "cannot"        the loupe slides onto a late frame: violet glyph-trails nobody can read
 *   O4b "cannot" → "Normal"       the panel's INTERPRETED readout: 0.3%
 *   O5  "Normal" → "Prepare"      the printer types NORMAL FOR NEW MODELS and a grease-pencil tick lands beside it
 *   O6  "Prepare" → "Good"        THE PAYOFF in E's darkroom: the morning's print comes up in the developer (the last
 *                                 gradients) and the amber seeds come up first and strongest; it's lifted and pegged
 *                                 up to dry; caption OUTRO.payoff; the panel's PREPARE FOR RELEASE (canonical)
 *   O7  "Good" → O8               sunrise floods the hall; the tripod, shutter closed; every GPU still lit
 *   O8  → O9                      Galvanic in morning light, the road out empty
 *   O9  → END_CARD                a desk calendar, SPRINGTIME MONDAY, against an office tower whose screens flip one by
 *                                 one to UPGRADED; caption OUTRO.release
 *   O10 END_CARD → end            the end card in the log's type on a strip of green-bar paper (SHARED.endCard)
 * Words: copy.ts OUTRO (+ SHARED). Props: outro-sheet.ts. Exterior: intro-exterior.ts. Edit map: ../EDIT.md (A).
 */

// ---------------------------------------------------------------- tweakables
/** O0: where the final chorus left the hall (sh-e's end state at 223.6) */
const FROM_FINAL = { dawn: 0.42, violet: 1, seeds: 0.22 };
/** dawn reaches 1 by "Good" */
const DAWN_FULL_LAG = 0.0;
/** O1: the shutter snaps shut over SHUT_DUR s from "Hour"; the trails stay frozen this long, then fade */
const SHUT_DUR = 0.07;
const TRAIL_HOLD = 3.5;
/** O1: the light on the field camera (relative to the lens) */
const CAM_KEY = { color: '#ffd9b0', power: 2.4, pos: new THREE.Vector3(0.75, 0.55, -0.85), angle: 0.55, penumbra: 1 };
/** O2: the first engineer sets off this long after "Results" (they walk in past the lens); negative is before it */
const RETURN_LAG = -0.55;
/** O2: the engineers, always seen from behind (sweep 8): they walk in past the lens and stop on the camera's side of the
 *  printer, left of it, their backs three-quarter to us and the lit printer beside them; a close-up never gets a face.
 *  `from`, `via`, `end`: their way over the floor (world x, z); keep the stand and its feet clear (it spans x 1.3-2.3,
 *  z 1.45-2.05) and leave the printer in view past the first one's shoulder */
const STAND = [
  { from: [3.15, 5.35], via: [2.35, 3.95], end: [1.92, 2.98] },
  { from: [2.2, 5.5], via: [1.6, 4.15], end: [1.2, 3.12] },
];
/** O2: their walking speed (m/s), and how long after the first the second sets off (s) */
const WALK_SPEED = 1.15;
const SECOND_AFTER = 0.45;
/** O6: develop ramp (s from "Prepare"), then lift and clip (s from "release"' end; the lift takes 0.8 s and the travel
 *  to the line follows it at once, over CLIP_DUR s: the print must be pegged before O7's cut ("Good" − 0.7); it used to
 *  be cut mid-flight). The framing cuts from the tray to the drying line LINE_CUT s into the lift (round 3: 0, as the
 *  tongs take the print: 0.3 s in, the hand on the tongs came down over the tray macro's lens and
 *  a cone of forearm, review-a 251.2-251.6; later, the hanging print filled the lens like a curtain). The travel to
 *  the line starts at CLIP_AT (round 3: 1.9, was 2.2; sweep 7: 1.45, 0.05 s after the cut, so the print rises into the
 *  line's frame at once: it stood empty, bottles and the safelight, for about a second) */
const DEVELOP_DUR = 2.6;
const LIFT_AT = 1.4;
const CLIP_AT = 1.45;
const CLIP_DUR = 1.0;
const LINE_CUT = 0;
/** O6: the push from the tray onto the print ends this long after "Prepare" (s), on a minimum-jerk ease (round 3: it was
 *  a smoothstep to "Prepare" + 1.2, which stopped dead, a kink of 2.5 px a frame² in 9:16; the longer window keeps the
 *  peak speed the same) */
const TRAY_PUSH_END = 1.6;
/** O7 → O8 → O9 → O10 cuts (s after "morning"' end) */
const O8_AT = 4.2;
const O9_AT = 8.8;
const END_CARD_AT = 13.5;
/** O9: the screens flip over this window (s from O9's start) */
const FLIP_DUR = 3.6;
/** O8: the lab at first light (0 night .. 1 full morning; sweep 7: 0.5 → 0.6, it read overcast at normal size) */
const EXT_DAWN = 0.6;
/** O8: the slow push in across the car park (m along the view, over the shot). Shorter in portrait: a push drifts
 *  the sign (right of centre) outward, and the narrow frame lost its end (round 3) */
const O8_PUSH = { l: 5, p: 3 };
/** O5: the paper feeds this many lines just after "models" so NORMAL FOR NEW MODELS rises above the ribbon into view,
 *  and the red grease-pencil tick lands beside it this long after "models" ends (once the line has risen) */
const O5_FEED = 3;
/** O5: the camera centres on this share of the line's length (a little right of its middle, toward the tick) */
const O5_COL = 0.62;
const TICK_AFTER = 0.6;
/** O9: the bloom (sweep 7: the grade's 0.5 spread the bright window over the whole frame as a milky veil, and the
 *  towers, the sky's colour and the sun's shadows washed out in it) */
const O9_BLOOM = 0.16;
/** O9: the lens's aperture: small enough that the screens across the street read while the desk stays sharp */
const O9_APERTURE = 0.0035;
/** O8: the bloom (sweep 7: the low sun's glow spread a veil over the whole site, the clouds and the mist lost in it) */
const O8_BLOOM = 0.2;
/** O9: the laptop's screen flips to UPGRADED this long into the shot */
const LAPTOP_FLIP = 1.3;

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const EXT_AT = V3(0, 0, 3000);
const DARK_AT = V3(40, 0, 0);
const OFFICE_AT = V3(0, 0, -3000);
/** the contact sheet on its cutting mat (3 mm) on the bench (top 0.76) */
const SHEET_AT = V3(-2.6, 0.763, 0.8);
/** O3/O4: the hall's dawn fill under the control room's ceiling (the hemisphere and the skylight's sun reach the bench
 *  unshadowed, an even grey); the desk lamp keys the sheet (LAMP in outro-sheet.ts) */
const DESK_DAWN = 0.3;
/** O2: the control room's light in the morning, as in I2a-I3 (intro.ts TROFFER_KEY; sweep 7: the room was lit evenly by
 *  the troffer's point light, the printer's env reflections and the hall's dawn, the printer small in a flat grey
 *  room). The troffer's soft downlight from its printer-side edge (`pos`, aimed `aim` above the print line) keys the
 *  printer and the engineers with shadows on the floor; the troffer's even point light drops to `fill` of itself, the
 *  printer's env reflections to `env`, and the hall's dawn under the ceiling to `dawn`. The desk on the bench at the
 *  left (outro-sheet.ts: the contact sheet under its lamp, LAMP/LAMP_BODY) shows as the room's warm practical */
const O2_KEY = { color: '#eef4ff', power: 30, pos: V3(0.35, 3.1, 3.3), aim: V3(0, 0.1, 0), angle: 0.42, penumbra: 0.9, fill: 0.12, env: 0.2, dawn: 0.4, map: 2048, soft: 7 };
/**
 * O2: THE LIGHT ON THE TWO ENGINEERS (sweep 10 round 3; the critic: "an unlit grey room and figures like untextured game
 * characters, seen from behind with no separation from the background": they stand at the edge of the troffer key's
 * cone, so only the dim fill reached them). Three lights that come up with the room's (positions in the world, m).
 * They are seen from behind, so every light comes from the far side of them: the lens sees the shadow side of a back
 * with its edges lit, which is what gives a back its shape.
 *   key     the troffer's light on the people: a soft warm-white spot from above, on the printer's side of them and
 *           to the left, so the lens sees lit shoulders, hair and the near side of a face
 *   rim     the hall's cool light through the glass, from beyond them on the lens's right, aimed LOW (`aim`: hip
 *           height) and narrow: an edge on the sleeves, hands and trouser legs. The heads are outside its cone
 *   bounce  the lit page, warm, on hands, chests, the mug and softly on the faces that read it: a spot from the print
 *           line toward the two (`off` from the print line, `reach` m), so it never lights the paper or the printer
 *           itself (a point light there burnt the page white)
 * Tried and dropped: the rim aimed at chest height (it lit the faces pale blue in profile; and aimed past the printer
 * it burnt a streak on its lid); a key over the printer (the page clipped); a key from the lens's side (flat: it shows
 * the jackets as smooth plastic). `map` px > 0 gives the key its own shadow map (0: the troffer key's shadows and the
 * grade's contact shadow ground the shoes).
 * `aim` is where the two stand. power 0 switches a light off; `&eng10=0` shows the shot as it was.
 */
const O2_PEOPLE = {
  aim: V3(1.56, 1.25, 3.05),
  key: { color: '#fff1dc', power: 19, pos: V3(0.55, 3.05, 2.45), angle: 0.4, penumbra: 1, decay: 1, map: 0, soft: 5 },
  rim: { color: '#9db4ff', power: 26, pos: V3(3.6, 2.2, -0.6), aim: V3(1.6, 0.8, 3.05), angle: 0.2, penumbra: 1, decay: 1 },
  bounce: { color: '#ffe9cf', power: 2.4, off: V3(0, 0.1, 0.3), angle: 0.75, reach: 2.6 },
};
/**
 * O2 IN 9:16: BOTH ENGINEERS IN THE FRAME (round 6; the critic's defect 11: the one engineer in frame was sliced by the
 * left edge with his back to us, the second was out of frame). From CAM.O2.p's end the two and the printer span 47° and
 * the tall frame sees 35°. The pull-back ends further back and further round to their side, so the two stand inside the
 * left two thirds, three-quarter from behind, and the printer is at the right past the first one's shoulder:
 *   b, tgt, fov   where the 9:16 pull-back ends (CAM.O2.p's `a`, `ta` start it as before)
 * `on: false`, or `&pair10=0` on the studio URL, = as it was.
 */
const O2_PAIR_P = { on: true, b: V3(3.85, 1.5, 4.9), tgt: V3(1.38, 0.95, 2.4), fov: 60 };
let pairQ: boolean | undefined;
function pairOn() {
  if (pairQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    pairQ = !(q && q.get('pair10') === '0');
  }
  return O2_PAIR_P.on && pairQ;
}
/**
 * O2, THE RETURN (round 8; the critic's defect 1 and AAA rows 1-2: "smooth figurines who walk in, stop and freeze in a
 * flat grey room", at the moment the story's joke pays off). Two changes, both aspects:
 * THE LIGHT. They are people in a dark room in front of a lit page, seen from behind: dark shapes with an edge. The
 * key on them is nearly off (`key`, a share of O2_PEOPLE.key's power), so their backs stop showing as smooth lit
 * cloth; the hall's cool rim and the page's warm bounce carry their outline (`rim`, `bounce`, shares); the room's even
 * grey sinks (`dawn`, `fill`: shares of O2_KEY's), so the page is the brightest thing in the frame from the shot's
 * first frame.
 * THE SETTLE. Each made one move as they stopped (the turn to the page) and was a statue from then to the cut. Now
 * each has one small eased move after the stop, then stillness (`settle`, one entry a person, in STAND's order): the
 * head tips down to the page (`nod`, rad), the body leans in (`lean`, rad), the mug comes up a little (`mug`, m). It
 * starts `lead` s before the feet stop and takes `dur` s, so nobody is ever fully still before the cut.
 *   l   16:9's pull-back ends a little further back and aims higher (`b`, `tgt`): headroom over the taller one, whose
 *       head touched the top edge (9:16 keeps `O2_PAIR_P`)
 * `on: false`, or `&return10=0` on the studio URL, = as it was.
 */
const O2_RETURN = {
  on: true,
  key: 0,
  rim: 0.8,
  bounce: 0.6,
  dawn: 0.15,
  fill: 0.2,
  settle: [
    { nod: 0.24, lean: 0.02, mug: 0.09 },
    { nod: 0.12, lean: 0.07, mug: 0.0 },
  ],
  lead: 0.25,
  dur: 1.1,
  l: { b: V3(3.95, 1.5, 4.45), tgt: V3(1.3, 0.92, 1.9) },
};
let returnQ: boolean | undefined;
function returnOn() {
  if (returnQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    returnQ = !(q && q.get('return10') === '0');
  }
  return O2_RETURN.on && returnQ;
}
/**
 * O2's FLOOR AS WORN VINYL (round 8, last stretch; the critic's AAA row 2: "the film's best prop, small on its stand
 * in the middle of an empty dark floor"). The control room's floor was one flat dark colour at roughness 0.9, so the
 * troffer's key and the panel's green lit nothing round the stand. In O2 only it takes a sheen (`sheen`: roughness
 * 0.9 -> 0.45) and a little more value (`lift`), so the key pools round the stand and the room reads as a floor.
 * Through `HallState.roomFloor` (sh-hall.ts: absent = as it always was, set every frame).
 * `on: false`, or `&floor10=0` on the studio URL, = as it was.
 */
/**
 * O2 IN 9:16: "RESULTS, EXCELLENT." GONE BEFORE HIS FEET REACH IT (round 9; critic 9's defect 3). At O2_LINE_P's place the
 * plate faced out across the walking man's shoes at 231.2-231.5. It now fades from the end of "excellent." and has gone
 * `after` s later (the kit's `goneBy`), before his feet arrive. 16:9 is not touched.
 * `on: false`, or `&capgo10=0` on the studio URL, = as it was.
 */
const O2_CAP_GONE = { on: true, after: 0.25 };
let capgoQ: boolean | undefined;
function capGoneOn() {
  if (capgoQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    capgoQ = !(q && q.get('capgo10') === '0');
  }
  return O2_CAP_GONE.on && capgoQ;
}
/**
 * O2 IN 16:9: "RESULTS, EXCELLENT." GONE BEFORE HIS LEG REACHES IT (round 10; critic 10's row 2). At the 16:9 place the
 * plate stayed whole about 0.8 s after its last word and the walking man's right leg came in behind its left third
 * (231.3 his thigh, 231.5 across his knee and shin). As in 9:16 (O2_CAP_GONE), it now fades from the end of
 * "excellent." (`T.excellentEnd`, keyed to the word) and has gone `after` s later (the kit's `goneBy`). 9:16 is not
 * touched. `on: false`, or `&capgol10=0` on the studio URL, = as it was.
 */
const O2_CAP_GONE_L = { on: true, after: 0.25 };
let capgolQ: boolean | undefined;
function capGoneLOn() {
  if (capgolQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    capgolQ = !(q && q.get('capgol10') === '0');
  }
  return O2_CAP_GONE_L.on && capgolQ;
}
const O2_FLOOR = { on: true, sheen: 1, lift: 0 };
let floorQ: boolean | undefined;
function o2FloorOn() {
  if (floorQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    floorQ = !(q && q.get('floor10') === '0');
  }
  return O2_FLOOR.on && floorQ;
}
/**
 * O2: THE WOMAN AT THE PRINTER DOWN TO HIS LEVEL (round 9; critic 9's defect 2: "the woman's tan jacket and hair are
 * evenly lit from behind, though her back is to the page ... she still reads as a figurine"). No new light: what her
 * camel coat, her hair and her skin give back is scaled down, the way a colourist would key her and pull her down.
 * Her own O2 instance only (the shared people materials are cloned onto her meshes at setup; the hero file is not
 * touched): `back` is the share of light her surfaces return, `edge` keeps the side that faces the printout at full
 * strength, fading in from a facing of `edge[0]` to `edge[1]` (the cosine between her surface and the way to the
 * page), so the page's warm bounce still draws her outline. Set every frame from film time by O2's update (`back` in
 * O2, 1 elsewhere, where she is not drawn anyway). `on: false`, or `&herdim10=0` on the studio URL, = as it was.
 */
const O2_HER_DIM = { on: true, back: 0.75, edge: [0.15, 0.75] as [number, number] };
let herdimQ: boolean | undefined;
let herdimK: number | undefined;
function herDimOn() {
  if (herdimQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    herdimQ = !(q && q.get('herdim10') === '0');
    // probe only: &herdimk=<share> tries another `back` without an edit
    const k = q ? Number(q.get('herdimk')) : NaN;
    herdimK = Number.isFinite(k) && k > 0 ? k : undefined;
  }
  return O2_HER_DIM.on && herdimQ;
}
/** clones the people materials on one person's meshes (her own objects) with a film-time share on what they return */
function dimPerson(root: THREE.Object3D, toPage: THREE.Vector3) {
  const u = { uHerDim: { value: 1 }, uHerPage: { value: toPage.clone().normalize() } };
  const done = new Map<THREE.Material, THREE.Material>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const src = m.material as THREE.MeshPhysicalMaterial;
    if (src.name !== 'al-people-regions') return;
    let c = done.get(src);
    if (!c) {
      const k = src.clone();
      const ob = src.onBeforeCompile.bind(src);
      const key = src.customProgramCacheKey.bind(src);
      const [e0, e1] = O2_HER_DIM.edge;
      k.onBeforeCompile = (sh, r) => {
        ob(sh, r);
        Object.assign(sh.uniforms, u);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uHerDim;\nuniform vec3 uHerPage;')
          .replace(
            '#include <opaque_fragment>',
            `{ vec3 wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz); float f = smoothstep(${e0.toFixed(3)}, ${e1.toFixed(3)}, dot(wN, uHerPage)); outgoingLight *= mix(uHerDim, 1.0, f); }\n#include <opaque_fragment>`,
          );
      };
      k.customProgramCacheKey = () => key() + '-herdim10';
      done.set(src, k);
      c = k;
    }
    m.material = c;
  });
  return u.uHerDim;
}
/**
 * O2 IN 16:9 OPENS NEAR THE PRINTER (round 9; critic 9's AAA row 2: "a small printer in a wide dark floor with the light
 * pool off to its left"). 16:9's pull-back starts where 9:16's does in spirit: near, the page large (`a`, aimed at
 * the printout, `ta` from the log's print anchor), and the move that is already there reveals the room as they arrive; it ends where it
 * ended (O2_RETURN.l's `b`). `on: false`, or `&o2open10=0` on the studio URL, = as it was.
 */
const O2_OPEN_L = { on: true, a: V3(2.72, 1.36, 3.05), ta: V3(0, -0.18, 0) };
let o2openQ: boolean | undefined;
function o2OpenOn() {
  if (o2openQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    o2openQ = !(q && q.get('o2open10') === '0');
  }
  return O2_OPEN_L.on && o2openQ;
}
/** O5: the same troffer key on the NORMAL FOR NEW MODELS close (sweep 7: the close was milky and low-contrast, the
 *  printer lit evenly by the hall's dawn and its env reflections): the key's power here, the printer's env, the hall's
 *  dawn under the ceiling and the troffer's even point light (as O2_KEY's) */
const O5_KEY = { power: 30, env: 0.2, dawn: 0.4, fill: 0.12 };

const CAM = {
  /** O0: a clean cut on the outro's downbeat to the tripod seen from its front right, low, the control room's green
   *  window far behind (it used to start a hair off the final chorus's last framing: a 108 px jump that read as a
   *  glitch); a creep a → b. O1's close on the lens is a cut-in on the same axis */
  O0: { l: { a: V3(1.9, 1.05, -15.0), b: V3(1.78, 1.08, -14.65), tgt: V3(0.0, 1.38, -11.2), fov: 40 }, p: { a: V3(1.55, 1.05, -15.4), b: V3(1.45, 1.08, -15.05), tgt: V3(0.0, 1.32, -11.2), fov: 62 } },
  /** O1: the lens, three-quarter front (offset from the tripod's feet). 9:16 (round 3): tighter and higher (fov
   *  46 → 37, aim 1.45 → 1.53, the lens 2 cm up), so the timer under the lens is out of frame as in 16:9 (a fragment
   *  of its dial sat in the bottom corner under the caption, review-a 225-228.5; at fov 40 / aim 1.47 it still
   *  showed); the caption gives the time */
  O1: { l: { a: V3(0.42, 1.56, -11.86), b: V3(0.34, 1.54, -11.74), tgt: V3(0.0, 1.47, -11.22), fov: 30 }, p: { a: V3(0.36, 1.58, -11.96), b: V3(0.3, 1.56, -11.84), tgt: V3(0.0, 1.53, -11.22), fov: 37 } },
  /** O2: an eased pull-back from a close on the printer (a, aimed at ta: the stand whole with its feet, its carton and
   *  the read-along in the pool under it) to the engineers' framing (b, aimed at tgt) as they come back and stop
   *  beside it: their heads to the stand's front feet fill the frame there, so the closer lens can only be at the start
   *  (sweep 7: a push-in from 3.8 m left the printer small while it printed alone; a tighter lens at the end cut the
   *  stand's feet, its carton and the engineers' feet). The move ends as they settle (~231.9). (Eleventh pass: 16:9's
   *  `ta.y` 0.45 → 0.52 and its read-along 0.86 → 0.88 (LYRIC_PLACE): the start looked down on the floor, now the hall's
   *  window shows along the top; at 0.6 the stand's front feet went behind the read-along) */
  O2: { l: { a: V3(3.34, 1.5, 3.59), b: V3(3.79, 1.5, 4.13), ta: V3(1.8, 0.52, 1.9), tgt: V3(1.3, 0.8, 1.9), fov: 38 }, p: { a: V3(3.03, 1.5, 3.33), b: V3(3.46, 1.5, 3.88), ta: V3(1.8, 0.5, 1.9), tgt: V3(1.45, 0.95, 1.9), fov: 58 } },
  /** O3/O4: over the contact sheet (offset from SHEET_AT); 9:16 ends its push a little higher and aims a touch right,
   *  so the red ✓ MODEST — SHIP IT stays whole in the tall frame (it was cut to "MODEST — SHI", 236.5-238) */
  O3: { l: { a: V3(0.04, 0.47, 0.66), b: V3(0.03, 0.43, 0.58), tgt: V3(0.01, 0.0, -0.02), fov: 34 }, p: { a: V3(0.04, 0.55, 0.66), b: V3(0.04, 0.5, 0.58), tgt: V3(0.02, 0.0, -0.04), fov: 48 } },
  /** O4: over the loupe's resting place (`off` from it). 9:16 pans `pan` m along x (the lens and its aim together): the
   *  loupe filled the tall frame's width and its left rim ran off the frame's left edge; now it sits whole, near the
   *  centre (twelfth pass) */
  O4: { l: { off: V3(0.02, 0.16, 0.07), fov: 30, pan: 0 }, p: { off: V3(0.02, 0.2, 0.03), fov: 44, pan: -0.008 } },
  /** O4b: the readout (offset from it; the panel faces −z). The lens sits a little above the readout so the room light's
   *  reflection in the panel glass falls above its INTERPRETED label, not on it */
  /** `aim`: where the lens points, from the readout. 16:9 aims 7 cm under it and is a little wider (26 -> 29), so the
   *  whole "0.3%" stands above the log's line: the line's card lay across the digits' lower half and hid the decimal
   *  point, so it read "07%" (sweep 10 round 3). 9:16 has the line at the top and aims at the readout */
  O4b: { l: { off: V3(-0.5, 0.22, -1.9), aim: V3(0, -0.07, 0), fov: 29 }, p: { off: V3(-0.35, 0.2, -2.3), aim: V3(0, 0, 0), fov: 40 } },
  O5: { l: { a: V3(0.06, 0.06, 0.4), b: V3(0.03, 0.085, 0.32), up: 0.05, fov: 30 }, p: { a: V3(0.05, 0.075, 0.5), b: V3(0.02, 0.1, 0.42), up: 0.075, fov: 44 } },
  O7: { l: { a: V3(1.3, 0.55, -6.4), b: V3(1.0, 0.6, -7.6), tgt: V3(0, 3.2, -40), fov: 44 }, p: { a: V3(1.1, 0.55, -6.2), b: V3(0.8, 0.6, -7.4), tgt: V3(0, 4.0, -40), fov: 66 } },
  /** O9: from inside an office, the calendar on the sill, the tower across the street */
  O9: { l: { a: V3(0.42, 1.32, 1.05), b: V3(0.36, 1.3, 0.88), tgt: V3(-0.25, 1.32, -1.0), fov: 40 }, p: { a: V3(-0.1, 1.36, 1.6), b: V3(-0.12, 1.34, 1.42), tgt: V3(-0.15, 1.38, -1.0), fov: 58 } },
};

type Shot = 'O0' | 'O1' | 'O2' | 'O3' | 'O4' | 'O4b' | 'O5' | 'O6' | 'O7' | 'O8' | 'O9' | 'O10';
const SHOTS: Shot[] = ['O0', 'O1', 'O2', 'O3', 'O4', 'O4b', 'O5', 'O6', 'O7', 'O8', 'O9', 'O10'];
function starts(T: OutroTimes): Record<Shot, number> {
  return {
    O0: T.start,
    O1: T.hour - 0.35,
    O2: T.results - 0.45,
    O3: T.several - 0.4,
    O4: T.model - 0.4,
    O4b: T.cannot - 0.2,
    O5: T.normal - 0.3,
    O6: T.prepare - 0.4,
    O7: T.good - 0.7,
    O8: T.morningEnd + O8_AT,
    O9: T.morningEnd + O9_AT,
    O10: T.morningEnd + END_CARD_AT,
  };
}
function shotAt(T: OutroTimes, t: number): Shot {
  const S = starts(T);
  let s: Shot = 'O0';
  for (const k of SHOTS) if (t >= S[k]) s = k;
  return s;
}
function span(T: OutroTimes, s: Shot): [number, number] {
  const S = starts(T);
  const i = SHOTS.indexOf(s);
  return [S[s], i < SHOTS.length - 1 ? S[SHOTS[i + 1]] : T.end];
}

/**
 * O2's LINE UNDER THE ENGINEER'S FEET IN 9:16 (round 8, second builder; the critic's defect 9). "Results, excellent."
 * sat at 0.84 of the tall frame and faded out across the walking man's calves and feet as he stopped (231.2-231.8).
 * At `p` it lies on the dark floor under his feet, clear of both of them from the stop to the cut.
 * `on: false`, or `&cap10=0` on the studio URL, = as it was (LYRIC_PLACE.O2.p).
 */
const O2_LINE_P = { on: true, p: 0.9 };
let capQ: boolean | undefined;
function o2LineOn() {
  if (capQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    capQ = !(q && q.get('cap10') === '0');
  }
  return O2_LINE_P.on && capQ;
}

const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = {
  O0: { l: 0.86, p: 0.84 },
  O1: { l: 0.86, p: 0.84 },
  O2: { l: 0.88, p: 0.84 },
  O3: { l: 0.88, p: 0.86 },
  /** (9:16: the loupe lies in the frame's lower half, so the log's line sits at the top, where O4b keeps it: it lay over
   *  the loupe's lens and rim, and jumped to the top at the O4b cut mid-line; twelfth pass) */
  O4: { l: 0.88, p: 0.13 },
  /** (9:16: the tile under the readout is PREPARE FOR RELEASE; the log's line sits above the readout instead) */
  O4b: { l: 0.86, p: 0.13 },
  O5: { l: 0.86, p: 0.84 },
  O6: { l: 0.88, p: 0.86 },
  O7: { l: 0.62, p: 0.66 },
  O8: { l: 0.86, p: 0.84 },
  O9: { l: 0.86, p: 0.84 },
  O10: { l: 0.86, p: 0.84 },
};

interface State {
  hall: ShHall;
  log: ShLog;
  dr: Darkroom;
  ext: Exterior;
  sheet: ContactSheet;
  officeSet: Office;
  office: THREE.Group;
  people: { e: Engineer; walk: ReturnType<typeof followPath>; face: number; end: THREE.Vector3; t0: number }[];
  /** O2_HER_DIM's share on the woman's materials (null: the flag is off) */
  herDim: { value: number } | null;
  normal: { line: number; cols: number } | null;
  T: OutroTimes;
  /** O2's troffer key (O2_KEY) and the printer's standard materials (their env reflections dim in O2) */
  key: THREE.SpotLight;
  camKey: THREE.SpotLight;
  /** O2's lights on the engineers: key, rim, bounce (O2_PEOPLE) */
  peopleLights: THREE.Light[];
  envMats: THREE.MeshStandardMaterial[];
}
const ST = new WeakMap<SectionCtx, State>();

const section: CinemaSection = {
  async setup(ctx) {
    const cin = ctx.cin;
    const T = outroTimes(ctx);
    const hall = await ShHall.create(cin);
    ctx.group.add(hall.group);
    const log = await ShLog.create(cin, ctx.clock);
    log.group.position.copy(HALL.slots.printer);
    log.group.rotation.y = HALL.slots.printerYaw;
    log.panel.group.position.copy(HALL.slots.panel);
    log.panel.group.rotation.y = HALL.slots.panelYaw;
    ctx.group.add(log.group, log.panel.group);
    log.panel.relabel('staff', T.results + 0.8, OUTRO.staff); // the panel counts them back in as they come through the door
    log.feed(O5_FEED, T.modelsEnd + 0.1);
    log.compile();
    // the printed line the tick lands beside (the canonical program types the spoken line)
    const nj = log.jobs.find((j) => /^NORMAL FOR NEW MODELS/i.test(j.text));
    const normal = nj ? { line: nj.lines[0], cols: nj.text.length } : null;
    const dr = new Darkroom(cin);
    await dr.ready;
    dr.group.position.copy(DARK_AT);
    ctx.group.add(dr.group);
    const ext = await Exterior.create(cin);
    ext.group.position.copy(EXT_AT);
    ctx.group.add(ext.group);
    const sheet = await ContactSheet.create(cin);
    sheet.group.position.copy(SHEET_AT);
    ctx.group.add(sheet.group);
    // the office (O9): a desk at a tall window in low morning sun, the laptop, the calendar, a mug; the towers across
    // the street (sweep 7: rebuilt, outro-office.ts)
    const officeSet = await Office.create(cin);
    const office = officeSet.group;
    office.position.copy(OFFICE_AT);
    ctx.group.add(office);
    // the two engineers coming back with coffee, through the door to the printer (the shutter closed at O1: they are
    // simply there, no long exposure; sweep 8: they were raymarched see-through dummies with light bands behind them)
    const t0 = T.results + RETURN_LAG;
    const people = [CAST.hoodie, CAST.coat].map((dress, i) => {
      const way = STAND[i];
      const end = V3(way.end[0], 0, way.end[1]);
      const pts = [V3(way.from[0], 0, way.from[1]), V3(way.via[0], 0, way.via[1]), end];
      const e = new Engineer(cin, dress, { mug: true, seed: 11 + i * 5 });
      ctx.group.add(e.group);
      // the way they face once stopped: the printout (the paper over the platen)
      const read = log.anchor('print').sub(end);
      const face = Math.atan2(read.x, read.z);
      const s0 = t0 + i * SECOND_AFTER;
      return { e, walk: followPath(pts, s0, WALK_SPEED), face, end, t0: s0 };
    });
    await Promise.all(people.map((q) => q.e.ready));
    // O2_HER_DIM: her own materials, with a film-time share on what they give back (off: her materials as they were)
    const herDim = herDimOn() ? dimPerson(people[1].e.person.group, log.anchor('print').sub(people[1].end.clone().setY(1.2))) : null;
    // O2's troffer key: one shadow-casting spot (the renderer's shadow map is on for the film, intro.ts); the printer,
    // its paper and stand cast and receive
    const key = new THREE.SpotLight(O2_KEY.color, 0, 0, O2_KEY.angle, O2_KEY.penumbra, 2);
    key.position.copy(O2_KEY.pos);
    key.target.position.copy(log.anchor('print')).add(O2_KEY.aim);
    key.castShadow = true;
    key.shadow.mapSize.set(O2_KEY.map, O2_KEY.map);
    key.shadow.radius = O2_KEY.soft;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.01;
    key.shadow.camera.near = 1.5;
    key.shadow.camera.far = 12;
    key.visible = false;
    ctx.group.add(key, key.target);
    const camKey = new THREE.SpotLight(CAM_KEY.color, CAM_KEY.power, 0, CAM_KEY.angle, CAM_KEY.penumbra, 2);
    camKey.visible = false;
    ctx.group.add(camKey, camKey.target);
    // O2's lights on the engineers (O2_PEOPLE)
    const pk = O2_PEOPLE.key, pr = O2_PEOPLE.rim, pb = O2_PEOPLE.bounce;
    const pKey = new THREE.SpotLight(pk.color, 0, 0, pk.angle, pk.penumbra, pk.decay);
    pKey.position.copy(pk.pos);
    pKey.target.position.copy(O2_PEOPLE.aim);
    if (pk.map > 0) {
      pKey.castShadow = true;
      pKey.shadow.mapSize.set(pk.map, pk.map);
      pKey.shadow.radius = pk.soft;
      pKey.shadow.bias = -0.0004;
      pKey.shadow.normalBias = 0.012;
      pKey.shadow.camera.near = 0.6;
      pKey.shadow.camera.far = 6;
    }
    const pRim = new THREE.SpotLight(pr.color, 0, 0, pr.angle, pr.penumbra, pr.decay);
    pRim.position.copy(pr.pos);
    pRim.target.position.copy(pr.aim);
    const pBounce = new THREE.SpotLight(pb.color, 0, pb.reach, pb.angle, 1, 1);
    pBounce.position.copy(log.anchor('print')).add(pb.off);
    pBounce.target.position.copy(O2_PEOPLE.aim);
    const peopleLights = [pKey, pRim, pBounce];
    for (const l of peopleLights) l.visible = false;
    ctx.group.add(pKey, pKey.target, pRim, pRim.target, pBounce, pBounce.target);
    const envMats: THREE.MeshStandardMaterial[] = [];
    log.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        const sm = mat as THREE.MeshStandardMaterial;
        if (sm.isMeshStandardMaterial && !envMats.includes(sm)) {
          sm.userData.env0 = sm.envMapIntensity;
          envMats.push(sm);
        }
      }
    });
    ST.set(ctx, { hall, log, dr, ext, sheet, officeSet, office, people, normal, T, key, camKey, peopleLights, envMats, herDim });
  },

  prepare(ctx, t) {
    ST.get(ctx)?.log.prepare(t);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    freshBackground(ctx.cin); // the void as a fresh page draws it (fresh-bg.ts, &bg10=0)
    const st = ST.get(ctx)!;
    const { T, hall, log, dr } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const k = P ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const [s0, s1] = span(T, shot);
    const u = easeInOutCubic(seg(t, s0, s1));

    // ---- the morning
    const dawn = lerp(FROM_FINAL.dawn, 1, smooth(seg(t, T.start, T.good + DAWN_FULL_LAG)));
    const shut = t < T.hour ? 1 : 1 - clamp01((t - T.hour) / SHUT_DUR);
    const inHall = shot === 'O0' || shot === 'O1' || shot === 'O2' || shot === 'O3' || shot === 'O4' || shot === 'O4b' || shot === 'O5' || shot === 'O7';
    hall.group.visible = inHall;
    log.group.visible = inHall;
    log.panel.group.visible = inHall;
    st.sheet.group.visible = shot === 'O2' || shot === 'O3' || shot === 'O4';
    dr.group.visible = shot === 'O6';
    st.ext.group.visible = shot === 'O8';
    st.office.visible = shot === 'O9';
    const atDesk = shot === 'O3' || shot === 'O4';
    // O2: the troffer keys the room (O2_KEY)
    const roomLight = smooth(seg(t, T.results - 2.2, T.results - 1.6));
    st.key.visible = shot === 'O2' || shot === 'O5';
    st.key.intensity = shot === 'O5' ? O5_KEY.power : O2_KEY.power * roomLight;
    const pOn = shot === 'O2' && engLightOn();
    const ret = shot === 'O2' && returnOn() ? O2_RETURN : null;
    const share = ret ? [ret.key, ret.rim, ret.bounce] : [1, 1, 1];
    [O2_PEOPLE.key.power, O2_PEOPLE.rim.power, O2_PEOPLE.bounce.power].forEach((pw, i) => {
      st.peopleLights[i].visible = pOn && pw > 0;
      st.peopleLights[i].intensity = pw * share[i] * roomLight;
    });
    // O0/O1: a soft warm spot on the field camera, so its mahogany and brass read (it was a flat black box)
    st.camKey.visible = shot === 'O1';
    st.camKey.position.copy(HALL.slots.lens).add(CAM_KEY.pos);
    st.camKey.target.position.copy(HALL.slots.lens);
    for (const m of st.envMats) m.envMapIntensity = m.userData.env0 * (shot === 'O2' ? O2_KEY.env : shot === 'O5' ? O5_KEY.env : 1);
    hall.update(cin, {
      t,
      field: { run: 1, violet: FROM_FINAL.violet, seeds: FROM_FINAL.seeds, breath: 0.12, kick: ctx.clock.audio.kickP(t), gain: 1 - 0.25 * dawn },
      banks: 0,
      dawn,
      dawnFill: atDesk ? DESK_DAWN : shot === 'O2' ? O2_KEY.dawn * (ret ? ret.dawn : 1) : shot === 'O5' ? O5_KEY.dawn : 1,
      stars: { hour: nightHour(ctx.clock, t), open: true },
      room: { light: roomLight, fill: shot === 'O2' ? O2_KEY.fill * (ret ? ret.fill : 1) : shot === 'O5' ? O5_KEY.fill : 1, green: 1, door: smooth(seg(t, T.results + RETURN_LAG - 0.3, T.results + RETURN_LAG + 0.4)) * (1 - smooth(seg(t, T.results + 2.6, T.results + 3.4))) },
      tripod: { shutter: shut, timer: runClock(ctx.clock, t), limit: 16, hand: nightHour(ctx.clock, t), press: 0 },
      streams: { level: 1, open: 0, close: T.hour, exposure: TRAIL_HOLD, rail: 1, arc: 0.6, rise: 0.5, curl: 0.4, violet: 1, width: 1.1 },
      roomFloor: shot === 'O2' && o2FloorOn() ? { sheen: O2_FLOOR.sheen, lift: O2_FLOOR.lift } : undefined,
    });
    log.update(t);
    // the engineers by the printer: they walk in, turn to the printout, and read
    const inO2 = shot === 'O2';
    if (st.herDim) st.herDim.value = inO2 ? herdimK ?? O2_HER_DIM.back : 1;
    st.people.forEach((q, i) => {
      const w = q.walk(t);
      // as they stop they turn to the printout (the last of the walk's ease), and lean in a little to read
      const stop = smooth(seg(t, q.t0 + q.walk.dur - 0.9, q.t0 + q.walk.dur + 0.15));
      let dy = q.face - w.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const seed = q.t0 * 3.1;
      // the settle (O2_RETURN): one small eased move after the stop, then still
      const sv = ret ? ret.settle[i] : null;
      const halt = q.t0 + q.walk.dur - (ret ? ret.lead : 0);
      const set = sv && ret ? easeInOutCubic(seg(t, halt, halt + ret.dur)) : 0;
      q.e.update(t, {
        pos: w.pos,
        yaw: w.yaw + dy * stop,
        dist: w.dist,
        gait: w.gait,
        look: st.log.anchor('print'),
        lookAmt: 0.7 * stop,
        nod: 0.1 * stop + (sv ? sv.nod * set : 0),
        lean: 0.05 * stop + 0.012 * stop * Math.sin((t + seed) * 0.7) + (sv ? sv.lean * set : 0),
        sway: 0.01 * stop * Math.sin((t + seed) * 0.5),
        mugUp: sv ? sv.mug * set : 0,
        frameT: sub.frameT,
        visible: inO2,
      });
    });
    // the darkroom payoff
    const dev = smooth(seg(t, T.prepare, T.prepare + DEVELOP_DUR));
    dr.update(t, {
      develop: dev,
      seeds: 1,
      seedGlow: 0.9,
      slide: 1,
      lift: smooth(seg(t, T.releaseEnd + LIFT_AT, T.releaseEnd + LIFT_AT + 0.8)),
      clip: smooth(seg(t, T.releaseEnd + CLIP_AT, T.releaseEnd + CLIP_AT + CLIP_DUR)),
      rock: 0.5 * (1 - smooth(seg(t, T.releaseEnd + LIFT_AT - 0.2, T.releaseEnd + LIFT_AT))),
      safelight: 1,
      roomLight: 0,
      enlarger: 0,
    });
    st.ext.update({ dawn: EXT_DAWN, carsT: -1, windows: 0.55, sign: 0.9, pxH: cin.pxH });
    // the loupe's resting place on the language frame (O4 aims there, still, and the loupe slides into the frame)
    st.sheet.placeLoupe(1);
    const loupeRest = st.sheet.anchor('loupe');
    st.sheet.placeLoupe(easeInOutCubic(seg(t, T.model - 0.2, T.model + 0.7)));
    if (shot === 'O9') st.officeSet.update({ t, flip: smooth(seg(t, starts(T).O9 + 0.6, starts(T).O9 + 0.6 + FLIP_DUR)), laptop: seg(t, starts(T).O9 + LAPTOP_FLIP - 0.06, starts(T).O9 + LAPTOP_FLIP + 0.06) });

    // ---- camera
    let pos = new THREE.Vector3();
    let tgt = new THREE.Vector3();
    let fov = 35;
    let aperture = 0.01;
    let focus: number | undefined;
    if (shot === 'O0') {
      const c = CAM.O0[k];
      pos = c.a.clone().lerp(c.b, glide(seg(t, s0, s1)));
      tgt = c.tgt.clone();
      fov = c.fov;
      aperture = 0.016;
      focus = pos.distanceTo(c.tgt);
    } else if (shot === 'O7') {
      const c = CAM[shot][k];
      pos = c.a.clone().lerp(c.b, u);
      tgt = c.tgt.clone();
      fov = c.fov;
      aperture = 0.016;
      focus = pos.distanceTo(HALL.slots.tripod) * 0.9;
    } else if (shot === 'O1') {
      const c = CAM.O1[k];
      pos = c.a.clone().lerp(c.b, u);
      tgt = c.tgt.clone();
      fov = c.fov;
      aperture = 0.005;
      focus = pos.distanceTo(hall.anchor('lens'));
    } else if (shot === 'O2') {
      const c = CAM.O2[k];
      const pair = cin.portrait && pairOn() ? O2_PAIR_P : null;
      const wide = !cin.portrait && returnOn() ? O2_RETURN.l : null;
      const a0 = !cin.portrait && o2OpenOn() ? O2_OPEN_L.a : c.a;
      pos = a0.clone().lerp(pair ? pair.b : wide ? wide.b : c.b, u);
      const ta0 = !cin.portrait && o2OpenOn() ? st.log.anchor('print').add(O2_OPEN_L.ta) : c.ta;
      tgt = ta0.clone().lerp(pair ? pair.tgt : wide ? wide.tgt : c.tgt, u);
      fov = pair ? c.fov + (pair.fov - c.fov) * u : c.fov;
      aperture = 0.012;
    } else if (shot === 'O3') {
      const c = CAM.O3[k];
      pos = SHEET_AT.clone().add(c.a.clone().lerp(c.b, u));
      tgt = SHEET_AT.clone().add(c.tgt);
      fov = c.fov;
      aperture = 0.006;
      focus = pos.distanceTo(SHEET_AT);
    } else if (shot === 'O4') {
      const c = CAM.O4[k];
      // a still frame on the loupe's resting place (it used to ride the sliding loupe); a creep of 2 cm
      const lp = loupeRest;
      pos = lp.clone().add(c.off).add(V3(c.pan, -0.02 * u, 0));
      tgt = lp.clone().add(V3(c.pan, -0.01, P ? -0.035 : 0));
      fov = c.fov;
      aperture = 0.002;
      focus = pos.distanceTo(lp);
    } else if (shot === 'O4b') {
      const c = CAM.O4b[k];
      const rd = log.panel.anchor('readout');
      pos = rd.clone().add(c.off).add(V3(0, 0, 0.08 * u));
      tgt = rd.clone().add(c.aim);
      fov = c.fov;
      aperture = 0.008;
    } else if (shot === 'O5') {
      // framed on the NORMAL FOR NEW MODELS line where it spends the shot (it types, then the feed lifts it into
      // view), so the tick beside it is in frame in both aspects
      const c = CAM.O5[k];
      const nm = st.normal;
      const pr = nm ? steadyOn((tt) => log.linePoint(nm.line, tt, nm.cols * O5_COL), s0, s1) : log.anchor('print');
      pos = pr.clone().add(c.a.clone().lerp(c.b, u));
      tgt = pr.clone().add(V3(0, c.up, 0));
      fov = c.fov;
      aperture = 0.006;
      focus = pos.distanceTo(tgt);
    } else if (shot === 'O6') {
      // the framing switches to the drying line as a cut, so it's picked on the FRAME's time (on sub.t it blended)
      const lifted = sub.frameT > T.releaseEnd + LIFT_AT + LINE_CUT;
      const f = dr.framing(lifted ? 'line' : 'trayMacro', P);
      const f0 = dr.framing('tray', P);
      const v = lifted ? 1 : glide(seg(t, s0, T.prepare + TRAY_PUSH_END));
      pos = lifted ? f.pos.clone() : f0.pos.clone().lerp(f.pos, v);
      tgt = lifted ? f.target.clone() : f0.target.clone().lerp(f.target, v);
      fov = lifted ? f.fov : lerp(f0.fov, f.fov, v);
      aperture = 0.004;
    } else if (shot === 'O8') {
      const c = EXT.cams.morning[k];
      // a slow push in across the car park
      pos = c.pos.clone().add(c.pos.clone().sub(c.tgt).normalize().multiplyScalar(O8_PUSH[k] * (1 - u))).add(EXT_AT);
      tgt = c.tgt.clone().add(EXT_AT);
      fov = c.fov;
      aperture = 0.02;
      focus = 60;
    } else if (shot === 'O9') {
      const c = CAM.O9[k];
      pos = c.a.clone().lerp(c.b, u).add(OFFICE_AT);
      tgt = c.tgt.clone().add(OFFICE_AT);
      fov = c.fov;
      aperture = O9_APERTURE; // (sweep 8: wide open, the towers' flipping screens were a grey blur; the point of the shot)
      focus = pos.distanceTo(OFFICE_AT.clone().add(V3(-0.15, 1.08, 0)));
    } else {
      pos = V3(0, 1.6, 0).add(OFFICE_AT);
      tgt = V3(0, 1.6, -5).add(OFFICE_AT);
    }
    // (no handheld shake: the frame holds still)
    cin.shot(pos, tgt, { fov, aperture, focus });

    // ---- grade
    const logWorld = shot === 'O2' || shot === 'O4b' || shot === 'O5' || shot === 'O3' || shot === 'O4';
    if (logWorld) gradeLog(cin, { exposure: shot === 'O5' ? 0.72 : 0.9 });
    // the toe lift is the night hall's (O0, O1: the close shots' small one): the darkroom, the dawn, the exterior and the office
    // keep the curve as it was
    else gradeExposure(cin, { exposure: shot === 'O7' ? 1.05 : shot === 'O9' ? 0.82 : 1.0, toe: shot === 'O0' || shot === 'O1' ? HALL_NIGHT.toeClose : 0 });
    if (shot === 'O8') cin.grade.bloom = O8_BLOOM;
    if (shot === 'O9') {
      cin.grade.halation = 0.3;
      cin.grade.bloom = O9_BLOOM;
    }
    if (shot === 'O6') cin.grade.halation = 0.5;
    if (shot === 'O1') cin.grade.flash = hit(t, T.hour, 0.08) * 0.35;
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const shot = shotAt(T, t);
    const [s0, s1] = span(T, shot);
    const capY = P ? 0.12 : 0.13;
    if (shot === 'O6') drawCaption(cin, OUTRO.payoff, { id: 'sixteen/outro/cap-payoff', y: capY, t, tIn: T.release, tOut: s1, frame: 24, w: P ? 0.88 : 0.7 });
    if (shot === 'O6') drawTag(cin, OUTRO.developer, cin.W * 0.5, cin.H * (P ? 0.24 : 0.27), { id: 'sixteen/outro/tag-developer', t, tIn: T.prepare + 0.3, tOut: T.release + 0.2 });
    if (shot === 'O5') {
      // beside the printed NORMAL FOR NEW MODELS once the feed has lifted it into view (never on the ribbon)
      const nm = st.normal;
      const at = nm ? st.log.linePoint(nm.line, t, nm.cols + 1) : st.log.anchor('print');
      greaseTick(cin, cin.project(at), t, T.modelsEnd + TICK_AFTER, P);
    }
    if (shot === 'O9') drawCaption(cin, OUTRO.release, { id: 'sixteen/outro/cap-release', y: capY, t, tIn: s0 + 0.5, tOut: s1, frame: 1, w: P ? 0.88 : 0.7 });
    if (shot === 'O10') endCard(cin, t, s0);
  },

  shutter: 0.5,
  samples: 8,

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...VOICES };
    const s = shotAt(st.T, t);
    const lp = LYRIC_PLACE[s];
    const look: LyricLook = { ...VOICES, place: P ? (s === 'O2' && o2LineOn() ? O2_LINE_P.p : lp.p) : lp.l };
    // 9:16: "Results, excellent." gone before his feet reach it (O2_CAP_GONE; the same value all section long)
    if (P && o2LineOn() && capGoneOn()) look.goneBy = st.T.excellentEnd + O2_CAP_GONE.after;
    // 16:9: the same, before his leg walks in behind it (O2_CAP_GONE_L)
    if (!P && capGoneLOn()) look.goneBy = st.T.excellentEnd + O2_CAP_GONE_L.after;
    return look;
  },
};
export default section;

/** THE END CARD: the footnote's idea in the log's own type, on a strip of green-bar paper over black */
function endCard(cin: SectionCtx['cin'], t: number, t0: number) {
  const c = cin.hud;
  const W = cin.W;
  const H = cin.H;
  const P = cin.portrait;
  const a = smooth(seg(t, t0 + 0.2, t0 + 1.0));
  c.save();
  c.globalAlpha = 1;
  c.fillStyle = '#030403';
  c.fillRect(0, 0, W, H);
  c.globalAlpha = a;
  const pw = Math.min(W - 128, P ? W * 0.9 : W * 0.62);
  const ph = P ? H * 0.42 : H * 0.56;
  const px = (W - pw) / 2;
  const py = (H - ph) / 2;
  c.fillStyle = SH.paper;
  c.fillRect(px, py, pw, ph);
  // green bars every three lines, tractor holes down both edges
  const lineH = ph / 18;
  c.fillStyle = SH.bar;
  for (let i = 0; i < 18; i += 6) c.fillRect(px + 34, py + i * lineH, pw - 68, lineH * 3);
  c.fillStyle = '#030403';
  for (let y = py + lineH * 0.5; y < py + ph; y += lineH) {
    c.beginPath();
    c.arc(px + 16, y, 6, 0, Math.PI * 2);
    c.arc(px + pw - 16, y, 6, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = SH.ink;
  const E = SHARED.endCard;
  const box = (y0: number, h: number) => ({ x: px + 60, y: py + y0 * ph, w: pw - 120, h: h * ph });
  const draw = (txt: string, b: { x: number; y: number; w: number; h: number }, size: number, id: string, lines = 2) => {
    const r = fitText(c, txt, b, { id, family: 'Martian Mono', weight: 500, maxSize: size, minSize: 14, align: 'center', valign: 'middle', maxLines: lines });
    drawFitted(c, r);
  };
  draw(E.line1, box(0.1, 0.18), P ? 56 : 52, 'sixteen/outro/end-1', 1);
  draw(E.line2, box(0.3, 0.26), P ? 40 : 34, 'sixteen/outro/end-2', 3);
  c.globalAlpha = a * smooth(seg(t, t0 + 1.6, t0 + 2.2));
  draw(E.next, box(0.6, 0.1), P ? 30 : 26, 'sixteen/outro/end-next', 1);
  c.globalAlpha = a * 0.7;
  draw(`${E.title} · ${E.sub}`, box(0.8, 0.12), P ? 22 : 20, 'sixteen/outro/end-title', 2);
  c.restore();
}

/** a red grease-pencil check mark, stroked on over 0.35 s from t0, starting just right of screen point p (the end of
 *  the printed line it ticks) */
function greaseTick(cin: SectionCtx['cin'], p: { x: number; y: number }, t: number, t0: number, P: boolean) {
  const u = clamp01((t - t0) / 0.35);
  if (u <= 0) return;
  const c = cin.hud;
  const k = P ? 0.9 : 0.75;
  const x0 = p.x + 16 * k;
  const y0 = p.y - 2 * k;
  const pts: [number, number][] = [
    [x0, y0],
    [x0 + 26 * k, y0 + 30 * k],
    [x0 + 86 * k, y0 - 52 * k],
  ];
  const L1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
  const L2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]);
  const d = u * (L1 + L2);
  c.save();
  c.strokeStyle = 'rgba(205,30,25,0.92)';
  c.lineWidth = 9 * k;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  if (d <= L1) c.lineTo(pts[0][0] + ((pts[1][0] - pts[0][0]) * d) / L1, pts[0][1] + ((pts[1][1] - pts[0][1]) * d) / L1);
  else {
    c.lineTo(pts[1][0], pts[1][1]);
    const e = (d - L1) / L2;
    c.lineTo(pts[1][0] + (pts[2][0] - pts[1][0]) * e, pts[1][1] + (pts[2][1] - pts[1][1]) * e);
  }
  c.stroke();
  c.restore();
}
