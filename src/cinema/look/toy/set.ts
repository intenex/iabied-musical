import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import type { Cinema, SubFrame, Grade } from '../../cinema.ts';
import type { CamPose } from '../../../show/stage/camera.ts';
import type { SceneInfo } from '../../../show/stage/look.ts';
import { Blocking, type PropState, type StageState } from '../../../show/stage/blocking.ts';
import * as L from './set-layout.ts';
import { CAMERAS, DOOR, KITCHEN, PENDANT, PROP_REST, ROOM, SEATS, TABLE, WINDOW, dropSpot } from './set-layout.ts';
import { SetKit, setGlow, clamp01, smooth, noise1 } from './set-kit.ts';
import { buildRoom, ENTRY_LIGHT, type RoomParts } from './set-room.ts';
import { buildKitchen, type KitchenParts } from './set-kitchen.ts';
import { buildFurniture, type FurnitureParts } from './set-furniture.ts';
import { buildProps, restMatrix, LID_OPEN, GLASS, type PropParts, type PropRig } from './set-props.ts';
import { buildCity, type City } from './set-city.ts';
import { night, skyDir } from './set-night.ts';
import { openness, leafAngle, closerArm } from './set-openings.ts';
import { buildMoonbeam, type Moonbeam } from './set-moonbeam.ts';
import { drawPhone } from './set-tex.ts';

/**
 * DESIGNER TOY · THE KITCHEN SET: the production set every toy book scene
 * plays in (one city kitchen, one night, 11:49 p.m. to dawn), in the look-dev's
 * soft-matte-vinyl language. The layout (marks, seats, openings, cameras) is
 * pure data in set-layout.ts, shared with the characters and with Lumen.
 *
 *   const set = await KitchenSet.create(cin)        // builds everything once (also turns on VSM shadows)
 *   group.add(set.root)
 *   per sub-frame, AFTER cin.shot(...) and in this order:
 *     set.hold(name, gripWorld | null)               // each held prop: its grip frame goes to the hand's grip (world)
 *     set.chairSlide('chair-june', metres)           // 0 tucked in, + slid back along the chair's facing
 *     set.update(f: StageFrame, sub)                 // lamp, window, door, freezer, kettle, ice, phone, laptop,
 *                                                    // letter, the clock's light and city, continuity, chairs
 *   set.grade(cin.grade, f)                          // after your own grade: the blackout fade
 *
 *   set.prop(name) → { obj, grip, grip2? }           // see set-props.ts (grips are live matrices you may tune)
 *   set.propMesh(name)                               // = prop(name).obj
 *   set.targetWorld(name) → Vector3                  // a prop's live centre (or a mark's eye target), for eye-lines
 *   set.cameras(portrait) → { wide, window, kitchen, door, hall, reverse } as camera.ts CamPose
 *   set.screenGlow() → { laptop, phone, laptopPos, phonePos }   // the screens' levels (0..1) and positions
 *   set.darkLights() → { dark, moonDir, moonCol, cityPos, cityCol }   // the dark kitchen's lights (DARK, lamp off)
 *   set.env, set.envLevel                            // the kitchen's reflections, and their level tonight
 *   set.bulb                                         // the pendant bulb (eye catchlights)
 *   set.lights                                       // every light, by name
 *
 * Prop states (blocking.ts header): lamp on|off (out over 0.8 s, up over 0.5 s from the @set),
 * window/door/freezer open|closed, phone up|down, laptop on|dim|closed, icecube 0..1 (the cube
 * shrinks as it floats; the water stays two-thirds up), kettle on|hiss|shriek|off (the flame; steam on hiss/shriek), letter
 * facedown, blackout 0|1 (to black over 0.6 s). The window is the clock (StageFrame.clock; the
 * night's colours, moon, sun and city lights are in set-night.ts).
 *
 * Continuity through the night (from the scene's clock): June's mug, coat and laptop arrive with
 * her (after scene 01; her laptop rides in the box during 01); the carton and spoon appear at 12:58
 * (05) and stay; the sandwich plate from 12:37 (04); the kettle moves to a trivet on the table at
 * 5:33 (16); Felix's coffee becomes tea at 5:33; Ada's backpack leaves its hook at dawn (19).
 * Rules of the house: pure functions of time; light switches keyed so cut frames never mix.
 */

// ------------------------------------------------------------------ tunables
/** lamp: lights-out and lights-up times (s); scene-section's TOY_LIGHTS_OUT is 0.8 */
export const LAMP_OUT = 0.8;
export const LAMP_UP = 0.5;
/** blackout fade (s) */
export const BLACKOUT = 0.6;
/**
 * the lamp is switched at the wall beside the hall doorway (`@do NAME switch lamp`, the Blocking's `by`, from the
 * `lamp-switch` mark): the rocker clicks and the light changes `click` s after the hand is on the switch (`since`). A
 * bare `@set lamp` has no hand: the light changes at `since`. (The pull cord on the shade is decoration; `depth`,
 * `down` and `back` are kept for anyone who animates it again.)
 */
export const CORD = { depth: 0.04, down: 0.15, back: 0.25, click: 0.1 };
/** the wall switch's rocker tips this far either way (rad): top in for on, bottom in for off */
const LAMP_ROCKER = 0.14;
/**
 * a look that wraps the kitchen and flies its own camera (the exterior: the overture) hands the kitchen the frame it
 * lands on, and `cameras()` serves it as the master. The toy look's lens-relative choices (the eye-line cheat toward
 * the lens, the cast's camera-space face light, the skin key from the camera side) are then made for the lens the
 * cut lands on (the prologue's first frame), not for a kitchen master the picture never shows. Null for the scenes.
 */
export const WRAPPED_MASTER: { cam: ((portrait: boolean) => CamPose) | null } = { cam: null };
const LIGHT_AB: [string, number][] = typeof location === 'undefined' ? [] : (new URLSearchParams(location.search).get('toylight') ?? '').split(',').filter((kv) => kv.includes(':')).map((kv) => [kv.split(':')[0], Number(kv.split(':')[1])]);
/** laptop lid / ice transitions (s); the door, casement and freezer swing in set-openings.ts */
const LID_T = 0.8;
const ICE_T = 1.5;
/** `kettle off` by someone walking to the stove lands this far (0..1) into their walk: the last step, the arm out */
const KETTLE_GRAB = 0.85;
/**
 * the pendant's shadow blur (VSM radius, in shadow-map texels: about 1.3 mm each at a face under the lamp): `close` in the
 * shots on a face (close, single, OTS), where at `base` the hair's shadow cut a hard line down Felix's face (01's portrait
 * single at 92.2 s; critic r6). 20 -> 45 (2026-10-18): at 20 the hair's shadow still split Felix's bowed face from the
 * hairline to the chin as he looks into the glass (01's portrait single at 93.3; critic r8's "two-tone, like a mask"): the
 * VSM's light-bleeding cut keeps an edge hard until the blur is wide. `&toypendsoft=r` overrides `close` (look-dev)
 */
const PENDANT_SOFT_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toypendsoft') : null;
const PENDANT_SHADOW = { base: 6, close: PENDANT_SOFT_Q !== null ? Number(PENDANT_SOFT_Q) : 45 };
/**
 * the lamp's caustic beside Felix's glass (glassLight) stays on the flat of the tabletop: its far end at least `edge` (m)
 * in from the top's edge (the bevel is 9 mm), its near end `gap` past the glass's foot; where the room is short it is
 * squeezed shorter and fainter, and under `min` it is gone (the light falls past the edge). At the glass's rest spot by
 * the front edge the spot hung in the air past the edge as a white smear (critic r9: 01 56.9 and 89.3, 16 22.5 wides).
 * `len` is its natural half-length along the throw (its 3 cm radius × the 1.25 stretch)
 */
const CAUSTIC = { edge: 0.014, gap: 0.004, min: 0.02, len: 0.0375 };
/** light levels at full (lamp on): tune the look of the room here */
export const LIGHT = {
  pendant: 13,
  fill: 4.5,
  work: 2.2,
  /** the entry's ceiling light (set-room ENTRY_LIGHT) */
  entry: 3.2,
  laptop: 26,
  phone: 9,
  freezer: 2.6,
  landing: 14,
  flame: 0.35,
  window: 1.0,
};
/**
 * THE DARK KITCHEN (Act II: the lamp off in 10, 11, 12 and 13 until it comes back on). Moonlight is the key: the
 * moon climbs (a stylised cheat) so the window's panes fall across the table and the floor in silver-blue; the
 * window rims whoever sits with their back to it; the street's sodium glow warms the ceiling by the window; a cool
 * fill from the camera side keeps faces legible; the laptop's and the phone's screens light the faces near them.
 * The grade goes cool and deep. The switch-off reads as an event (the eyes adjusting: the room emerges from near
 * black over ADAPT s), the switch-on as a dazzle (the exposure flares and settles over FLARE s).
 */
export const DARK = {
  /** the moon's height for the room light while the lamp is off (deg) */
  moonEl: 27,
  /** moonlight: strength (× the night's key) and colour */
  moon: 3.9,
  /** silver, not saturated blue: skin under it keeps its own hue, cooled */
  moonCol: 0xc9d3ea,
  /** the moonbeam's haze (set-moonbeam.ts) */
  beam: 0.085,
  /** the window's area light, × in the dark */
  window: 1.6,
  /** the window's light, desaturated toward silver-blue in the dark */
  windowCol: 0x8a97bc,
  /** the cool fill from the camera side (the moon's bounce off the room) */
  fill: 0.42,
  fillCol: 0xa9afc0,
  /** the moon's rim on hair and shoulders, from high in the window (a spot, no shadows) */
  rim: 7,
  rimCol: 0xd6defa,
  /** Ada's nightlight spilling through the hall doorway (a warm point light in the hall) */
  hall: 1.15,
  hallCol: 0xffa65c,
  /** the street's sodium glow up onto the ceiling by the window */
  city: 2.4,
  cityCol: 0xff9a4a,
  /** the ambient sky light, × in the dark (deeper shadows), and its colour (less blue than the sky: the room's own dark) */
  amb: 0.45,
  ambCol: 0x262c38,
  /** the phone's screen light, × in the dark (it lights the face reading it) */
  phone: 2.2,
  /** the glow round the phone's screen (its billboard's opacity, × this in the dark), so a screen seen nearly edge-on
   *  still reads as lit (11's ending close) */
  phoneGlow: 1.6,
  /** the laptop's screen light, × in the dark */
  laptop: 0.7,
  /** the grade in the dark */
  exposure: 1.32,
  contrast: 1.09,
  saturation: 0.96,
  /** the blue lives in the shadows (lift), deep navy rather than purple */
  lift: [0.0012, 0.0045, 0.0095] as [number, number, number],
  vignette: 0.42,
  bloom: 0.15,
  /** the eyes adjusting after the switch-off (s), and the exposure they start from */
  adapt: 2.4,
  adaptFrom: 0.42,
  /** the switch-on dazzle: extra exposure and bloom, decaying over FLARE s */
  flare: 0.5,
  flareBloom: 0.35,
  flareT: 0.45,
};
/** the phone's screen when up: its brightness (HDR; it was 1.3) and its glow's opacity (the billboard round it; DARK.phoneGlow
 *  in the dark) */
const PHONE_SCREEN = 1.6;
const PHONE_GLOW = 0.55;

/** the transmission buffer behind the glass of water, as a share of the frame (cost: 1 = +20% a frame in view) */
export const TRANSMISSION_SCALE = 0.5;
/** render the shadow maps once per output frame instead of every sub-frame (cost) */
export const SHADOWS_ONCE = true;
/** the kitchen clock at which continuity changes happen (hours after midnight) */
/** June walks in at 11:52 p.m. (the prologue): before that (the overture) nothing of hers is in the kitchen */
const JUNE_ARRIVES = -0.14;
const AFTER_ARRIVAL = 0.0;
const ICE_CREAM = 0.9;
/** the sandwich is being made at 12:19 (03): on the board from 12:15, its plate on the table from 12:33 (04 sits down with it) */
const SANDWICH = 0.25;
const PLATE = 0.55;
const TEA = 5.5;
/**
 * the kettle is back on the hob from 17 on (5:51 a.m.: June took it back after pouring in 16, between the scenes). On the
 * table's trivet it sat between the lens and June in her portrait closes (18 and 18~enforce: its handle's arch across
 * the bottom of the frame, 8-14%), and no clear spot on the table keeps it out of both closes (her close sees its left
 * and back, Felix's its right and front; the back right is the plate's and the phone's). `&toykettle=table` keeps it on
 * the trivet through 18 (the before, for an A/B)
 */
const KETTLE_HOB_FROM = typeof location !== 'undefined' && new URLSearchParams(location.search).get('toykettle') === 'table' ? Infinity : 5.8;
/** the ice cube is gone from 4:31 (13: "The ice cube is gone. Just water."): a scene after it with no `@set icecube` has none */
const ICE_GONE = 4.5;
/** Ada's backpack hangs by the front door until she leaves by it in the curtain call (7:02); she stands in the hall doorway at 6:39 (19) */
const BACKPACK_GONE = 6.95;

/** the interaction QA (render/toy-qa.ts) is on with ?toyqa=1 */
const QA_ON = typeof location !== 'undefined' && new URLSearchParams(location.search).has('toyqa');

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** the lamp's warm bounce (the hemisphere's ground colour while the lamp is on) */
const BOUNCE = new THREE.Color(0xc07a48);

/** what update needs (a StageFrame has all of it) */
export interface ToyStageFrame {
  t: number;
  frameT: number;
  state: StageState;
  clock: number;
  scene?: SceneInfo;
}

export class KitchenSet {
  readonly root = new THREE.Group();
  readonly layout = L;
  env!: THREE.Texture;
  envLevel = 1;
  bulb = V();
  kit!: SetKit;
  room!: RoomParts;
  kitchen!: KitchenParts;
  furniture!: FurnitureParts;
  pr!: PropParts;
  city!: City;
  beam!: Moonbeam;
  lights!: {
    pendant: THREE.SpotLight;
    fill: THREE.SpotLight;
    work: THREE.SpotLight;
    window: THREE.RectAreaLight;
    key: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
    laptop: THREE.RectAreaLight;
    phone: THREE.RectAreaLight;
    freezer: THREE.RectAreaLight;
    landing: THREE.SpotLight;
    flame: THREE.PointLight;
    city: THREE.RectAreaLight;
    rim: THREE.SpotLight;
    hall: THREE.PointLight;
    entry: THREE.SpotLight;
  };
  private cam: THREE.Camera | null = null;
  private cin: Cinema | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private held = new Map<string, THREE.Matrix4 | null>();
  private slide: Record<string, number> = { 'chair-june': 0, 'chair-felix': 0 };
  private glow = { laptop: 0, phone: 0, laptopPos: V(), phonePos: V() };
  private configured = '';
  private dropCache = new Map<string, string>();
  /** how dark the kitchen is this sub-frame (0 lamp lit … 1 off): darkLights() */
  private dark = 0;
  /** the lamp's level this sub-frame (0 off … 1 on, eased through a switch: lampLevel): the cast's close-up light follows it */
  lampNow = 1;
  /** the interaction QA (qa.ts) reads the last frame and the grips the cast handed over */
  qa = false;
  qaFrame?: ToyStageFrame & { state: StageState };
  qaHeld = new Map<string, THREE.Matrix4 | null>();

  static async create(cin: Cinema | { renderer: THREE.WebGLRenderer; camera?: THREE.Camera }): Promise<KitchenSet> {
    const s = new KitchenSet();
    s.cam = (cin as { camera?: THREE.Camera }).camera ?? null;
    s.renderer = cin.renderer;
    s.cin = 'frame' in cin ? (cin as Cinema) : null;
    s.build(cin.renderer);
    // the interaction QA (render/toy-qa.ts): ?toyqa=1 attaches it (qa.ts), and it reads the set from here on
    if (QA_ON && 'frame' in cin) {
      const { attachQA } = await import('./qa.ts');
      attachQA(s, cin as Cinema);
      s.qa = true;
    }
    return s;
  }

  private build(renderer: THREE.WebGLRenderer) {
    RectAreaLightUniformsLib.init();
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;
    // the glass of water is the set's one transmissive thing (set-props.ts): what it refracts renders at half size
    renderer.transmissionResolutionScale = TRANSMISSION_SCALE;
    this.root.name = 'toy-kitchen';
    this.env = makeEnv(renderer);
    this.kit = new SetKit(this.env);
    this.room = buildRoom(this.kit);
    this.kitchen = buildKitchen(this.kit);
    this.furniture = buildFurniture(this.kit);
    this.pr = buildProps(this.kit);
    this.city = buildCity();
    // draw the static set in a few dozen calls: merge everything that never moves, per material
    const R0 = this.room;
    this.kit.mergeStatic(R0.root, new Set([R0.frontWall, R0.doorPivot, R0.sashPivot, R0.closerArm.l1, R0.closerArm.l2, R0.clock.hour, R0.clock.minute, R0.juneCoat, R0.backpack, R0.pull, R0.lampRocker]));
    for (const g of [R0.frontWall, R0.doorPivot, R0.sashPivot, R0.juneCoat, R0.backpack]) this.kit.mergeStatic(g);
    this.kit.mergeStatic(this.kitchen.root, new Set([this.kitchen.freezerPivot, this.kitchen.flames]));
    this.kit.mergeStatic(this.kitchen.freezerPivot);
    this.kit.mergeStatic(this.furniture.root, new Set(Object.values(this.furniture.chairs)));
    for (const c of Object.values(this.furniture.chairs)) this.kit.mergeStatic(c);
    this.kit.mergeStatic(this.pr.props.box.obj);
    this.kit.mergeStatic(this.pr.props.kettle.obj);
    this.root.add(this.room.root, this.kitchen.root, this.furniture.root, this.city.root);
    for (const p of Object.values(this.pr.props)) this.root.add(p.obj);
    this.root.add(this.pr.trivet, this.pr.plate, this.pr.caustic);
    this.beam = buildMoonbeam();
    this.root.add(this.beam.mesh);
    this.bulb.copy(this.room.bulbPos);
    this.buildLights();
  }

  private buildLights() {
    const R = this.root;
    const pendant = new THREE.SpotLight(0xffc78f, LIGHT.pendant, 0, 1.02, 0.78, 2);
    pendant.position.copy(this.bulb);
    pendant.target.position.set(0.08, TABLE.top, 0.02);
    pendant.castShadow = true;
    pendant.shadow.mapSize.set(2048, 2048);
    pendant.shadow.camera.near = 0.08;
    pendant.shadow.camera.far = 4;
    pendant.shadow.bias = -0.0003;
    pendant.shadow.normalBias = 0.02;
    pendant.shadow.radius = PENDANT_SHADOW.base;
    pendant.shadow.blurSamples = 12;
    R.add(pendant, pendant.target);
    // the room's soft fill from the camera side (the lamp's light off the walls and ceiling)
    const fill = new THREE.SpotLight(0xf0e2d0, LIGHT.fill, 0, 1.15, 1.0, 2);
    fill.position.set(0, 1.9, 2.5);
    fill.target.position.set(0, 0.9, -0.6);
    R.add(fill, fill.target);
    // the kitchen's work light: under the shelf and the hood, down onto the counter and the stove
    const work = new THREE.SpotLight(0xffc88a, LIGHT.work, 0, 1.2, 1.0, 2);
    work.position.set((KITCHEN.x0 + KITCHEN.stove.x1) / 2 + 0.03, KITCHEN.shelfY - 0.03, ROOM.back + 0.22);
    work.target.position.set(work.position.x, KITCHEN.counterTop, ROOM.back + 0.4);
    R.add(work, work.target);
    // the sideboard lamp (warms the camera-side wall for reverse shots)
    // the window: the sky's light coming in (an area light in the glass, facing the room)
    const window = new THREE.RectAreaLight(0x5068b4, 1, WINDOW.x1 - WINDOW.x0, WINDOW.y1 - WINDOW.y0);
    window.position.set(WINDOW.cx, (WINDOW.y0 + WINDOW.y1) / 2, ROOM.back - 0.05);
    window.lookAt(WINDOW.cx, (WINDOW.y0 + WINDOW.y1) / 2 - 0.3, 2);
    R.add(window);
    // the moon (night) / the sun (dawn) through the window: the frame's shadow on the floor and table
    const key = new THREE.DirectionalLight(0x8fa9ff, 0.8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera;
    sc.left = -3.4;
    sc.right = 3.4;
    sc.top = 2.6;
    sc.bottom = -2.6;
    sc.near = 0.5;
    sc.far = 14;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 4;
    key.shadow.blurSamples = 10;
    sc.updateProjectionMatrix();
    R.add(key, key.target);
    const hemi = new THREE.HemisphereLight(0x33447a, 0x3a2a1e, 0.16);
    R.add(hemi);
    // the laptop screen's light on June (#3D7BFF, nudged toward cyan so it reads as screen-blue on skin)
    const laptop = new THREE.RectAreaLight(0x2f8cff, LIGHT.laptop, 0.296, 0.19);
    laptop.position.set(0, -0.004, 0.22 / 2);
    laptop.rotation.set(Math.PI / 2, 0, 0);
    this.pr.lid.add(laptop);
    // the phone's screen light (on Felix's face when he turns it over)
    const phone = new THREE.RectAreaLight(0x9fc0ff, LIGHT.phone, 0.07, 0.15);
    phone.position.set(0, 0.012, 0);
    phone.rotation.set(-Math.PI / 2, 0, 0);
    this.pr.props.phone.obj.add(phone);
    // the freezer's cold light, spilling out of the opening
    const freezer = new THREE.RectAreaLight(0xdff2ff, LIGHT.freezer, KITCHEN.fridge.x1 - KITCHEN.fridge.x0 - 0.1, KITCHEN.fridge.h - KITCHEN.fridge.freezerY - 0.1);
    freezer.position.copy(this.kitchen.freezerOpening);
    freezer.lookAt(freezer.position.x, freezer.position.y - 0.2, 2);
    R.add(freezer);
    // the landing's light through the open front door
    const landing = new THREE.SpotLight(0xe4ecff, LIGHT.landing, 0, 1.25, 1.0, 2);
    landing.position.set(2.95, L.PORCH.ceiling - 0.06, -0.7);
    landing.target.position.set(1.9, 0, -0.7);
    R.add(landing, landing.target);
    // the gas flame's blue flicker under the kettle
    const flame = new THREE.PointLight(0x4a86ff, 0, 0.9, 2);
    flame.position.set(KITCHEN.stove.burner[0], KITCHEN.counterTop + 0.05, KITCHEN.stove.burner[2] + 0.05);
    R.add(flame);
    // the moon's rim: from high in the window down across the table, silvering hair and shoulders turned from the
    // window (June in her singles) so heads part from the dark wall behind them (the dark kitchen)
    const rim = new THREE.SpotLight(DARK.rimCol, 0, 0, 0.62, 0.9, 2);
    rim.position.set(WINDOW.cx + 0.1, WINDOW.y1 - 0.08, ROOM.back - 0.05);
    rim.target.position.set(-0.25, 1.05, 0.15);
    R.add(rim, rim.target);
    // the entry light just inside the front door: a soft warm spot down onto the entry floor and walls (with the lamp)
    const entry = new THREE.SpotLight(0xffc890, 0, 0, 1.15, 0.95, 2);
    entry.position.set(...ENTRY_LIGHT);
    entry.target.position.set(ENTRY_LIGHT[0] + 0.2, 0, ENTRY_LIGHT[2] - 0.05);
    R.add(entry, entry.target);
    // Ada's nightlight down the hall, spilling warm through the doorway onto its jambs and the wall behind June:
    // in the dark it parts her hair from the wall in her singles
    const hall = new THREE.PointLight(DARK.hallCol, 0, 3.2, 2);
    hall.position.set(L.DOORWAY.wallX - 0.45, 1.05, (L.DOORWAY.z0 + L.DOORWAY.z1) / 2);
    R.add(hall);
    // the street's sodium glow, up through the window onto the ceiling and the upper walls (the dark kitchen)
    // (low in the window, tipped up into the room: a warm kick on hair, cheeks and the ceiling against the cool moon)
    const city = new THREE.RectAreaLight(DARK.cityCol, 0, WINDOW.x1 - WINDOW.x0, 0.6);
    city.position.set(WINDOW.cx, WINDOW.y0 + 0.15, ROOM.back - 0.08);
    city.lookAt(WINDOW.cx + 0.4, 1.9, 0.6);
    R.add(city);
    this.lights = { pendant, fill, work, window, key, hemi, laptop, phone, freezer, landing, flame, city, rim, hall, entry };
  }

  /** enable the lights a scene needs (once per scene, so light counts stay fixed while it renders) */
  private configure(scene?: SceneInfo) {
    const id = scene?.id ?? 'lab';
    if (this.configured === id) return;
    this.configured = id;
    const used = (word: RegExp) => !scene || scene.timing.events.some((e) => (e.kind === 'set' || e.kind === 'do') && word.test(e.text));
    this.lights.phone.visible = used(/\bphone\b/);
    this.lights.freezer.visible = used(/\bfreezer\b/);
    this.lights.landing.visible = used(/\bdoor\b|\bporch\b/);
    this.lights.flame.visible = used(/\bkettle\b/);
    this.dropCache.clear();
    // the phone's screen shows this scene's time (and Galvanic's notification from 3:38 a.m.)
    const pt = this.pr.phoneScreenMat.map as THREE.CanvasTexture | null;
    if (pt) {
      drawPhone(pt.image as HTMLCanvasElement, scene ? scene.clock0 + 0.03 : 3.7);
      pt.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------------ the API
  hold(name: string, gripWorld: THREE.Matrix4 | null) {
    this.held.set(name, gripWorld ? gripWorld.clone() : null);
  }

  chairSlide(seat: string, metres: number) {
    this.slide[seat] = metres;
  }

  /** the pendant's shadow blur for the shot on screen: softer on a face (PENDANT_SHADOW) */
  faceShot(on: boolean) {
    this.lights.pendant.shadow.radius = on ? PENDANT_SHADOW.close : PENDANT_SHADOW.base;
  }

  prop(name: string): PropRig | null {
    return this.pr.props[name] ?? null;
  }
  /**
   * is prop `name` on set in frame f: placeProps' own rules, from the frame alone (the scene's story clock, the props'
   * states, who holds what), so the cast can read it before the set is placed for that frame (a prop's `visible` is
   * the last frame's: one call late at a scene change). A held prop is present; the box before June arrives exists only
   * in her hands.
   */
  presentAt(name: string, f: ToyStageFrame): boolean {
    const clock0 = f.scene?.clock0 ?? f.clock;
    const st = f.state;
    switch (name) {
      case 'box':
        return !!this.holder(st, 'box') || clock0 >= JUNE_ARRIVES;
      case 'mug2':
        return clock0 >= AFTER_ARRIVAL;
      case 'laptop':
        return clock0 >= AFTER_ARRIVAL || st.props.laptop?.value !== 'closed';
      case 'sandwich':
        return clock0 >= SANDWICH;
      case 'carton':
      case 'spoon':
        return clock0 >= ICE_CREAM;
      default:
        return name in this.pr.props;
    }
  }
  propMesh(name: string) {
    return this.pr.props[name]?.obj ?? null;
  }

  /** a prop's live world centre (or a mark's eye target) */
  targetWorld(name: string): THREE.Vector3 {
    const p = this.pr.props[name];
    if (p && p.obj.visible) {
      p.obj.updateWorldMatrix(true, true);
      return new THREE.Box3().setFromObject(p.obj).getCenter(V());
    }
    const t = L.LOOK_AT[name];
    if (t) return V(...t);
    const m = L.MARK_POS[name];
    if (m) return V(m.x, 1.3, m.z);
    return V(0, TABLE.top, 0);
  }

  cameras(portrait: boolean): Record<string, CamPose> {
    const out: Record<string, CamPose> = {};
    for (const [k, c] of Object.entries(CAMERAS)) {
      const s = portrait ? c.port : c.land;
      out[k] = { pos: V(...s.pos), target: V(...s.target), fov: s.fov, focus: s.focus };
    }
    const w = WRAPPED_MASTER.cam?.(portrait);
    if (w) out.wide = { pos: w.pos.clone(), target: w.target.clone(), fov: w.fov, focus: w.focus ?? w.pos.distanceTo(w.target) };
    return out;
  }

  /**
   * the dark kitchen's lights for the cast's stylised face lighting (eye lights, skin glow, fills): how dark it is
   * (0 lamp lit … 1 off), the moonlight (the direction TOWARD the moon through the window, and its colour) and the
   * street's warm glow (its position low in the window, and its colour). Read after update().
   */
  darkLights() {
    const k = this.lights.key;
    return {
      dark: this.dark,
      moonDir: k.position.clone().sub(k.target.position).normalize(),
      moonCol: k.color.clone().multiplyScalar(this.dark),
      cityPos: this.lights.city.position.clone(),
      cityCol: new THREE.Color(DARK.cityCol).multiplyScalar(this.lights.city.intensity / Math.max(1e-6, DARK.city)),
    };
  }

  screenGlow() {
    return { laptop: this.glow.laptop, phone: this.glow.phone, laptopPos: this.glow.laptopPos.clone(), phonePos: this.glow.phonePos.clone() };
  }

  /** the blackout: call after setting your own grade */
  grade(G: Grade, f: ToyStageFrame) {
    // the dark kitchen's grade, the eyes adjusting after the switch-off, the dazzle at the switch-on
    const st = f.state;
    const n = night(f.clock);
    const L0 = this.lampLevel(st, f.t);
    const D = (1 - L0) * (1 - n.day);
    if (D > 0) {
      const mix = (a: number, b: number) => a + (b - a) * D;
      G.exposure *= mix(1, DARK.exposure);
      G.contrast = mix(G.contrast, DARK.contrast);
      G.saturation = mix(G.saturation, DARK.saturation);
      G.lift = [mix(G.lift[0], DARK.lift[0]), mix(G.lift[1], DARK.lift[1]), mix(G.lift[2], DARK.lift[2])];
      G.vignette = mix(G.vignette, DARK.vignette);
      G.bloom = mix(G.bloom, DARK.bloom);
    }
    const p = st.props.lamp;
    if (p && p.since > -1e8) {
      const dt = f.t - this.lampClick(p);
      if (p.value === 'off' && dt >= 0 && dt < DARK.adapt + 0.3) {
        // the click: near black, then the moonlit room comes up as the eyes adjust
        const u = smooth(clamp01((dt - 0.25) / DARK.adapt));
        G.exposure *= DARK.adaptFrom + (1 - DARK.adaptFrom) * u;
      }
      if (p.value !== 'off' && dt >= 0 && dt < DARK.flareT * 4) {
        const k = Math.exp(-dt / DARK.flareT) * smooth(clamp01(dt / 0.08));
        G.exposure *= 1 + DARK.flare * k;
        G.bloom += DARK.flareBloom * k;
        G.halation += 0.2 * k;
      }
    }
    G.fade = Math.max(G.fade, this.blackout(f.state, f.frameT));
  }

  // ------------------------------------------------------------------ per sub-frame
  update(f: ToyStageFrame, sub?: SubFrame) {
    this.configure(f.scene);
    if (this.qa) {
      // a QA close-up's debug camera replaces the shot (before the camera-side wall reads it)
      if (this.cin) window.__toyQA?.shot(this.cin);
      this.qaFrame = f;
      this.qaHeld = new Map(this.held);
    }
    // shadows render once per output frame (on its first sub-frame): a frame's sub-frames are 1/50 s
    // apart, too close for a shadow to move, and it saves three shadow passes in four
    if (sub && this.renderer && SHADOWS_ONCE) {
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = sub.k === 0;
    }
    const st = f.state;
    const t = f.t;
    const clock = f.clock;
    const clock0 = f.scene?.clock0 ?? clock;
    const n = night(clock);

    // ---- the camera-side wall hides when the camera stands behind it (it never blocks a shot)
    const cz = this.cam ? this.cam.position.z : 0;
    this.room.frontWall.visible = cz < ROOM.front - 0.08;

    // ---- the lamp
    const L0 = this.lampLevel(st, t);
    this.lampNow = L0;
    // at dawn the sun takes over: the lamp reads weaker against the daylight (it's still on)
    this.lights.pendant.intensity = LIGHT.pendant * L0 * (1 - 0.4 * n.dawn);
    this.lights.fill.intensity = LIGHT.fill * L0 + 0.6 * n.grey * (1 - n.dawn) + 0.25 * n.dawn;
    this.lights.work.intensity = LIGHT.work * L0;
    this.lights.entry.intensity = LIGHT.entry * L0 * (1 - 0.5 * n.dawn);
    // an incandescent fade: the filament reddens as it dims
    const warm = new THREE.Color(1, 0.55 + 0.45 * L0, 0.25 + 0.75 * L0);
    setGlow(this.room.bulb, 9 * Math.pow(L0, 1.4), warm);
    setGlow(this.room.shadeIn, 1.05 * L0, warm);
    setGlow(this.room.sideLamp, 2.2 * L0, warm);
    setGlow(this.room.sconce, 2.4 * L0, warm);
    setGlow(this.room.entryGlow, 1.6 * L0, warm);
    for (const p of this.room.pools) setGlow(p, 0.32 * L0, warm);
    // Ada's nightlight and door glow: on through the night, fading out with the dawn
    const nightK = 1 - n.dawn * 0.85;
    this.room.hallPools.forEach((p, i) => setGlow(p, (i === 0 ? 2.2 : 0.22) * nightK));
    setGlow(this.room.nightGlow, 1.4 * nightK);
    setGlow(this.kitchen.led, 3.2 * L0);
    setGlow(this.kitchen.hoodLed, 2.6 * L0);
    // the wall switch's rocker by the hall doorway: its top pressed in for on, its bottom for off; it flips at the click
    // (the pull cord hangs still: it's decoration, the lamp is switched at the wall)
    const lp = st.props.lamp;
    const shown = lp && lp.since > -1e8 && t < this.lampClick(lp) ? (lp.prev ?? 'on') : (lp?.value ?? 'on');
    this.room.lampRocker.rotation.z = (shown !== 'off' ? 1 : -1) * LAMP_ROCKER;

    // ---- the night: sky, city, window light, moon/sun key, ambient
    this.city.update(n, t);
    // the dark: how far the lamp is out (0 lit … 1 off), and how much of the night is still night (the dawn ends it)
    const D = (1 - L0) * (1 - n.day);
    this.dark = D;
    this.lights.window.color.copy(n.windowCol).lerp(new THREE.Color(DARK.windowCol), D);
    this.lights.window.intensity = n.windowI * LIGHT.window * (1 + (DARK.window - 1) * D);
    const keyTarget = V(-0.2, 0.6, 0.2);
    // in the dark the moon climbs for the room's light, so the window's panes fall across the table and the floor
    const md = n.moonDir;
    const az = THREE.MathUtils.radToDeg(Math.atan2(md.x, -md.z));
    const keyDir = n.keyDir.clone().lerp(skyDir(az, DARK.moonEl), D * n.moon).normalize();
    this.lights.key.target.position.copy(keyTarget);
    this.lights.key.position.copy(keyTarget).addScaledVector(keyDir, 8);
    this.lights.key.color.copy(n.keyCol).lerp(new THREE.Color(DARK.moonCol), D);
    this.lights.key.intensity = n.keyI * (1 + (DARK.moon - 1) * D);
    // the moonbeam: the window's light as a faint shaft of haze (only in the dark)
    this.beam.update(keyDir.clone().negate(), DARK.beam * D * n.moon, this.lights.key.color, t);
    // the cool bounce from the camera side, and the street's warm glow on the ceiling
    if (D > 0) {
      this.lights.fill.color.set(0xf0e2d0).lerp(new THREE.Color(DARK.fillCol), D);
      this.lights.fill.intensity += DARK.fill * D;
    } else this.lights.fill.color.set(0xf0e2d0);
    this.lights.city.intensity = DARK.city * D * (0.6 + 0.4 * n.lit / 0.5);
    this.lights.rim.intensity = DARK.rim * D * n.moon;
    this.lights.hall.intensity = DARK.hall * D;
    // the hemisphere's ground carries the lamp's warm bounce off the table and floor while it's on
    this.lights.hemi.color.copy(n.ambSky).lerp(new THREE.Color(DARK.ambCol), D);
    this.lights.hemi.groundColor.copy(n.ambGround).lerp(BOUNCE, 0.6 * L0).lerp(new THREE.Color(DARK.ambCol), 0.7 * D);
    this.lights.hemi.intensity = (n.ambI + 0.22 * L0) * (1 + (DARK.amb - 1) * D);
    this.envLevel = 0.35 + 0.65 * L0 + 0.6 * n.day;
    this.kit.setEnvLevel(this.envLevel);

    // ---- the wall clock tells the show's time
    const hours = ((clock % 12) + 12) % 12;
    this.room.clock.hour.rotation.z = -(hours / 12) * Math.PI * 2;
    this.room.clock.minute.rotation.z = -((hours % 1) * Math.PI * 2);

    // ---- openings
    // the leaves swing over the Blocking's SWING from `since` (the hand on the handle): set-openings.ts
    this.room.sashPivot.rotation.y = leafAngle('window', openness(st, 'window'));
    const doorOpen = openness(st, 'door');
    this.room.doorPivot.rotation.y = leafAngle('door', doorOpen);
    this.doorCloser(doorOpen);
    this.lights.landing.intensity = LIGHT.landing * clamp01(doorOpen * 3);
    (this.room.doorLeak.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - clamp01(doorOpen * 4));
    const fr = openness(st, 'freezer');
    this.kitchen.freezerPivot.rotation.y = leafAngle('freezer', fr);
    setGlow(this.kitchen.freezerGlow, 1.1 * clamp01(fr * 3));
    this.lights.freezer.intensity = LIGHT.freezer * clamp01(fr * 2.5);

    // ---- continuity through the night
    this.room.juneCoat.visible = clock0 >= AFTER_ARRIVAL;
    this.room.backpack.visible = clock < BACKPACK_GONE;
    // June pours tea for both at 5:33 (16): the coffee in the two mugs becomes tea
    for (const m of [this.pr.tea, this.pr.tea2]) (m.material as THREE.MeshPhysicalMaterial).color.set(clock0 >= TEA ? 0x9a5a22 : 0x3a2114);

    // ---- chairs
    for (const id of ['chair-june', 'chair-felix'] as const) {
      const s = SEATS[id];
      const m = this.slide[id] ?? 0;
      this.furniture.chairs[id].position.set(s.chair.x - Math.sin(s.chair.yaw) * m, 0, s.chair.z - Math.cos(s.chair.yaw) * m);
    }

    // ---- props
    this.placeProps(f, clock0, t);
    this.held.clear();

    // ---- the screens
    const lap = st.props.laptop?.value ?? 'on';
    const prevLap = st.props.laptop?.prev;
    const lidU = smooth(this.change(st, 'laptop', LID_T));
    const openOf = (v: unknown) => (v === 'closed' ? 0 : 1);
    const scrOf = (v: unknown) => (v === 'on' || v === undefined ? 1 : v === 'dim' ? 0.35 : 0);
    const lidOpen = openOf(prevLap ?? lap) + (openOf(lap) - openOf(prevLap ?? lap)) * lidU;
    this.pr.lid.rotation.x = -LID_OPEN * lidOpen;
    const scr = (scrOf(prevLap ?? lap) + (scrOf(lap) - scrOf(prevLap ?? lap)) * lidU) * (this.pr.props.laptop.obj.visible ? 1 : 0);
    this.pr.laptopScreenMat.color.setScalar(0.04 + 1.36 * scr);
    this.lights.laptop.intensity = LIGHT.laptop * scr * (1 + (DARK.laptop - 1) * (1 - this.lampLevel(st, t)));
    this.glow.laptop = scr;
    this.pr.laptopScreen.getWorldPosition(this.glow.laptopPos);
    const ph = this.openAmount(st, 'phone', 0.25, 'up');
    this.pr.phoneScreenMat.color.setScalar(0.02 + PHONE_SCREEN * ph);
    // in the dark the phone's screen is the brightest thing near his face
    const dark = 1 - this.lampLevel(st, t);
    this.lights.phone.intensity = LIGHT.phone * ph * (1 + (DARK.phone - 1) * dark);
    (this.pr.phoneGlow.material as THREE.SpriteMaterial).opacity = PHONE_GLOW * ph * (1 + (DARK.phoneGlow - 1) * dark);
    this.pr.phoneGlow.visible = ph > 0.005;
    this.glow.phone = ph;
    this.pr.phoneScreen.getWorldPosition(this.glow.phonePos);

    // ---- the kettle: flame and steam
    this.kettle(st, t, f.scene);
  }

  /** the closer's arm follows the door: link 1 from the spindle to the elbow, link 2 from the elbow to the shoe */
  private doorCloser(u: number) {
    const { S, E, P } = closerArm(u);
    const aim = (g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) => {
      g.position.copy(a);
      g.lookAt(b);
    };
    aim(this.room.closerArm.l1, S, E);
    aim(this.room.closerArm.l2, E, P);
    // look-dev: &toylight=entry:0,landing:0.5 scales those lights as they render (after the cast's exposure model
    // has read the levels), to measure one light's own share on a face
    for (const [k, v] of LIGHT_AB) {
      const l = (this.lights as unknown as Record<string, THREE.Light | undefined>)[k];
      if (l) l.intensity *= v;
    }
  }

  // ------------------------------------------------------------------ helpers
  /** 0..1 progress of a prop's latest change */
  private change(st: StageState, prop: string, dur: number) {
    const p = st.props[prop];
    if (!p || p.since < -1e8) return 1;
    return clamp01((st.t - p.since) / dur);
  }
  /** 0..1 how far a two-state prop is toward `on` (eased from its previous value) */
  private openAmount(st: StageState, prop: string, dur: number, on = 'open') {
    const p = st.props[prop];
    if (!p) return 0;
    const now = p.value === on ? 1 : 0;
    const prev = p.prev === undefined ? now : p.prev === on ? 1 : 0;
    return prev + (now - prev) * smooth(this.change(st, prop, dur));
  }

  /** when the lamp's switch clicks: at `since`, or `CORD.click` after a hand is on the wall switch */
  private lampClick(p: PropState) {
    return p.since + (p.by ? CORD.click : 0);
  }

  /** the lamp's level 0..1: out over LAMP_OUT with an incandescent tail, up over LAMP_UP with a flicker */
  lampLevel(st: StageState, t: number) {
    const p = st.props.lamp;
    if (!p) return 1;
    const on = p.value !== 'off';
    if (p.since < -1e8) return on ? 1 : 0;
    const click = this.lampClick(p);
    if (t < click) return on ? 0 : 1;
    const k = clamp01((t - click) / (on ? LAMP_UP : LAMP_OUT));
    if (on) return smooth(k) * (k < 0.35 ? 0.8 + 0.2 * Math.sin(k * 60) : 1);
    // the switch clicks: most of the light goes at once, the filament glows down after
    return Math.min(1, 0.25 * Math.pow(1 - k, 2.5) * (k < 0.06 ? 1 + (0.06 - k) * 50 : 1));
  }

  private blackout(st: StageState, frameT: number) {
    const p = st.props.blackout;
    if (!p) return 0;
    const v = Number(p.value) || 0;
    // (the first blackout of a scene has no previous value: it fades from a lit frame, 0)
    const prev = Number(p.prev ?? 0) || 0;
    if (p.since < -1e8) return v;
    return prev + (v - prev) * smooth(clamp01((frameT - p.since) / BLACKOUT));
  }

  /** who holds a prop now */
  private holder(st: StageState, name: string) {
    for (const a of Object.values(st.actors)) if (a.hold.L === name || a.hold.R === name) return a.id;
    return null;
  }

  /** where a prop was last put down in this scene (the mark its holder was at), if it was */
  private droppedAt(f: ToyStageFrame, name: string): string | null {
    const sc = f.scene;
    if (!sc) return null;
    let last: { t: number; who: string; i: number } | null = null;
    sc.timing.events.forEach((e, i) => {
      if (e.kind !== 'do' || e.t > f.t) return;
      const w = e.text.trim().split(/\s+/);
      if ((w[1] === 'drop' || w[1] === 'give') && w[2] === name) last = { t: e.t, who: w[0], i };
    });
    if (!last) return null;
    const L0 = last as { t: number; who: string; i: number };
    const key = `${sc.id}:${name}:${L0.t.toFixed(3)}:${L0.i}`;
    let mark = this.dropCache.get(key);
    if (mark === undefined) {
      // (the blocking as it stood when the prop left the hand: the events up to the drop only, so a move after it at the
      // same moment doesn't carry the prop along. A side's opening replays its scene's staging all at t = 0, June's walk to
      // the table after she set the kettle on the hob: it went to the table in 14~warning, and to her chair's spot in
      // 16~the-number (on the table in 16), the box to June's chair in 01~why-quit (on the table in 01))
      const a = new Blocking({ events: sc.timing.events.slice(0, L0.i + 1) }, sc.blocking.cast).at(L0.t + 0.01).actors[L0.who];
      mark = a ? a.to : 'table';
      this.dropCache.set(key, mark);
    }
    return mark;
  }

  private placeProps(f: ToyStageFrame, clock0: number, t: number) {
    const st = f.state;
    const P = this.pr.props;
    const tmp = new THREE.Matrix4();
    const inv = new THREE.Matrix4();
    const place = (name: string, m: THREE.Matrix4) => {
      const o = P[name].obj;
      m.decompose(o.position, o.quaternion, o.scale);
      o.updateMatrix();
    };
    const restAt = (name: string, spot: L.PropSpot = PROP_REST[name as L.PropName], facedown = false) => place(name, restMatrix(name, spot.pos, spot.yaw, facedown));
    /** a held prop hangs from the hand (gripWorld · grip⁻¹) whenever the cast passes a grip (the put-down
     *  animation runs past the drop's time); false when no hand holds it */
    const inHand = (name: string) => {
      const g = this.held.get(name);
      if (!g) return false;
      inv.copy(P[name].grip).invert();
      place(name, tmp.copy(g).multiply(inv));
      return true;
    };
    /** a prop not in hand: where it was dropped this scene, or its resting spot */
    const putDown = (name: string, facedown = false) => {
      const mark = this.droppedAt(f, name);
      if (mark) {
        const s = dropSpot(name, mark);
        place(name, restMatrix(name, s.pos, s.yaw, facedown));
      } else restAt(name, undefined, facedown);
    };
    const show = (name: string, v: boolean) => (P[name].obj.visible = v);

    // the letter: on the table (or in Felix's hand); face down when set so
    show('letter', true);
    if (!inHand('letter')) putDown('letter', st.props.letter?.value === 'facedown');
    // June's box: in her arms as she arrives (01), then on the table
    // before she arrives (the overture, 11:49) the box exists only in her hands
    if (inHand('box')) show('box', true);
    else if (this.holder(st, 'box')) show('box', false);
    else {
      show('box', clock0 >= JUNE_ARRIVES);
      putDown('box');
    }
    // Felix's glass of water with the ice cube
    show('glass', true);
    const glassHeld = inHand('glass');
    if (!glassHeld) putDown('glass');
    this.ice(st, t, clock0);
    this.glassLight(st, t, glassHeld);
    // the phone: face down unless it's up; while a hand is still reaching for it (held in the Blocking, not yet in the
    // hand) it lies as it was, so `phone up` with `hold phone` (11's turn-over) doesn't flip it on the table first
    show('phone', true);
    if (!inHand('phone')) {
      const mark = this.droppedAt(f, 'phone');
      const s = mark ? dropSpot('phone', mark) : PROP_REST.phone;
      const pp = st.props.phone;
      const lying = this.holder(st, 'phone') && pp?.prev !== undefined ? pp.prev : pp?.value;
      place('phone', restMatrix('phone', s.pos, s.yaw, lying !== 'up'));
    }
    // the mugs: Felix's always, June's once she's here
    show('mug', true);
    if (!inHand('mug')) putDown('mug');
    show('mug2', this.presentAt('mug2', f));
    if (!inHand('mug2')) putDown('mug2');
    // June's laptop: in her box during the prologue, then on the table in front of her
    show('laptop', this.presentAt('laptop', f));
    if (!inHand('laptop')) putDown('laptop');
    // the sandwich: made at the counter (03), eaten at the table (04 on), on its plate
    show('sandwich', this.presentAt('sandwich', f));
    const plateOnTable = clock0 >= PLATE;
    this.pr.plate.visible = clock0 >= SANDWICH;
    const plateSpot: L.PropSpot = plateOnTable ? PROP_REST.plate : { pos: [KITCHEN.board[0] - 0.05, KITCHEN.counterTop, KITCHEN.board[2] + 0.02], yaw: 0 };
    restMatrix('plate', plateSpot.pos, plateSpot.yaw).decompose(this.pr.plate.position, this.pr.plate.quaternion, this.pr.plate.scale);
    if (!inHand('sandwich')) {
      const onPlate = this.droppedAt(f, 'sandwich') || plateOnTable ? PROP_REST.plate : plateSpot;
      restAt('sandwich', { pos: [onPlate.pos[0], onPlate.pos[1] + 0.012, onPlate.pos[2]], yaw: 0.4 });
    }
    // the ice cream (from 12:58, 05): the carton, and the spoon stuck in it during that scene
    show('carton', this.presentAt('carton', f));
    if (!inHand('carton')) putDown('carton');
    show('spoon', this.presentAt('spoon', f));
    const inScene05 = clock0 >= ICE_CREAM && clock0 < 1.3;
    if (!inHand('spoon')) {
      if (inScene05 && !this.droppedAt(f, 'spoon')) {
        const c = P.carton.obj;
        c.updateMatrix();
        place('spoon', tmp.copy(c.matrix).multiply(this.pr.spoonInCarton));
      } else putDown('spoon');
    }
    // the kettle: on the hob; on a trivet on the table from 5:33 (16), once June has poured
    show('kettle', true);
    if (!inHand('kettle')) {
      const mark = this.droppedAt(f, 'kettle') ?? (clock0 >= TEA - 0.01 && clock0 < KETTLE_HOB_FROM ? 'table' : null);
      if (mark) {
        const s = dropSpot('kettle', mark);
        place('kettle', restMatrix('kettle', s.pos, s.yaw));
      } else restAt('kettle');
    }
    const kp = P.kettle.obj.position;
    this.pr.trivet.visible = kp.y < TABLE.top + 0.05 && Math.abs(kp.x) < 0.6 && Math.abs(kp.z) < 0.4;
    if (this.pr.trivet.visible) this.pr.trivet.position.set(kp.x, TABLE.top, kp.z);
    // a shaking kettle when it shrieks
    if (st.props.kettle?.value === 'shriek' && !this.holder(st, 'kettle')) {
      P.kettle.obj.position.y += 0.002 * Math.abs(Math.sin(t * 61));
      P.kettle.obj.rotation.z += 0.012 * Math.sin(t * 47);
    }
  }

  /**
   * the ice cube floats at the water line and shrinks (icecube = what's left, 0..1); a floating cube melting
   * doesn't change the level, so the water stays put. It bobs and turns a little (a pure function of t).
   */
  private ice(st: StageState, t: number, clock0: number) {
    const p = st.props.icecube;
    // the engine seeds a whole cube (icecube 1) in every scene; from 13 on, a scene that never sets it has none
    // (15–19 brought it back whole)
    const given = typeof p?.value === 'number' ? p.value : 1;
    const v = clock0 >= ICE_GONE && (!p || (p.since < -1e8 && given === 1)) ? 0 : given;
    const prev = typeof p?.prev === 'number' ? p.prev : v;
    const u = p && p.since > -1e8 ? smooth(clamp01((st.t - p.since) / ICE_T)) : 1;
    const left = clamp01(prev + (v - prev) * u);
    const k = Math.max(0.05, Math.cbrt(left));
    const side = GLASS.ice * k;
    const I = this.pr.ice;
    I.visible = left > 0.02;
    I.scale.setScalar(k);
    // about a third of it above the water (a toy's ice floats proud), drifting round the middle
    I.position.set(0.005 * Math.cos(t * 0.13), GLASS.level - side * 0.17 + 0.0006 * Math.sin(t * 0.9), -0.004 * Math.sin(t * 0.11));
    I.rotation.set(0.12 + 0.03 * Math.sin(t * 0.5), 0.5 + t * 0.02, 0.07);
  }

  /** the glass's contact shadow (only while it stands) and the lamp's caustic thrown beside it on the table */
  private glassLight(st: StageState, t: number, held: boolean) {
    const g = this.pr.props.glass.obj;
    this.pr.glassShadow.visible = !held && g.visible;
    const c = this.pr.caustic;
    const L0 = this.lampLevel(st, t);
    c.visible = !held && g.visible && L0 > 0.01 && g.position.y < TABLE.top + 0.02;
    if (!c.visible) return;
    // the pendant hangs over the table's centre: the bright spot falls on the far side of the glass from it
    const d = V(g.position.x - this.bulb.x, 0, g.position.z - this.bulb.z);
    const r = Math.max(0.05, d.length());
    d.normalize();
    const off = GLASS.rBot + 0.012 + 0.03 * Math.min(1, r / 0.6);
    // (kept on the flat of the top: CAUSTIC. sMax: how far along d the flat runs from the glass's centre)
    const [x0, z0, x1, z1] = TABLE.rect;
    const e = CAUSTIC.edge;
    const sx = d.x > 1e-6 ? (x1 - e - g.position.x) / d.x : d.x < -1e-6 ? (x0 + e - g.position.x) / d.x : Infinity;
    const sz = d.z > 1e-6 ? (z1 - e - g.position.z) / d.z : d.z < -1e-6 ? (z0 + e - g.position.z) / d.z : Infinity;
    const sMax = Math.min(sx, sz);
    const b = Math.min(off + CAUSTIC.len, sMax);
    const a = b < off + CAUSTIC.len ? Math.max(off - CAUSTIC.len, GLASS.rBot + CAUSTIC.gap) : off - CAUSTIC.len;
    const fit = (b - a) / (2 * CAUSTIC.len);
    if (b - a < CAUSTIC.min) {
      c.visible = false;
      return;
    }
    const mid = (a + b) / 2;
    c.position.set(g.position.x + d.x * mid, g.position.y + 0.0009, g.position.z + d.z * mid);
    c.rotation.set(-Math.PI / 2, 0, -Math.atan2(d.z, d.x));
    c.scale.set(1.25 * Math.min(1, fit), 0.7, 1);
    (c.material as THREE.MeshBasicMaterial).opacity = 0.55 * L0 * Math.min(1, fit);
  }

  private kettle(st: StageState, t: number, scene?: SceneInfo) {
    const p = st.props.kettle;
    let v = (p?.value as string) ?? 'off';
    const held = !!this.holder(st, 'kettle');
    // "kettle off" lands when whoever is heading for the stove gets there (scene 15: Felix jumps up and pulls it off):
    // the Blocking is scanned forward from `since` for the moment they are within the last stretch of the walk (the
    // arm already out for it; a seated walker stands up first, so the walk starts later than `since`)
    let offAt = p && p.since > -1e8 ? p.since : -1e9;
    if (v === 'off' && p && p.since > -1e8 && scene) {
      const key = `${scene.id}:kettle-off:${p.since.toFixed(3)}`;
      let arrive = this.dropCache.get(key);
      if (arrive === undefined) {
        let at = p.since;
        for (let s = p.since + 0.01; s < p.since + 8; s += 0.05) {
          const walker = Object.values(scene.blocking.at(s).actors).find((a) => a.to === 'stove');
          if (!walker) break;
          if (walker.u >= KETTLE_GRAB) {
            at = s;
            break;
          }
        }
        arrive = String(at);
        this.dropCache.set(key, arrive);
      }
      offAt = Number(arrive);
      if (t < offAt) v = String(p.prev ?? 'off');
    }
    const burning = (v === 'on' || v === 'hiss' || v === 'shriek') && !held;
    const since = v === 'off' ? t - offAt : p && p.since > -1e8 ? t - p.since : 1e3;
    // the flame: a ring of blue tongues, flickering; it goes out with a little lag
    const fl = burning ? 1 : v === 'off' && p?.prev !== undefined && p.prev !== 'off' ? clamp01(1 - since / 0.3) : 0;
    this.kitchen.flames.visible = fl > 0.01;
    const flick = 0.85 + 0.15 * noise1(t * 9, 3);
    this.kitchen.flames.scale.set(1, (0.7 + 0.5 * fl) * flick, 1);
    setGlow(this.kitchen.flameMat, 1.2 * fl * flick);
    this.lights.flame.intensity = LIGHT.flame * fl * flick;
    // steam: heating (on: rising over ~20 s), hiss, shriek (a jet); it fades when taken off
    let amt = 0;
    let jet = 0;
    if (v === 'on') amt = 0.18 * clamp01(since / 20);
    if (v === 'hiss') amt = 0.45 + 0.25 * clamp01(since / 6);
    if (v === 'shriek') {
      amt = 1;
      jet = 1;
    }
    if (v === 'off' && p?.prev && p.prev !== 'off') amt = (p.prev === 'shriek' ? 1 : 0.5) * Math.exp(-since / 1.6);
    this.pr.steamU.uTime.value = t;
    this.pr.steamU.uAmt.value = amt;
    this.pr.steamU.uJet.value = jet;
    this.pr.steam.visible = amt > 0.005;
    // a shriek throws a bigger plume
    this.pr.steam.scale.setScalar(1 + 0.7 * jet + (v === 'off' && p?.prev === 'shriek' ? 0.7 : 0));
  }
}

// ------------------------------------------------------------------ the kitchen's reflections
function makeEnv(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(5, 2.6, 5.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.05, 0.06), side: THREE.BackSide }));
  room.position.y = 1.3;
  s.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(5, 5.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.065, 0.04) }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  s.add(floor);
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 4.2, 2.1) }));
  lamp.position.set(0, PENDANT.bulbY, 0);
  lamp.rotation.x = Math.PI / 2;
  s.add(lamp);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.0, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.4, 0.22) }));
  pool.position.set(0, 0.02, 0);
  pool.rotation.x = -Math.PI / 2;
  s.add(pool);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.17, 0.42) }));
  win.position.set(WINDOW.cx, 1.6, -2.65);
  s.add(win);
  const led = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.8) }));
  led.position.set(0.9, 1.5, -2.6);
  s.add(led);
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  return t;
}

// the look-dev kitchen (the look-dev lab still uses it)
export { buildSet, TABLE_Y, SEAT_Y, WALL_Z, CHERENKOV, CHEAT, type ToySet } from './set-lookdev.ts';
