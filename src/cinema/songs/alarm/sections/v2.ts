import './people-gen.ts';
import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { REEL } from '../look.ts';
import { AL_FACES } from '../faces.ts';
import { SHARED, V2 } from '../copy.ts';
import { AL } from '../palette.ts';
import { FilmStock, Intertitle, loadFilmFonts, filmT, drawDecoFrame, silver } from '../../../heroes/al-film.ts';
import { fillFitted } from '../../../kit/fit.ts';
import { AlPerson, AlQuartet, preloadPeople } from '../../../heroes/al-people.ts';
import { QuartetInset } from '../../../heroes/al-people-inset.ts';
import { AlGauge } from '../../../heroes/al-gauge.ts';
import { PrintedCard } from '../../../heroes/al-press.ts';
import { move, minJerk } from '../../../kit/motion.ts';
import { seg, lerp } from '../../../kit/anim.ts';
import { v2Times, type V2Times } from './c-time.ts';
import { Ship, AL_LAMPS } from './c-ship.ts';
import { BoatDeck, DECK, BOAT } from './c-deck.ts';
import { NightSea, nightSky } from './c-sea.ts';

/**
 * V2 · 71.11 → 86.80 · builder C · REEL 2 · 1912 · THE UNSINKABLE SHIP (night-blue newsreel).
 * docs/storyboard-16.md › V2; book: Ch. 12 (the Titanic: No. 6, "safer here", No. 8, "you'll need a pass").
 * Lines (the crooner, sung, never on screen here): "Now the Titanic's taking water, and they're lowering a boat" ·
 * "Why trade a lovely lighted deck for a dinghy that might float?" · "\"We're safer here!\" said a millionaire,
 * and a friend called out with glee" · "\"You'll need a pass to get back on tomorrow morning, wait and see!\"".
 * Every word on screen: copy.ts › V2 (and SHARED.newsreel, SHARED.facts.sank). Edit map: EDIT.md › C · V2.
 *
 * SHOTS (chosen from sub.frameT; hits keyed to words in c-time.ts; newsreel subjects move on filmT):
 *   reel     start → "Titanic's" + REEL_HOLD   the reel card (SHARED.newsreel.reels[1]), a slow push
 *   ship     → "lowering" − LEAD               the liner at night ablaze with light, listing more on "taking water";
 *                                              a slow tripod pan along her (c-ship.ts)
 *   lower    → "Why" − LEAD                    No. 6 lowered down the ship's side in jerks, sailors at the falls
 *   split    → "We're" − LEAD                  the period split-screen: the amber lighted deck | a blue dinghy;
 *                                              the dinghy bobs on "dinghy", rocks on "might float?"
 *   safer    → "said" − LEAD                   the millionaire's dialogue title (V2.safer)
 *   rail     → "and" − LEAD                    the millionaire at the rail, THE GAUGE (ship face) on the wall:
 *                                              black hand on SAFER HERE, the red pendulum leaning toward SINKING
 *   board    → "pass" − LEAD                   the lady steps down into No. 8; her friend waves from the rail
 *   pass     → "tomorrow" + PASS_END           the friend's printed pass (V2.pass); TOMORROW MORNING stamped on "tomorrow"
 *   down     → "wait" + DOWN_HOLD              the camera goes down with No. 8, the friend waving at the rail above
 *   sank     → end (ch2's downbeat)            THE GAUGE close: red swings to SINKING, black still on SAFER HERE;
 *                                              the card SHARED.facts.sank under it, against "…wait and see!"
 */

// ---------------------------------------------------------------- tweakables
/** how long a cut lands before its word (s) */
const LEAD = 0.1;
/** the reel card holds this long past "Titanic's" */
const REEL_HOLD = 0.28;
/** the pass insert ends this long after "tomorrow" (the stamp has landed) */
const PASS_END = 0.45;
/** the descent ends this long after "wait": the last card plays against "…wait and see!" */
const DOWN_HOLD = 0.36;
/** the ship's list over the wide shot (0..1 of c-ship LIST), rising on "taking water"; (mv7 w11) to a full bow-down
 *  trim of LIST.pitch (4.9 deg) on "water", the sea over her forward well deck (0.32 → 0.62 read dead level) */
const SHIP_LIST: [number, number] = [0.6, 1.0];
/** the wide shot's camera: a slow tripod pan from aft to the bow (the ship's frame, metres) */
const SHIP_CAM = { pos: new THREE.Vector3(-40, 4, 400), from: new THREE.Vector3(-36, -12, 0), to: new THREE.Vector3(36, -14, 0), fov: 28, fovP: 46, posP: new THREE.Vector3(-20, 6, 500), fromP: new THREE.Vector3(-55, 10, 0), toP: new THREE.Vector3(30, 8, 0) };
/** (sweep 10, round 6, second builder; with c-ship.ts LAMPS, `?allamps=0` = SHIP_CAM) the wide, with the frame used.
 *  16:9: a longer lens and a shorter drift along her (72 m in 1.6 s smeared every porthole into a dash), her waterline
 *  just above the middle of the frame so the light columns run down toward the read-along (it was at 37%, over a black
 *  lower half). 9:16: from 440 m (500 before), a drift of 56 m (85 before), her waterline a little above the middle.
 *  Ship metres from her waterline amidships: +x to the bow, +y up, +z toward the lens. `hotspotP`: the projector lamp's
 *  hot spot in 9:16 on this shot (1 elsewhere): at 1 its falloff cut the night sky's glow off in a rounded edge a third
 *  of the way up the tall frame, like the top of a wide picture set in a black phone frame */
/** (sweep 10 round 8, critic 8's AAA 3) the wide in 9:16: the ship was a band across the upper middle with the
 *  read-along 0.08 of the height under the end of her reflection and black under it. Now the camera aims `up` metres
 *  higher (ship metres, both ends of the drift), so ship, water and words sit as one block, with more night sky above.
 *  The read-along does not move (it carries over from REEL 2's card). `?altitan=0` = as before */
const AL_TITAN = typeof location === 'undefined' || !/[?&]altitan=0(&|$)/.test(location.search);
const TITAN_TALL = { up: 24 };
const SHIP_WIDE = { pos: new THREE.Vector3(-40, 4, 400), from: new THREE.Vector3(-16, 0, 0), to: new THREE.Vector3(16, -1, 0), fov: 25, fovP: 46, posP: new THREE.Vector3(-10, 6, 440), fromP: new THREE.Vector3(-28, -6, 0), toP: new THREE.Vector3(28, -8, 0), hotspotP: 0.35 };
/** the ship is built at true size and filmed at this scale (the camera's far plane is 400 m) */
const SHIP_SCALE = 0.25;
/** the lowering shot: from outboard, below the deck, looking up at the ship's side (deck frame) */
const LOWER_CAM = { from: new THREE.Vector3(-10.4, 2.9, 2.9), to: new THREE.Vector3(-10.1, 1.9, 3.0), fov: 44, fovP: 64 };
/** how far No. 6 is lowered over the shot (m), in undercranked jerks */
const LOWER_DROP = 3.4;
/** (r3) how much of the boat's drop the lowering shot's aim follows: on the studio clock, eased, without the falls'
 *  jerks (r2 aimed at the boat itself, so the camera jerked with every undercranked step: the probe's POP at 74.0 and
 *  20 px/frame kinks to the cut); the boat still jerks down inside a smooth tilt */
const LOWER_AIM = 0.5;
/** where No. 8 hangs when it's level with the deck (its drop from the davit heads, m) and how far it goes down after */
const BOARD_DROP = 1.62;
/** (r2: 6.5 m in ~1.6 s, on the undercranked clock, dropped the boat-relative camera in 18 fps jumps of up to 77 px a
 *  frame; now a slower, smooth descent: the hull slides up behind at a lifeboat's pace). (r3, mv-cam-d) 1.2 m within
 *  the shot (CAM_SPAN.down), coming to rest on the cut to the gauge: 2.4 m over 1.6 s ran 0.6 s past the cut, so the
 *  frame was still dropping at its fastest when it cut. (mv7) 0.75 m: the closer camera (focus 4.1 m) moved 26 px a
 *  frame (35 in 9:16) at 1.2 m */
const DOWN_DROP = 0.75;
/** (mv7) No. 8 starts down during the pass insert (soft beyond the card, its lantern a bokeh), so the descent goes on
 *  from here: m, eased from rest to rest over the insert */
const PASS_DROP = 0.9;
/** the split: the deck turned to recede from the lens, its rail on the frame's centre line (the matte line);
 *  past the rail, the dinghy on the open sea (x per aspect). (mv7) The rail runs just left of the lens (deckAt.x),
 *  so the right half is all sea: the dinghy three-quarter on to the lens (dinghyYaw), near enough to read its
 *  clinker hull and thwarts by its own lantern (r3: 16 m off, broadside, a black void with a 1-px lamp) */
const SPLIT = { dolly: 1.6, cam: new THREE.Vector3(-0.3, 1.55, 0.8), look: new THREE.Vector3(-0.3, 1.2, -10), fov: 40, fovP: 60, deckAt: new THREE.Vector3(-0.45, 0, -10), dinghy: new THREE.Vector3(2.2, 0, -7.4), dinghyYaw: 0.5 };
/** 9:16 has no room for a side-by-side split: the deck (amber), then a cut on "for" to the dinghy (blue) */
const SPLIT_P = { deckCam: new THREE.Vector3(-0.9, 1.6, 1.6), deckAt: new THREE.Vector3(-3.4, 1.25, -6.5), dinghyCam: new THREE.Vector3(3.1, 1.62, 0.8), dinghy: new THREE.Vector3(4.2, 0, -7.8), fov: 52 };
/** (mv7) the dinghy's sea (c-sea.ts NightSea): its waterline (the split is two plates, so the sea sits at a low
 *  boat's eye level under the lens, not 19 m down: the lantern lays its glitter path to the lens), the lantern's
 *  glitter power, and the dinghy's freeboard (how high its gunwale rides above the water, m) */
const SPLIT_SEA = { y: 0.62, glitter: 1.6 };
const DINGHY_FLOAT = 0.3;
/** the rail shot: from outboard past a lettered lifebuoy (soft, foreground), arcing slowly to the millionaire at the
 *  rail with THE GAUGE on its post behind him; focus racks from the buoy to him on "millionaire" */
const RAIL_CAM = { from: new THREE.Vector3(3.55, 1.22, 1.55), to: new THREE.Vector3(3.1, 1.3, 1.6), at: new THREE.Vector3(-0.3, 1.38, -0.75), fov: 34, fovP: 54, rack: [1.35, 3.5] as [number, number] };
/** (sweep 10, lift 3) THE MILLIONAIRE'S FACE at the rail: under his top hat, turned down to the boat, it was black for
 *  the one second he is on screen ("We're safer here!" needs a pleased face). A soft lamp from the camera's side, a
 *  little toward the deck's arc, level with his face, no shadow, in the rail shot only (it is the boarding shot's
 *  photoflood, `boardKey`, moved: the deck's other shots keep their pixels). `at` is where it stands from
 *  his head (m, deck axes: +x aft along the rail toward the camera, +z outboard), `i` its power. `?alface=0` = before */
const RAIL_FACE = { i: 1.9, at: new THREE.Vector3(0.75, -0.02, 1.05), angle: 0.4, dist: 4 };
/** the deck's lifebuoys (x on the rail): one next to the rail's opening, in the rail and boarding shots' foreground */
const BUOYS = [-7.4, 2.55];
/** the boarding shot (r3): high, from forward and outboard over the boat's bow, looking aft along the rail, so No. 8
 *  hangs level with the deck in the middle of the frame and she crosses it from the deck (right) through the rail's
 *  opening and down into the boat (left), whole and above the lyric; a slow push from → to. 9:16 from further out
 *  (fromP/toP) so the narrow frame keeps her whole path. r1/r2 looked back at the opening from straight outboard: the
 *  boat sat under the bottom edge and she walked toward the lens out of frame (review-a: nobody saw her step in).
 *  (r3c) 9:16 on a longer lens (fovP 43) aimed between her path and her friend: at 52 she stood a fifth of the frame
 *  tall over half a frame of empty boat and black sea */
const BOARD_CAM = {
  from: new THREE.Vector3(5.9, 2.15, 4.35), to: new THREE.Vector3(5.5, 2.05, 4.1), at: new THREE.Vector3(0.9, 0.42, 0.8), fov: 36,
  fromP: new THREE.Vector3(6.7, 2.25, 5.8), toP: new THREE.Vector3(6.3, 2.15, 5.5), atP: new THREE.Vector3(1.14, 0.38, 0.74), fovP: 43,
};
/** (r3) the newsreel's photoflood for the boarding: from the camera's side, high, on her step and the boat (r1/r2 lit
 *  the opening only by the deck's arc key and the wall lamps 6 m away: the step was dim). Intensity, range, cone */
const BOARD_KEY = { pos: new THREE.Vector3(4.6, 3.6, 4.6), at: new THREE.Vector3(0.6, 0.1, 0.9), power: 60, range: 14, angle: 0.5, penumbra: 0.75 };
/** (r3) her step into No. 8, on the newsreel's clock, keyed to "and" / "friend" / "glee": she walks to the opening
 *  facing out (walk: from "and" + walk[0] to + walk[1]), steps over the gunwale and down into the boat (step: from the
 *  walk's end to "friend" + step), the lift over the gunwale (m), then turns to face the ship and her friend (turn:
 *  until "glee" + turn), landing where the descent shot finds her. (mv7) Her legs step through the walk and the step
 *  (strides: steps in each); r3 walked 0.27 m in 0.55 s, then crossed 1.2 m and dropped 0.6 m in 0.32 s with still
 *  legs (a ghosted double frame on the newsreel clock at 81.4-81.7). (mv7 w4) The step eases on a sine (peak speed 1.6x
 *  the mean, was minJerk's 1.9x) and the drop down to the boards takes `drop` of it on its own clock (the fraction of
 *  the step it spans): v2 nested a minJerk drop inside the minJerk step, so she fell 0.6 m in ~0.2 s at 81.55-81.75 */
const BOARD_STEP = { walk: [-0.05, 0.22] as [number, number], step: 1.05, lift: 0.16, drop: [0.35, 0.95] as [number, number], turn: 0.6, yawOut: 0.35, strides: [1.2, 1.6] as [number, number], z: { start: -0.35, edge: -0.08, inBoat: 1.15 } };
/** where they step into the boat: the rail's opening (deck x) */
const RAIL_GAP: [number, number] = [-0.15, 1.15];
/** the descent: the camera goes down with No. 8 (boat-relative), looking up past the lady to the rail where her friend waves */
/** (mv7) low and close over the water by the boat, looking up past the lady (lit by the bow lantern) at the lit
 *  windows of the ship's side sliding up and her friend at the rail; `focus` on her. r3 looked from 6 m out at
 *  the rail and the sky: a dark frame, the boat a grey blob under the lyric */
const DOWN_CAM = { pos: new THREE.Vector3(3.4, 0.35, 2.9), at: new THREE.Vector3(0.5, 0.95, -0.9), fov: 50, fovP: 64, focus: 4.1 };
/** (r3, mv-cam-d) every camera move in v2 starts and ends at rest on its shot's cuts. Each span is [start, end] in s
 *  from the shot's cut in and cut out (the cuts are keyed to words above). The probe on main (2026-10-26) found the
 *  ship's pan running through both of its cuts (4.5 px a frame on its first and last frames, 16:9 and 9:16), the
 *  rail arc starting on the cut at 6 / 8 px a frame, the pass's push cut off half done (3 / 7 px a frame) and the
 *  descent cut at full speed into the gauge close-up (16 / 22 px a frame) */
const CAM_SPAN = { ship: [0, 0] as [number, number], lower: [0, 0] as [number, number], rail: [0, 0.25] as [number, number], down: [0, 0] as [number, number] };
/** (r3, mv-cam-d) the pass's settle push after the stamp lands on "tomorrow": how much nearer (fraction of the
 *  distance), from "tomorrow" + PASS_PUSH.after to the cut (r2: 5 % running 0.3 s past the cut) */
const PASS_PUSH = { amount: 0.03, after: 0.12 };
/** the pass insert: camera distance (m) in each aspect */
const PASS_DIST = { land: 0.4, port: 0.7 };
/** (mv7) the pass lies on the rail's teak cap by the opening (deck x, the cap's top), text toward the deck; the
 *  insert looks down over it (elev, rad above the cap; az, rad round from straight outboard) at No. 8 hanging below
 *  with the lady and the boat's lantern soft beyond; `low` lifts the card into the upper frame (fraction of the
 *  distance), `aperture` the lens. r3 shot it on black, a flat card in a void. (mv7 w8) aperture 0.0025 (was 0.0035: the
 *  boat below was one big soft blob) */
/** (sweep 9) where TOMORROW MORNING lands on the pass (fraction of its height) and its width (fraction of the pass's):
 *  in the clear band under the small line (al-press PASS_LAYOUT); at y 0.74, size 0.6 it was stamped across "to the
 *  unsinkable ship" */
const PASS_STAMP = { y: 0.77, size: 0.46 };
const PASS_AT = { x: 1.55, y: DECK.railH + 0.0306, elev: 0.32, az: 0.55, low: 0.1, aperture: 0.0045 };
/** (mv7 w9) the friend's hand passing the ticket: he stands at the rail just past its stub (`at`, deck frame; `yaw`
 *  toward the lady in the boat below, `lean` over the rail) at the opening's end, his left hand along the cap with its
 *  index tip on the stub (`stub`, the card's own x from its centre), fingers down onto it (`fing`, deck frame: along
 *  the rail toward the card and a little outboard), the rest of the hand off the card, elbow down (`pole`), and
 *  slides it `slide` (m, the card's z on the cap) outboard toward her over `t` (s from "pass", film clock). r3-w8
 *  shot the card lying alone on the rail: a still life with nobody passing it */
const PASS_HAND = { at: new THREE.Vector3(0.95, 0, -0.38), yaw: -0.2, lean: 0.12, stub: 0.062, fing: new THREE.Vector3(0.75, -0.3, 0.45), pole: new THREE.Vector3(0.3, -0.7, -0.6), slide: [-0.012, 0.012] as [number, number], t: [0.05, 0.75] as [number, number] };
/** (mv7) the insert's key: the wall lamps' light from behind the lens (deck frame), power and range; the deck's
 *  arc key and rim drop to `spill` of themselves for the insert, so the card sits in its own pool of light (`cone`,
 *  rad: the pool takes the card and the cap, not the deck below). (mv7 w8) power 11 (was 8), spill 0.12 (was 0.4: the deck's
 *  planks below the rail filled the lower frame in flat grey); the boat's lantern flame and light at `flame`/`lantern` of
 *  themselves (the lady it lit was a big bright blob over the card) and the stock's halation at `halation` (was 0.7) */
const PASS_KEY = { pos: new THREE.Vector3(2.1, 2.5, -1.6), power: 11, range: 6, cone: 0.17, spill: 0.12, flame: 0.35, lantern: 0.3, halation: 0.35 };
/** (mv7 w8) a second deck lamp further along the rail, low and a little outboard: it rakes along the varnished cap (its
 *  grain and a sheen down the rail toward the lens) and gives the card's edge a hard side; `power`, `cone` (rad) */
const PASS_RAKE = { pos: new THREE.Vector3(3.35, DECK.railH + 0.4, 0.25), power: 5, range: 5, cone: 0.32 };
/**
 * (sweep 10, round 8: critic 8's defect 3) THE PASS INSERT ON A PHONE (9:16, 82.9-84.8). The tall frame sees down past
 * the rail to No. 8, where the lady stands looking up: far out of focus under the boat's lantern, a hat over two hollow
 * eyes and a dark mouth with the read-along across her chest, and at the shot's start her head a dark shape behind the
 * pass. 16:9 never sees her in this shot. `lady: false`: she is not drawn in the 9:16 insert (the rail, the pass and
 * the hand, as 16:9 has it; she is back in the next shot, the boat going down). 16:9 is untouched.
 * `?alpassp=0` (or `--q '&alpassp=0'`) = the 9:16 insert before.
 */
const AL_PASSP = typeof location === 'undefined' || !/[?&]alpassp=0(&|$)/.test(location.search);
const PASS_TALL = { lady: false };
/** the gauge close-up: distance in gauge heights */
const SANK_CAM = { dist: 3.9, distP: 5.8 };

type ShotId = 'reel' | 'ship' | 'lower' | 'split' | 'safer' | 'rail' | 'board' | 'pass' | 'down' | 'sank';
interface Shot {
  id: ShotId;
  t0: number;
  t1: number;
}

// ---------------------------------------------------------------- state (built in setup)
let T: V2Times;
let shots: Shot[] = [];
let stock: FilmStock;
let reelCard: Intertitle;
let saferCard: Intertitle;
let ship: Ship;
let deck: BoatDeck;
let boardKey: THREE.SpotLight;
let splitDeck: BoatDeck;
let shipStage: THREE.Group;
let deckStage: THREE.Group;
let splitStage: THREE.Group;
let passRest: THREE.Group;
let passKey: THREE.SpotLight;
let passRake: THREE.SpotLight;
let deckKey: THREE.SpotLight;
let deckRim: THREE.DirectionalLight;
let splitSea: NightSea;
let gauge: AlGauge;
let pass: PrintedCard;
let passStamp = 0;
let sankPanel: THREE.Mesh;
let sankCanvas: HTMLCanvasElement;
let sankKey = '';
let sankAspect = 3.6;
let dye: THREE.Mesh;
let divider: THREE.Mesh;
let dinghy: THREE.Group;
/** look-dev: ?alinset=1 shows THE PEOPLE's quartet iris inset over every v2 shot (for al-a and al-d to preview) */
let inset: QuartetInset | null = null;
/** look-dev: ?alpeople=<role>[,<variant>] puts that figure in a close-up on the deck for every frame */
let lookdev: AlPerson | null = null;
let lookQuartet: AlQuartet | null = null;
let people: { millionaire: AlPerson; friend: AlPerson; lady: AlPerson; sailorA: AlPerson; sailorB: AlPerson; loungeA: AlPerson; loungeB: AlPerson };

const shotAt = (t: number) => shots.find((s) => t >= s.t0 && t < s.t1) ?? shots[t < shots[0].t0 ? 0 : shots.length - 1];

/** the sank card, drawn into canvas `c` at its size: a black card, a deco keyline, the words centred */
function drawSankCard(c: HTMLCanvasElement, text: string, id: string) {
  const g = c.getContext('2d')!;
  g.fillStyle = '#0B0A09';
  g.fillRect(0, 0, c.width, c.height);
  const box = drawDecoFrame(g, c.width, c.height, { inset: 0.06, fans: false, color: '#ECE6D6' });
  g.fillStyle = '#ECE6D6';
  fillFitted(g, text, { x: box.x, y: box.y + box.h * 0.14, w: box.w, h: box.h * 0.72 }, { id, family: 'Fraunces', weight: 600, maxSize: box.h * 0.5, minSize: 12, align: 'center', valign: 'middle', lineHeight: 1.08, padding: box.h * 0.05 });
}

/** the split's per-half dye: a full-frame multiply pass (amber left, night blue right) with a soft matte line */
function dyeQuad() {
  const m = new THREE.ShaderMaterial({
    uniforms: { uRes: { value: new THREE.Vector2(1920, 1080) }, uA: { value: new THREE.Color(AL.amber) }, uB: { value: new THREE.Color(AL.night) } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec2 uRes; uniform vec3 uA; uniform vec3 uB;
      void main(){
        float x = gl_FragCoord.x / uRes.x;
        float k = smoothstep(0.497, 0.503, x);
        // each half takes its dye at its own brightness, as a dye bath does
        vec3 a = uA / max(max(uA.r, uA.g), uA.b);
        vec3 b = uB / max(max(uB.r, uB.g), uB.b);
        gl_FragColor = vec4(mix(a, b, k), 1.0);
      }`,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
  });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  q.frustumCulled = false;
  q.renderOrder = 900;
  return q;
}

const section: CinemaSection = {
  async setup(ctx) {
    const { cin } = ctx;
    preloadPeople([['millionaire'], ['friend'], ['lady'], ['sailor', 0], ['sailor', 1], ['groom'], ['bride']]);
    await loadFilmFonts();
    T = v2Times(ctx);
    shots = [
      { id: 'reel', t0: T.start, t1: T.titanic + REEL_HOLD },
      { id: 'ship', t0: T.titanic + REEL_HOLD, t1: T.lowering - LEAD },
      { id: 'lower', t0: T.lowering - LEAD, t1: T.why - LEAD },
      { id: 'split', t0: T.why - LEAD, t1: T.were - LEAD },
      { id: 'safer', t0: T.were - LEAD, t1: T.said - LEAD },
      { id: 'rail', t0: T.said - LEAD, t1: T.and - LEAD },
      { id: 'board', t0: T.and - LEAD, t1: T.pass - LEAD },
      { id: 'pass', t0: T.pass - LEAD, t1: T.tomorrow + PASS_END },
      { id: 'down', t0: T.tomorrow + PASS_END, t1: T.wait + DOWN_HOLD },
      { id: 'sank', t0: T.wait + DOWN_HOLD, t1: T.end + 0.5 },
    ];
    stock = new FilmStock(ctx.group, { seed: 12 });
    reelCard = new Intertitle(ctx.group);
    saferCard = new Intertitle(ctx.group);
    // ---- the stages, far apart from each other
    shipStage = new THREE.Group();
    shipStage.position.set(0, 0, -9000);
    deckStage = new THREE.Group();
    deckStage.position.set(6000, 0, 0);
    splitStage = new THREE.Group();
    splitStage.position.set(-6000, 0, 0);
    ctx.group.add(shipStage, deckStage, splitStage);
    ship = new Ship(cin);
    ship.group.scale.setScalar(SHIP_SCALE);
    shipStage.add(ship.group);
    // a moonless night: starlight fill from above, a soft light from the camera's side so her white upper works read
    shipStage.add(new THREE.HemisphereLight(0xffffff, 0x000000, 0.35));
    const front = new THREE.DirectionalLight(0xffffff, 0.9);
    front.position.set(-60, 40, 300);
    shipStage.add(front, front.target);
    deck = new BoatDeck(cin, { boatNumber: V2.boat8, railGap: RAIL_GAP, buoys: BUOYS });
    deckStage.add(deck.group);
    // the deck's arc key (high front-left), a rim from the sea side, a little fill
    const key = new THREE.SpotLight(0xffffff, 140, 40, 0.55, 0.6, 1.4);
    deckKey = key;
    key.position.set(-6, 7, 6);
    key.target.position.set(0, 1, -1.5);
    const rim = new THREE.DirectionalLight(0xffffff, 0.9);
    deckRim = rim;
    rim.position.set(4, 5, 10);
    deckStage.add(key, key.target, rim, rim.target, new THREE.HemisphereLight(0xffffff, 0x101010, 0.12));
    // (r3) the boarding's photoflood (on only in that shot; see BOARD_KEY)
    boardKey = new THREE.SpotLight(0xffffff, 0, BOARD_KEY.range, BOARD_KEY.angle, BOARD_KEY.penumbra, 1.4);
    boardKey.position.copy(BOARD_KEY.pos);
    boardKey.target.position.copy(BOARD_KEY.at);
    deckStage.add(boardKey, boardKey.target);
    // ---- THE GAUGE, ship face, on the deckhouse wall
    gauge = await AlGauge.create(cin, { face: 'ship', mode: 'film' });
    deck.gaugePost.add(gauge.group);
    // a little bulkhead lamp over the instrument (it lights the face for the rail and the close-up)
    const glamp = new THREE.SpotLight(0xffffff, 3.2, 3, 0.7, 0.8, 1.6);
    glamp.position.set(0.35, 0.55, 0.55);
    gauge.group.add(glamp, glamp.target);
    gauge.set('black', -1, 'SAFER HERE');
    gauge.set('red', -1, 'TAKING WATER');
    gauge.ease('red', T.safer - 0.4, T.and, 0.82, { over: 0, settle: 0.6 });
    gauge.ease('red', T.wait + DOWN_HOLD + 0.05, T.wait + DOWN_HOLD + 0.6, 'SINKING', { over: 0.05 });
    gauge.tremble('red', T.safer, Infinity, 0.006);
    // ---- the split: a short stretch of deck (its +x end on the frame's centre line), the dinghy on black water
    splitDeck = new BoatDeck(cin, { boatNumber: V2.boat8, chairs: true, davits: false, gaugePost: false });
    splitDeck.group.position.copy(SPLIT.deckAt);
    splitDeck.group.rotation.y = Math.PI / 2;
    splitDeck.boat.visible = false;
    splitStage.add(splitDeck.group);
    // a deck lamp standard near the lens (soft, foreground left)
    {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.6, 10), new THREE.MeshStandardMaterial({ color: silver(0.3), roughness: 0.4, envMap: cin.envMap, envMapIntensity: 0.03 }));
      post.position.set(-1.75, 0.8, -2.9);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.7, 1.6) }));
      globe.position.set(-1.75, 1.66, -2.9);
      const gl = new THREE.PointLight(0xffffff, 2.5, 6, 1.6);
      gl.position.copy(globe.position);
      splitStage.add(post, globe, gl);
    }
    const sk = new THREE.SpotLight(0xffffff, 70, 30, 0.7, 0.7, 1.4);
    sk.position.set(-1.5, 6, 2);
    sk.target.position.set(-4, 0.8, -6);
    splitStage.add(sk, sk.target, new THREE.HemisphereLight(0xffffff, 0x101010, 0.15));
    {
      // (mv7) the dinghy's sea begins at the matte line and runs to the horizon: rippled, so its lantern lays a
      // glitter path to the lens; the night sky's horizon glow over it (and reflected in it) draws the horizon
      splitSea = new NightSea({ size: 400 });
      splitSea.mesh.position.set(SPLIT.cam.x + 0.02 + 200, SPLIT_SEA.y, SPLIT.cam.z - 200 + 0.5);
      splitStage.add(splitSea.mesh);
      const sky = nightSky(300);
      sky.position.set(SPLIT.cam.x, SPLIT_SEA.y, SPLIT.cam.z);
      splitStage.add(sky);
      // the dinghy: No. 8's twin at half size, with its bow lantern (the clone's light and flame)
      dinghy = new THREE.Group();
      const b = deck.boat.clone(true);
      b.position.set(0, 0, 0);
      b.rotation.set(0, 0, 0);
      b.scale.setScalar(0.5);
      dinghy.add(b);
      splitStage.add(dinghy);
    }
    // ---- the people (generic roles; nobody is named)
    const env = cin.envMap;
    people = {
      millionaire: new AlPerson('millionaire', { env }),
      friend: new AlPerson('friend', { env }),
      lady: new AlPerson('lady', { env }),
      sailorA: new AlPerson('sailor', { env, variant: 0 }),
      sailorB: new AlPerson('sailor', { env, variant: 1 }),
      loungeA: new AlPerson('groom', { env }),
      loungeB: new AlPerson('bride', { env }),
    };
    deck.group.add(people.millionaire.group, people.friend.group, people.lady.group, people.sailorA.group, people.sailorB.group);
    splitDeck.group.add(people.loungeA.group, people.loungeB.group);
    await Promise.all(Object.values(people).map((p) => p.ready));
    // ---- the pass (D's press), (mv7) lying on the rail's teak cap by the opening, face up, its text toward the deck
    pass = await PrintedCard.create(cin, { id: 'alarm/v2/pass', kind: 'pass', lines: [V2.pass.line, V2.pass.small] }, { mode: 'film' });
    passStamp = pass.addStamp({ text: V2.pass.stamp, x: 0.42, y: PASS_STAMP.y, rot: -0.05, ink: 'red', size: PASS_STAMP.size });
    passRest = new THREE.Group();
    passRest.position.set(PASS_AT.x, PASS_AT.y, 0);
    passRest.rotation.y = Math.PI;
    pass.group.rotation.x = -Math.PI / 2;
    passRest.add(pass.group);
    deck.group.add(passRest);
    passKey = new THREE.SpotLight(0xffffff, 0, PASS_KEY.range, PASS_KEY.cone, 0.6, 1.4);
    passKey.position.copy(PASS_KEY.pos);
    passKey.target.position.set(PASS_AT.x, PASS_AT.y, 0);
    deck.group.add(passKey, passKey.target);
    passRake = new THREE.SpotLight(0xffffff, 0, PASS_RAKE.range, PASS_RAKE.cone, 0.7, 1.4);
    passRake.position.copy(PASS_RAKE.pos);
    passRake.target.position.set(PASS_AT.x - 0.3, DECK.railH, 0);
    deck.group.add(passRake, passRake.target);
    // ---- the sank card under the gauge, the split's dye and the matte line
    sankCanvas = document.createElement('canvas');
    const sankTex = new THREE.CanvasTexture(sankCanvas);
    sankTex.colorSpace = THREE.SRGBColorSpace;
    sankPanel = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: sankTex, color: new THREE.Color(1.1, 1.1, 1.1) }));
    gauge.group.add(sankPanel);
    dye = dyeQuad();
    ctx.group.add(dye);
    divider = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 3), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    divider.renderOrder = 30;
    splitStage.add(divider);
    const ld = typeof location !== 'undefined' ? /[?&]alpeople=([a-z]+)(?:,(\d))?/.exec(location.search) : null;
    if (ld) {
      const mode = /[?&]live=1/.test(location.search) ? 'live' : 'film';
      if (ld[1] === 'quartet') {
        lookQuartet = new AlQuartet({ mode, env });
        deck.group.add(lookQuartet.group);
        await lookQuartet.ready;
        lookQuartet.asides(ctx.clock.linesIn('ch1').filter((l) => l.voice === 'backing').map((l) => ({ words: l.words.map((w) => ({ ...w, t0: w.t0 + 35.6, t1: w.t1 + 35.6 })) })));
      } else {
        lookdev = new AlPerson(ld[1] as 'crooner', { env, mode, variant: Number(ld[2] ?? 0), detail: /[?&]hero=1/.test(location.search) ? 'hero' : undefined });
        deck.group.add(lookdev.group);
        // the period portrait light: a key three-quarter high from camera left, a rim from behind right
        const lk = new THREE.SpotLight(0xffffff, 22, 8, 0.45, 0.6, 1.4);
        lk.position.set(-1.6, 3.0, -0.2);
        lk.target.position.set(0, 1.6, -2);
        const lr = new THREE.SpotLight(0xffffff, 16, 8, 0.4, 0.6, 1.4);
        lr.position.set(1.4, 2.6, -4.2);
        lr.target.position.set(0, 1.6, -2);
        deck.group.add(lk, lk.target, lr, lr.target);
        await lookdev.ready;
        lookdev.speak(ctx.clock.linesIn('v2'));
      }
    }
    if (typeof location !== 'undefined' && /[?&]alinset=1/.test(location.search)) {
      inset = new QuartetInset(cin, ctx.group, { corner: 'tr' });
      await inset.ready;
      inset.asides(ctx.clock.linesIn('v1').filter((l) => l.voice === 'backing').map((l) => ({ words: l.words.map((w) => ({ ...w, t0: w.t0 + 40, t1: w.t1 + 40 })) })));
    }
  },

  prepare(ctx) {
    reelCard.set(ctx.cin, { style: 'reel', reel: 1, reserve: 0.2 });
    saferCard.set(ctx.cin, { style: 'dialogue', text: V2.safer, reserve: 0.2, id: 'alarm/v2/safer' });
    // the sank card, drawn at the panel's aspect for this frame's orientation
    const portrait = ctx.cin.portrait;
    const key = `${portrait}`;
    if (key !== sankKey) {
      sankKey = key;
      const w = portrait ? 1080 : 1500;
      const h = portrait ? 620 : 420;
      sankCanvas.width = w;
      sankCanvas.height = h;
      drawSankCard(sankCanvas, SHARED.facts.sank, 'alarm/v2/sank');
      ((sankPanel.material as THREE.MeshBasicMaterial).map as THREE.Texture).needsUpdate = true;
      sankAspect = w / h;
    }
  },

  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const shot = shotAt(sub.frameT);
    const P = cin.portrait;
    const tf = filmT(sub, 18);
    // what's on screen (chosen on frameT)
    shipStage.visible = shot.id === 'ship';
    deckStage.visible = shot.id === 'lower' || shot.id === 'rail' || shot.id === 'board' || shot.id === 'pass' || shot.id === 'down' || shot.id === 'sank';
    splitStage.visible = shot.id === 'split';
    // (mv7) the pass on the rail and its key: the insert only
    passRest.visible = shot.id === 'pass';
    passKey.intensity = shot.id === 'pass' ? PASS_KEY.power : 0;
    passRake.intensity = shot.id === 'pass' ? PASS_RAKE.power : 0;
    // (mv7 w8) the card the brightest thing in the insert: the lantern's flame dimmed (its defocused glow filled the
    // top of the frame), less halation (PASS_KEY.flame, .halation); the deck's lights at `spill`
    deck.lantern.intensity = BOAT.lantern.power * (shot.id === 'pass' ? PASS_KEY.lantern : 1);
    deck.flame?.material.color.setScalar(BOAT.lantern.glow * (shot.id === 'pass' ? PASS_KEY.flame : 1)).multiply(new THREE.Color(1, 1, 0.94));
    deckKey.intensity = 140 * (shot.id === 'pass' ? PASS_KEY.spill : 1);
    deckRim.intensity = 0.9 * (shot.id === 'pass' ? PASS_KEY.spill : 1);
    reelCard.mesh.visible = shot.id === 'reel';
    saferCard.mesh.visible = shot.id === 'safer';
    // in 9:16 the split plays as a cut on "for": the deck, then the dinghy
    const splitHalf: 'both' | 'deck' | 'dinghy' = !P ? 'both' : sub.frameT < T.forT - LEAD ? 'deck' : 'dinghy';
    dye.visible = shot.id === 'split' && splitHalf === 'both';
    sankPanel.visible = shot.id === 'sank';
    const u = seg(t, shot.t0, shot.t1);

    // ---- the world (pure in t; newsreel subjects on the undercranked clock)
    ship.update({ list: SHIP_LIST[0] + (SHIP_LIST[1] - SHIP_LIST[0]) * minJerk(seg(tf, T.taking - 0.2, T.water + 0.6)), t });
    let drop = 0;
    let swing = 0;
    if (shot.id === 'lower') {
      const k = seg(tf, T.lowering - 0.05, T.why - 0.1);
      drop = LOWER_DROP * (k + 0.04 * Math.sin(k * 40));
      swing = 0.02 * Math.sin(tf * 5.3);
    } else if (shot.id === 'board' || shot.id === 'rail') {
      drop = BOARD_DROP;
      swing = 0.01 * Math.sin(tf * 3.1);
    } else if (shot.id === 'pass') {
      drop = BOARD_DROP + PASS_DROP * minJerk(seg(t, shot.t0, shot.t1));
      swing = 0.01 * Math.sin(tf * 3.1);
    } else if (shot.id === 'down' || shot.id === 'sank') {
      // on the smooth clock: the camera rides down with the boat (a crane shot), so an undercranked step would jolt
      // the whole frame
      const dn = shots.find((q) => q.id === 'down')!;
      drop = BOARD_DROP + PASS_DROP + DOWN_DROP * minJerk(seg(t, dn.t0 + CAM_SPAN.down[0], dn.t1 + CAM_SPAN.down[1]));
      swing = 0.02 * Math.sin(tf * 4.1);
    }
    deck.update({ boatDrop: drop, boatSwing: swing, boatTilt: shot.id === 'lower' ? 0.03 * Math.sin(tf * 2.2) : 0 });
    boardKey.intensity = shot.id === 'board' ? BOARD_KEY.power : 0;
    gauge.update(t);
    const pm = people;
    const uc = { film: true, frameT: sub.frameT };
    const W = (v: THREE.Vector3) => deck.group.localToWorld(v);
    const boatY = 2.85 - DECK.boatHang - drop;
    pm.millionaire.update(t, { ...uc, visible: shot.id === 'rail', pos: { x: 0.55, y: 0, z: -0.4 }, yaw: 0.55, arms: 'rail', look: W(new THREE.Vector3(0.9, -0.6, 2.4)), lookAmt: 0.55, smile: 0.55 });
    // (sweep 10, lift 3) the millionaire's face lamp is the boarding's photoflood, moved for the rail shot (RAIL_FACE): no
    // new light, so every other deck shot renders the same program and the same pixels
    if (AL_FACES && shot.id === 'rail') {
      const head = deck.group.worldToLocal(pm.millionaire.anchor('head'));
      boardKey.target.position.copy(deckStage.worldToLocal(deck.group.localToWorld(head.clone())));
      boardKey.position.copy(deckStage.worldToLocal(deck.group.localToWorld(head.add(RAIL_FACE.at))));
      boardKey.angle = RAIL_FACE.angle;
      boardKey.penumbra = 1;
      boardKey.distance = RAIL_FACE.dist;
      boardKey.decay = 2;
      boardKey.intensity = RAIL_FACE.i;
    } else {
      boardKey.position.copy(BOARD_KEY.pos);
      boardKey.target.position.copy(BOARD_KEY.at);
      boardKey.angle = BOARD_KEY.angle;
      boardKey.penumbra = BOARD_KEY.penumbra;
      boardKey.distance = BOARD_KEY.range;
      boardKey.decay = 1.4;
    }
    // (r3) her step into No. 8 (BOARD_STEP): a walk to the opening facing out, a step over the gunwale and down into
    // the boat, a turn to face her friend. r1/r2 slid her along one eased arc while she turned her back, so her feet
    // passed through the gunwale and she reached the boat walking backwards
    const inBoat = shot.id === 'pass' || shot.id === 'down' || shot.id === 'sank';
    const BS = BOARD_STEP;
    const tw0 = T.and + BS.walk[0], tw1 = T.and + BS.walk[1], ts1 = T.friend + BS.step, tt1 = T.glee + BS.turn;
    const walkK = minJerk(seg(tf, tw0, tw1));
    const stepS = seg(tf, tw1, ts1);
    const ease = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * u);
    const stepK = ease(stepS);
    const turnK = minJerk(seg(tf, ts1 - 0.1, tt1));
    const floorY = boatY - 0.62;
    // over the gunwale first (her feet clear it at the near edge), then down to the boards
    const dropK = ease(seg(stepS, BS.drop[0], BS.drop[1]));
    const ladyZ = lerp(BS.z.start, BS.z.edge, walkK) + (BS.z.inBoat - BS.z.edge) * stepK + (DECK.boatOut - BS.z.inBoat) * turnK;
    const ladyY = floorY * dropK + BS.lift * Math.sin(Math.PI * Math.min(1, stepS / 0.7)) * (1 - dropK);
    const friendHead = W(new THREE.Vector3(1.65, 1.7, -0.45));
    const turnS = inBoat ? 1 : ease(seg(turnK, 0.45, 1));
    const lookS = ease(seg(turnK, 0.2, 0.7));
    pm.lady.update(t, {
      ...uc,
      visible: shot.id === 'board' || (shot.id === 'pass' && (PASS_TALL.lady || !P || !AL_PASSP)) || shot.id === 'down',
      pos: inBoat ? { x: 0.5, y: floorY, z: DECK.boatOut } : { x: 0.5, y: ladyY, z: ladyZ },
      yaw: inBoat ? Math.PI * 0.85 : lerp(BS.yawOut, Math.PI * 0.85, turnK),
      walk: !inBoat && walkK > 0 && stepK < 1 ? walkK * BS.strides[0] + stepK * BS.strides[1] : undefined,
      lean: inBoat ? 0 : 0.1 * Math.sin(Math.PI * stepK),
      // (sweep 8) her arms and her gaze ease over as she turns (they switched in one frame)
      arms: { hold: 0.5 * (1 - turnS), rest: 0.5 + 0.5 * turnS },
      // she watches her footing (the opening, then the boat's boards), then looks up at her friend
      look: W(new THREE.Vector3(0.5, floorY, lerp(0.4, 1.4, stepK))).lerp(friendHead, inBoat ? 1 : lookS),
      lookAmt: 0.5 + 0.2 * (inBoat ? 1 : lookS),
    });
    const waving = seg(tf, T.friend - 0.25, T.friend + 0.1);
    const passing = shot.id === 'pass';
    const friendPose = {
      ...uc,
      visible: shot.id === 'board' || shot.id === 'down' || passing,
      pos: passing ? PASS_HAND.at : { x: 1.65, y: 0, z: -0.45 },
      yaw: passing ? PASS_HAND.yaw : -0.35,
      arms: (waving > 0 ? { waveBig: waving, rest: 1 - waving } : 'rest') as 'rest' | { waveBig: number; rest: number },
      lean: shot.id === 'down' ? 0.12 : passing ? PASS_HAND.lean : 0,
      smile: tf > T.glee - 0.2 ? 0.9 : 0.6,
      look: W(new THREE.Vector3(0.4, boatY, DECK.boatOut)),
      lookAmt: 0.7,
    };
    if (passing) {
      // (mv7 w9) his left hand's index tip on the ticket's stub, sliding it outboard toward her (PASS_HAND)
      passRest.position.z = lerp(PASS_HAND.slide[0], PASS_HAND.slide[1], minJerk(seg(tf, T.pass + PASS_HAND.t[0], T.pass + PASS_HAND.t[1])));
      passRest.updateMatrixWorld(true);
      const tip = pass.group.localToWorld(new THREE.Vector3(PASS_HAND.stub, 0, 0.004));
      const fW = PASS_HAND.fing.clone().normalize();
      const pW = new THREE.Vector3(0, -1, 0);
      const ik = { L: pm.friend.wristFor('L', 'tip', tip, fW, pW), fingL: fW, palmL: pW, wL: 1, poleL: PASS_HAND.pole.clone().normalize() };
      pm.friend.update(t, { ...friendPose, ik, hands: { L: 'flat' } });
      // one correction: the solved index tip onto the stub (the IK's wrist error and the shape's own tip)
      ik.L = ik.L.add(tip.clone().sub(pm.friend.anchor('tipL')));
      pm.friend.update(t, { ...friendPose, ik, hands: { L: 'flat' } });
    } else pm.friend.update(t, friendPose);
    const crew = shot.id === 'lower' || shot.id === 'board' || shot.id === 'down';
    // the sailors pay out the falls' hauling parts hand over hand (undercranked jerks while the boat goes down)
    const paying = shot.id === 'lower' ? 1 : 0;
    [pm.sailorA, pm.sailorB].forEach((sailor, i) => {
      const sx = i === 0 ? -1 : 1;
      const step = Math.floor(tf * 6) % 2;
      const hy = 1.18 + paying * 0.05 * (step ? 1 : -1);
      const hi = deck.haulAt(i, hy + 0.22);
      const lo = deck.haulAt(i, hy);
      const along = deck.hauls[i].top.clone().sub(deck.hauls[i].cleat).normalize();
      const sp = new THREE.Vector3(sx * (DECK.davitX + 0.55), 0, -0.48);
      const face = deck.haulAt(i, 1.3).sub(sp).setY(0).normalize();
      sailor.update(t, {
        ...uc,
        visible: crew,
        pos: sp,
        yaw: Math.atan2(face.x, face.z),
        lean: 0.12 + paying * 0.04 * step,
        arms: 'hold',
        // each fist closes round the rope: the rope runs across the palm, the fingers wrap from the far side
        ik: (() => {
          const side = new THREE.Vector3().crossVectors(along, new THREE.Vector3(0, 1, 0)).normalize();
          const towards = face.clone().negate();
          return {
            L: sailor.wristFor('L', 'grip', W(hi.clone()), side.clone().negate(), towards),
            R: sailor.wristFor('R', 'grip', W(lo.clone()), side.clone(), towards),
            fingL: side.clone().negate(),
            palmL: towards,
            fingR: side.clone(),
            palmR: towards,
            wL: 1,
            wR: 1,
          };
        })(),
        hands: { L: 'grip', R: 'grip' },
        look: W(new THREE.Vector3(sx * DECK.davitX, boatY, DECK.boatOut)),
        lookAmt: 0.5,
      });
    });
    // the couple strolling the lighted deck (the split's left half)
    // (split-deck frame: x along the deck, +z outboard toward the matte line; they stroll arm in arm toward the lens)
    pm.loungeA.update(t, { ...uc, visible: shot.id === 'split', pos: { x: -5.6, y: 0, z: -3.0 }, yaw: -Math.PI / 2 + 0.35, arms: 'present', smile: 0.8 });
    pm.loungeB.update(t, { ...uc, visible: shot.id === 'split', pos: { x: -5.9, y: 0, z: -3.75 }, yaw: -Math.PI / 2 + 0.75, arms: 'heart', smile: 0.85 });
    // the dinghy: bobbing on "dinghy", rocking on "might float?"
    {
      const sd = Math.max(0, tf - T.dinghy);
      const sm = Math.max(0, tf - T.might);
      const bob = 0.05 * Math.sin(tf * 2.2) + (tf > T.dinghy ? 0.12 * Math.exp(-sd * 3) * Math.sin(sd * 9) : 0);
      const rock = 0.04 * Math.sin(tf * 1.7) + (tf > T.might ? 0.16 * Math.sin(sm * 7) * Math.exp(-sm * 1.6) : 0);
      const dp = P ? SPLIT_P.dinghy : SPLIT.dinghy;
      dinghy.position.set(dp.x, SPLIT_SEA.y + DINGHY_FLOAT + bob, dp.z);
      dinghy.rotation.set(0, SPLIT.dinghyYaw, 0);
      dinghy.rotateX(rock);
      dinghy.rotateZ(rock * 0.4);
      dinghy.updateMatrixWorld(true);
      // the lantern's glitter on the sea
      const lantern = dinghy.children[0].localToWorld(new THREE.Vector3(BOAT.lantern.x - 0.05, BOAT.lantern.y + 0.05, 0));
      splitSea.update(t, [{ pos: lantern, power: SPLIT_SEA.glitter }]);
    }
    pass.stamp(passStamp, tf >= T.tomorrow ? 1 : 0);

    // ---- the camera and the shot's print
    let tint: 'night' | 'none' | 'amber' = 'night';
    switch (shot.id) {
      case 'reel':
        reelCard.shoot(cin, { push: u });
        break;
      case 'safer':
        saferCard.shoot(cin, { push: u * 0.6 });
        break;
      case 'ship': {
        const k = move(t, shot.t0 + CAM_SPAN.ship[0], shot.t1 + CAM_SPAN.ship[1]);
        const C = AL_LAMPS ? SHIP_WIDE : SHIP_CAM;
        const at = P ? new THREE.Vector3().lerpVectors(C.fromP, C.toP, k) : new THREE.Vector3().lerpVectors(C.from, C.to, k);
        if (P && AL_LAMPS && AL_TITAN) at.y += TITAN_TALL.up;
        cin.shot(ship.group.localToWorld((P ? C.posP : C.pos).clone()), ship.group.localToWorld(at), { fov: P ? C.fovP : C.fov, focus: (AL_LAMPS ? (P ? C.posP : C.pos).distanceTo(at) : 400) * SHIP_SCALE, aperture: 0.08 });
        break;
      }
      case 'lower': {
        // a slow crane down at the rail, past the aft davit (foreground), following No. 6 down the black hull
        const k = move(t, shot.t0 + CAM_SPAN.lower[0], shot.t1 + CAM_SPAN.lower[1]);
        const cam = new THREE.Vector3().lerpVectors(LOWER_CAM.from, LOWER_CAM.to, k);
        const aimY = 2.85 - DECK.boatHang - LOWER_DROP * minJerk(seg(t, T.lowering - 0.05, T.why - 0.1));
        const at = new THREE.Vector3(0.2, aimY * LOWER_AIM + 0.6, 0.5);
        cin.shot(W(cam), W(at), { fov: P ? LOWER_CAM.fovP : LOWER_CAM.fov, focus: cam.distanceTo(at), aperture: 0.01 });
        break;
      }
      case 'split': {
        if (splitHalf !== 'both') {
          // 9:16: one half at a time
          const deckHalf = splitHalf === 'deck';
          tint = deckHalf ? 'amber' : 'night';
          const cam = deckHalf ? SPLIT_P.deckCam : SPLIT_P.dinghyCam;
          const at = deckHalf ? SPLIT_P.deckAt : SPLIT_P.dinghy.clone().add(new THREE.Vector3(0, SPLIT_SEA.y + 0.1, 0));
          cin.shot(splitStage.localToWorld(cam.clone()), splitStage.localToWorld(at.clone()), { fov: SPLIT_P.fov, focus: deckHalf ? 4.5 : 13, aperture: 0.004 });
          divider.visible = false;
          break;
        }
        divider.visible = true;
        tint = 'none';
        // a slow dolly along the lighted deck (the matte line travels with the lens)
        const sc = SPLIT.cam.clone().add(new THREE.Vector3(0, 0, -SPLIT.dolly * move(t, shot.t0 - 0.3, shot.t1 + 0.3)));
        cin.shot(splitStage.localToWorld(sc.clone()), splitStage.localToWorld(SPLIT.look.clone().add(sc).sub(SPLIT.cam)), { fov: SPLIT.fov, focus: 5, aperture: 0.006 });
        divider.position.copy(sc).add(new THREE.Vector3(0, 0, -0.32));
        (dye.material as THREE.ShaderMaterial).uniforms.uRes.value.set(cin.renderer.domElement.width, cin.renderer.domElement.height);
        break;
      }
      case 'rail': {
        const k = move(t, shot.t0 + CAM_SPAN.rail[0], shot.t1 + CAM_SPAN.rail[1]);
        const cam = new THREE.Vector3().lerpVectors(RAIL_CAM.from, RAIL_CAM.to, k);
        const rk = minJerk(seg(t, T.millionaire - 0.35, T.millionaire + 0.15));
        const focus = RAIL_CAM.rack[0] + (RAIL_CAM.rack[1] - RAIL_CAM.rack[0]) * rk;
        cin.shot(W(cam), W(RAIL_CAM.at.clone()), { fov: P ? RAIL_CAM.fovP : RAIL_CAM.fov, focus, aperture: 0.016 });
        break;
      }
      case 'board': {
        const k = move(t, shot.t0 - 0.2, shot.t1 + 0.3);
        const cam = new THREE.Vector3().lerpVectors(P ? BOARD_CAM.fromP : BOARD_CAM.from, P ? BOARD_CAM.toP : BOARD_CAM.to, k);
        const at = P ? BOARD_CAM.atP : BOARD_CAM.at;
        cin.shot(W(cam), W(at.clone()), { fov: P ? BOARD_CAM.fovP : BOARD_CAM.fov, focus: cam.distanceTo(at), aperture: 0.008 });
        break;
      }
      case 'pass': {
        // (mv7) over the pass on the rail, looking down and outboard at No. 8 below; held still while the stamp
        // comes down, then a gentle push
        const d = (P ? PASS_DIST.port : PASS_DIST.land) * (1 - PASS_PUSH.amount * minJerk(seg(t, T.tomorrow + PASS_PUSH.after, shot.t1)));
        const card = new THREE.Vector3(PASS_AT.x, PASS_AT.y, 0);
        const ce = Math.cos(PASS_AT.elev);
        const cam = card.clone().add(new THREE.Vector3(Math.sin(PASS_AT.az) * ce, Math.sin(PASS_AT.elev), -Math.cos(PASS_AT.az) * ce).multiplyScalar(d));
        // the ticket sits in the upper part of the frame, clear of the lyric slide: aim a little toward the lens's foot
        const v = card.clone().sub(cam).normalize();
        const up = new THREE.Vector3(0, 1, 0).addScaledVector(v, -v.y).normalize();
        const at = card.clone().addScaledVector(up, -d * PASS_AT.low);
        cin.shot(W(cam), W(at), { fov: 34, focus: d, aperture: PASS_AT.aperture });
        break;
      }
      case 'down': {
        // boat-relative: the camera descends with No. 8 (on the studio clock, smooth), the hull sliding up behind
        const bp = new THREE.Vector3(0, boatY, DECK.boatOut);
        cin.shot(W(bp.clone().add(DOWN_CAM.pos)), W(bp.clone().add(DOWN_CAM.at)), { fov: P ? DOWN_CAM.fovP : DOWN_CAM.fov, focus: DOWN_CAM.focus, aperture: 0.005 });
        break;
      }
      case 'sank': {
        // gauge-local: the camera square to its face, the fact card hung just under it
        const gH = gauge.size.h;
        const dist = (P ? SANK_CAM.distP : SANK_CAM.dist) * gH * (1 - 0.02 * u);
        const ph = P ? gH * 0.64 : gH * 0.48;
        // aim below the pair's centre so they sit in the upper part of the frame, clear of the lyric slide
        const cy = -gH * (P ? 0.72 : 0.53);
        const G = gauge.group;
        cin.shot(G.localToWorld(new THREE.Vector3(0, cy, gauge.size.d + dist)), G.localToWorld(new THREE.Vector3(0, cy, gauge.size.d)), { fov: 34, focus: dist, aperture: 0 });
        sankPanel.scale.set(sankAspect * ph, ph, 1);
        sankPanel.position.set(0, -gH * 0.5 - ph * 0.58, gauge.size.d + 0.004);
        break;
      }
    }
    if (lookQuartet) {
      shipStage.visible = splitStage.visible = false;
      reelCard.mesh.visible = saferCard.mesh.visible = sankPanel.visible = dye.visible = false;
      deckStage.visible = true;
      for (const p of Object.values(people)) p.group.visible = false;
      lookQuartet.update(t, { pos: { x: 0, y: 0, z: -2.2 }, spread: 0.5 });
      const view = Math.floor(sub.frameT * 2) % 2;
      if (view === 0) cin.shot(W(new THREE.Vector3(0.2, 1.62, -2.2 + 2.6)), W(new THREE.Vector3(0, 1.5, -2.2)), { fov: 34, focus: 2.6, aperture: 0 });
      else cin.shot(W(new THREE.Vector3(1.1, 1.65, -2.2 + 1.5)), W(new THREE.Vector3(0.4, 1.6, -2.2)), { fov: 30, focus: 1.6, aperture: 0 });
    }
    if (lookdev) {
      shipStage.visible = splitStage.visible = false;
      reelCard.mesh.visible = saferCard.mesh.visible = sankPanel.visible = dye.visible = false;
      deckStage.visible = true;
      for (const p of Object.values(people)) p.group.visible = false;
      const view = Math.floor(sub.frameT * 2) % 3;
      const larm = typeof location !== 'undefined' ? /[?&]alarms=([a-zA-Z]+)/.exec(location.search) : null;
      // ?almouth=A|E|O|F|closed forces a mouth (look-dev of the replacement mouths)
      const lmo = typeof location !== 'undefined' ? /[?&]almouth=([A-Za-z]+)/.exec(location.search) : null;
      lookdev.update(t, { pos: { x: 0, y: 0, z: -2 }, yaw: 0, arms: (larm ? larm[1] : view === 2 ? 'present' : 'rest') as 'rest', smile: 0.4, ...(lmo ? { mouth: lmo[1] as 'A' } : {}) });
      const h = lookdev.height;
      // chest-up mediums (three-quarter, then front): the closest framing the period look carries
      // ?alhead=<angle°>: a head close-up from that angle round the head (0 = the front, 90 = its left side)
      const hd = typeof location !== 'undefined' ? /[?&]alhead=(-?[0-9.]+)/.exec(location.search) : null;
      if (hd) {
        const a = (Number(hd[1]) * Math.PI) / 180;
        const c = lookdev.anchor('eyes');
        const aim = c.clone().add(new THREE.Vector3(0, -0.075, 0));
        cin.shot(aim.clone().add(new THREE.Vector3(Math.sin(a) * 0.95, 0.03, Math.cos(a) * 0.95)), aim, { fov: 30, focus: 0.95, aperture: 0 });
      } else if (view === 0) cin.shot(W(new THREE.Vector3(0.75, h * 0.9, -2 + 1.15)), W(new THREE.Vector3(0, h * 0.86, -2)), { fov: 30, focus: 1.37, aperture: 0.004 });
      else if (view === 1) cin.shot(W(new THREE.Vector3(0.1, h * 0.9, -2 + 1.35)), W(new THREE.Vector3(0, h * 0.86, -2)), { fov: 30, focus: 1.35, aperture: 0.004 });
      else cin.shot(W(new THREE.Vector3(0.6, h * 0.62, -2 + 3.2)), W(new THREE.Vector3(0, h * 0.52, -2)), { fov: 36, focus: 3.2, aperture: 0 });
    }
    if (inset) inset.update(cin, sub, { open: seg(t, 72.0, 72.6) - seg(t, 85.5, 86.2), look: 'front' });
    // the nitrate night: a deep night-blue dye, the ship's lights blooming in the halation
    stock.look(cin, sub, { tint, cut: shot.t0, hotspot: shot.id === 'ship' && P && AL_LAMPS ? SHIP_WIDE.hotspotP : 1, exposure: shot.id === 'ship' ? 1.1 : 1, halation: shot.id === 'ship' ? 1.4 : shot.id === 'lower' || shot.id === 'down' ? 1.0 : shot.id === 'pass' ? PASS_KEY.halation : 0.7, contrast: tint === 'night' ? 1.3 : undefined });
  },

  lyrics: () => ({ ...REEL, place: 'low' }),
};
export default section;
