import * as THREE from 'three';
import type { Cinema, SubFrame } from '../../cinema.ts';
import type { Look, SceneInfo, StageFrame } from '../../../show/stage/look.ts';
import { createLook as createToyLook, openingCam } from '../toy/look.ts';
import { night } from '../toy/set-night.ts';
import { WRAPPED_MASTER } from '../toy/set.ts';
import { CAMERAS, WINDOW } from '../toy/set-layout.ts';
import { STREET_Y } from '../toy/set-city.ts';
import { ToyCharacter, HANDS, frameZY } from '../toy/character.ts';
import { standPose, shoulderAt } from '../toy/poses.ts';
import { curveV3, minJerk } from '../../kit/motion.ts';
import { EX, MAX_PL, exMat } from './shade.ts';
import { buildWorld, lightWindows, winCenter, FACADE_Z, type World } from './world.ts';
import { buildRooms, type Room } from './rooms.ts';
import { Cards } from './cards.ts';
import { loadScene } from '../../../show/stage/scene-video.ts';
import type { RoomName } from './world.ts';

/**
 * THE EXTERIOR LOOK: the overture (book-00, 11:49 p.m.) and the curtain call
 * (book-20, 7:02 a.m.), the two scenes that happen outside the kitchen window.
 * It wraps the toy look (the kitchen, its cast, acted from the Blocking) and
 * adds the street (world.ts), the story windows (rooms.ts) and the words
 * (cards.ts, copy.ts), then flies its own camera.
 *
 * Everything that moves is keyed to the medley's fragments (the timing JSON's
 * `medley` marks, tools/voice/medley.ts), so re-cutting the music keeps the
 * picture on it. Edit map: ./EDIT.md.
 */

// ════════════════════════════════════════════════════════════ tunables
/** OVERTURE: the title over black (s) */
const TITLE_IN = 0.6;
/** titles out, then the city fades up from black (s) */
const TITLE_OUT: [number, number] = [4.35, 5.0];
const CITY_IN: [number, number] = [4.9, 6.6];
/** the exterior's light: the moon's and the sun's strength on the facades, the sky's fill */
const KEY_NIGHT = 0.55;
const KEY_DAY = 1.5;
const FILL_NIGHT = 1.0;
const FILL_DAY = 1.1;
/** lens: f-stop-ish aperture outside (deep focus), and the type's distance in front of the lens (m) */
const AP_EXT = 0.0012;
const CARD_D = 3;
/** portrait: fov factor (keeps about 60% of the 16:9 width) */
const PORTRAIT_TAN = 1.9;
/** the scene the overture cuts to: its first frame is the overture's last */
const PROLOGUE = 'book-01';
/** Mr. Okafor's and Ada's direct light outside (the set's sun is tuned for the kitchen) */
const OUTSIDE_DIRECT = 0.16;
const OUTSIDE_ENV = 0.35;
/** look-dev: &exwrap=0 leaves the kitchen on its own master in the overture (the before, for A/B checks) */
const NO_WRAP = typeof location !== 'undefined' && new URLSearchParams(location.search).get('exwrap') === '0';

type Key = { t: number; pos: [number, number, number]; tgt: [number, number, number]; fov: number; hold?: boolean };
type Marks = Record<string, { t0: number; t1: number }>;

/**
 * the overture's camera: high over the city, down past the story windows, through the kitchen glass,
 * round to the prologue's frame. A key with `hold` drifts in a straight line to the next key (each story
 * window is a held, drifting frame); the moves between are smooth.
 */
function overtureKeys(M: Marks, end: number, finalCam: { pos: THREE.Vector3; target: THREE.Vector3; fov: number }): Key[] {
  const P = M.pulse.t0, T = M.typewriter.t0, B = M['music-box'].t0, A = M.arpeggio.t0, N = M.piano.t0;
  const f = finalCam;
  return [
    // the city, high and wide, sliding in
    { t: P, pos: [-25, 31, -61], tgt: [-1, 5, 0], fov: 34, hold: true },
    { t: P + 2.6, pos: [-21, 28, -55], tgt: [0, 5.5, 0], fov: 34 },
    // the programmer (typewriter clicks)
    { t: T + 0.2, pos: [6.7, 12.1, -7.7], tgt: [5.0, 10.95, 0.5], fov: 34, hold: true },
    { t: B - 0.9, pos: [5.8, 11.7, -6.9], tgt: [5.05, 10.95, 0.5], fov: 34 },
    // the couple asleep (the music box)
    { t: B + 0.6, pos: [3.2, 8.55, -6.9], tgt: [2.2, 7.75, 0.5], fov: 34, hold: true },
    { t: A - 0.35, pos: [2.75, 8.35, -6.5], tgt: [2.2, 7.75, 0.5], fov: 34 },
    // the nurse (the arpeggio: Sixteen Hours)
    { t: A + 0.8, pos: [0.3, 5.45, -7.0], tgt: [-0.8, 4.6, 0.5], fov: 34, hold: true },
    { t: N - 0.9, pos: [-0.25, 5.15, -6.5], tgt: [-0.8, 4.6, 0.5], fov: 34 },
    // the kitchen window: Felix at the table, through the glass
    { t: N + 2.6, pos: [-2.15, 1.85, -7.6], tgt: [-0.55, 1.35, 0.3], fov: 34, hold: true },
    { t: N + 4.2, pos: [-1.95, 1.8, -7.0], tgt: [-0.45, 1.33, 0.3], fov: 34 },
    // through the glass (the centre pane), then on to the prologue's first frame: round the table when it
    // looks from the front of the room, a settle and turn when it looks from the window side
    { t: N + 6.9, pos: [-0.8, 1.62, -2.2], tgt: [0.6, 1.15, 0.1], fov: 40 },
    ...((f.pos.z > 0
      ? [
          { t: N + 9.0, pos: [-1.55, 1.6, -0.55], tgt: [0.62, 1.1, 0.1], fov: 40 },
          { t: N + 11.0, pos: [-1.1, 1.55, 1.95], tgt: [0.3, 1.02, -0.5], fov: f.fov },
        ]
      : []) as Key[]),
    { t: end - 1.7, pos: f.pos.toArray() as [number, number, number], tgt: f.target.toArray() as [number, number, number], fov: f.fov },
  ];
}

/**
 * the curtain call's camera: out of the kitchen and down to Mr. Okafor (a oner), Ada on the pavement,
 * up the facade from behind her to the window; the bows (held frames); the company; up into the morning.
 */
const CURTAIN_SHOTS = (M: Marks) => {
  const G = M.groove.t0, L = M.lift.t0;
  const b1 = G, b2 = G + 6.4, b3 = G + 12.6, b4 = G + 18.6;
  return {
    /** shots in order: [t0, t1, keys]; a shot starting at t0 is a cut */
    shots: [
      {
        t0: 0,
        t1: 21.3,
        keys: [
          { t: 0, pos: [-0.7, 1.6, -2.15], tgt: [1.05, 1.1, 0.1], fov: 50, hold: true },
          { t: 7.0, pos: [-0.74, 1.6, -2.2], tgt: [0.95, 1.1, 0.15], fov: 48 },
          { t: 9.6, pos: [-0.76, 1.62, -2.95], tgt: [0.2, 1.2, 0.4], fov: 42 },
          { t: 13.2, pos: [-0.6, 2.0, -8.4], tgt: [-0.72, 1.35, 0], fov: 36, hold: true },
          { t: 14.4, pos: [-0.6, 1.8, -8.2], tgt: [-0.72, 1.2, 0], fov: 36 },
          { t: 17.2, pos: [-0.75, -1.3, -5.9], tgt: [-0.75, -1.6, 0], fov: 33, hold: true },
          { t: 21.3, pos: [-0.7, -1.2, -5.6], tgt: [-0.75, -1.58, 0], fov: 33 },
        ] as Key[],
      },
      {
        // Ada on the pavement, from the building's side: she looks up past us to the window and waves
        t0: 21.3,
        t1: 26.4,
        keys: [
          { t: 21.3, pos: [0.75, STREET_Y + 1.55, -3.15], tgt: [1.2, STREET_Y + 1.45, -6.0], fov: 36, hold: true },
          { t: 26.4, pos: [0.8, STREET_Y + 1.5, -3.3], tgt: [1.2, STREET_Y + 1.4, -6.0], fov: 35 },
        ] as Key[],
      },
      {
        // from behind her, up the facade to the open window: Felix and June wave down
        t0: 26.4,
        t1: G,
        keys: [
          { t: 26.4, pos: [1.9, STREET_Y + 1.25, -9.2], tgt: [0.6, STREET_Y + 6.5, -2.64], fov: 52 },
          { t: 34.0, pos: [-2.5, 1.95, -6.2], tgt: [-0.64, 1.45, -2.0], fov: 32, hold: true },
          { t: G, pos: [-2.45, 1.88, -5.85], tgt: [-0.64, 1.45, -2.0], fov: 32 },
        ] as Key[],
      },
      // the bows: held frames, each with its lower third (cards.ts)
      { t0: b1, t1: b2, card: 'window', keys: [{ t: b1, pos: [-2.48, 1.72, -5.6], tgt: [-0.62, 1.5, -2.0], fov: 30, hold: true }, { t: b2, pos: [-2.4, 1.7, -5.35], tgt: [-0.62, 1.5, -2.0], fov: 30 }] as Key[] },
      { t0: b2, t1: b3, card: 'street', keys: [{ t: b2, pos: [0.85, STREET_Y + 1.5, -3.2], tgt: [1.2, STREET_Y + 1.35, -6.0], fov: 38, hold: true }, { t: b3, pos: [0.88, STREET_Y + 1.5, -3.35], tgt: [1.2, STREET_Y + 1.35, -6.0], fov: 37 }] as Key[] },
      { t0: b3, t1: b4, card: 'okafor', keys: [{ t: b3, pos: [-0.75, -1.45, -5.2], tgt: [-0.75, -1.62, -2.0], fov: 30, hold: true }, { t: b4, pos: [-0.75, -1.45, -4.9], tgt: [-0.75, -1.62, -2.0], fov: 30 }] as Key[] },
      {
        // the company from over the roofs across the street, then up and round into the morning for the credits
        t0: b4,
        t1: 1e9,
        keys: [
          { t: b4, pos: [-0.72, 0.1, -9.6], tgt: [-0.72, 0.0, -2.64], fov: 36, hold: true },
          { t: L - 0.2, pos: [-0.72, 0.15, -10.4], tgt: [-0.72, 0.05, -2.64], fov: 36 },
          { t: L + 7.5, pos: [-3.0, 9.0, -15], tgt: [-14, 34, -100], fov: 46, hold: true },
          { t: M.button.t0, pos: [-3.4, 9.6, -17], tgt: [-14, 35, -100], fov: 46 },
        ] as Key[],
      },
    ] as { t0: number; t1: number; keys: Key[]; card?: string }[],
    bows: [
      { t0: b1, t1: b2, card: 'window' },
      { t0: b2, t1: b3, card: 'street' },
      { t0: b3, t1: b4, card: 'okafor' },
    ],
    rollAt: [L + 2.0, M.button.t0 - 0.6] as [number, number],
    actAt: M.button.t0 - 0.2,
  };
};

/** where Mr. Okafor and Ada stand (world, their feet) */
const OKAFOR_SPOT = { x: -0.75, y: -3.2, z: -2.05, yaw: Math.PI };
const ADA_SPOT = { x: 1.2, y: STREET_Y + 0.15, z: -6.0, yaw: 0 };
/** curtain call: when Mr. Okafor raises his cup, and when Ada waves up (s) */
const OKAFOR_RAISE = [17.6, 52.0, 57.5];
const ADA_WAVE = [22.4, 45.6, 57.0];

// ════════════════════════════════════════════════════════════ the look
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ss = (a: number, b: number, x: number) => minJerk(Math.min(1, Math.max(0, (x - a) / (b - a))));

class ExteriorLook implements Look {
  samples = 4;
  private toy = createToyLook();
  private toyGroup = new THREE.Group();
  private worldGroup = new THREE.Group();
  private world!: World;
  private rooms!: Record<RoomName, Room | undefined>;
  private cards = new Cards();
  private plate!: THREE.Mesh;
  private scene!: SceneInfo;
  private marks: Marks = {};
  private curtain = false;
  private okafor?: { c: ToyCharacter; wrap: THREE.Group; mug: THREE.Mesh };
  private ada?: { c: ToyCharacter; wrap: THREE.Group };

  async setup(cin: Cinema, scene: SceneInfo, group: THREE.Group) {
    this.scene = scene;
    this.curtain = scene.id === 'book-20';
    const med = (scene.timing as unknown as { medley?: { name: string; t0: number; t1: number }[] }).medley ?? [];
    for (const m of med) this.marks[m.name] = { t0: m.t0, t1: m.t1 };
    group.add(this.toyGroup, this.worldGroup);
    this.aspect = cin.aspect;
    if (!this.curtain) {
      const pro = await loadScene(PROLOGUE);
      this.opening = (P, aspect) => openingCam(pro, P, aspect);
    }
    await this.toy.setup(cin, scene, this.toyGroup);
    this.world = buildWorld();
    this.worldGroup.add(this.world.root);
    this.rooms = buildRooms();
    for (const r of Object.values(this.rooms)) if (r) this.worldGroup.add(r.group);
    await this.cards.build();
    group.add(this.cards.group);
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0xf4ecdc, transparent: true, depthTest: false, depthWrite: false }));
    this.plate.position.z = -0.01;
    this.plate.renderOrder = 49;
    this.cards.act.add(this.plate);
    if (this.curtain) {
      const env = cin.envMap;
      const [ok, ada] = await Promise.all([ToyCharacter.create('okafor', env), ToyCharacter.create('ada', env)]);
      const wrapO = new THREE.Group();
      wrapO.position.y = OKAFOR_SPOT.y;
      wrapO.add(ok.root);
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 16), exMat({ color: 0xe9e1cf, rough: 0.35 }));
      wrapO.add(mug);
      const wrapA = new THREE.Group();
      wrapA.position.y = ADA_SPOT.y;
      wrapA.add(ada.root);
      this.worldGroup.add(wrapO, wrapA);
      this.okafor = { c: ok, wrap: wrapO, mug };
      this.ada = { c: ada, wrap: wrapA };
      // outside, the kitchen's sun key (set-night's dawn) is far too strong for them: scale their direct light
      for (const [c, k] of [[ok, OUTSIDE_DIRECT], [ada, OUTSIDE_DIRECT]] as const)
        for (const { m } of c.allMats) {
          const u = (m.userData.toyUniforms as { toyDirect?: { value: number } } | undefined)?.toyDirect;
          if (u) u.value = k;
          c.setEnvLevel(OUTSIDE_ENV);
        }
    }
  }

  frame(cin: Cinema, f: StageFrame, sub: SubFrame) {
    const P = cin.portrait;
    const cam = this.curtain ? this.curtainCam(f, P) : this.overtureCam(f, P);
    // the kitchen and its cast, acted from the Blocking (its camera is replaced below). The overture hands it the
    // frame it lands on as its master (no push), so the eye-line cheat and the cast's camera-space face light are made
    // for the lens of the cut: the faces in the last shot light and turn exactly as in the prologue's first frame
    if (!this.curtain && this.opening && !NO_WRAP) WRAPPED_MASTER.cam = (Pm) => {
      const c = this.landing(Pm);
      return { ...c, focus: c.pos.distanceTo(c.target) };
    };
    this.toy.frame(cin, this.curtain ? f : { ...f, shot: { ...f.shot, push: 0 } }, sub);
    WRAPPED_MASTER.cam = null;
    // while the words are the picture (the title, the credits), focus on the type and let the world go soft
    // (in the overture the focus racks from the type to the city as it fades up, over TITLE_OUT's end to CITY_IN's end, in
    // log distance: at once it snapped from 3 m to the city's 60 m in one frame at 6.6 s, the QA's only cam-jump in 00)
    const dist = cam.pos.distanceTo(cam.target);
    const onType = this.curtain ? (this.typeFocus(f.frameT) ? 1 : 0) : 1 - ss(TITLE_OUT[1], CITY_IN[1], f.frameT);
    const focus = Math.exp(Math.log(dist) + onType * (Math.log(CARD_D) - Math.log(dist)));
    const inside = cam.pos.z > WINDOW.glassZ;
    cin.shot(cam.pos, cam.target, { fov: cam.fov, focus, aperture: inside ? 0.0024 : AP_EXT });
    this.light(cin, f, sub, inside);
    this.people(f.t);
    this.words(cin, f, cam.fov);
    // the interaction QA's debug camera (render/toy-qa.ts close-ups), when one is set
    window.__toyQA?.shot(cin);
  }

  private typeFocus(t: number) {
    if (!this.curtain) return t < CITY_IN[1];
    const S = CURTAIN_SHOTS(this.marks);
    return t > S.rollAt[0] - 1;
  }

  // ---------------------------------------------------------------- cameras
  private fovP(fov: number, P: boolean) {
    return P ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * PORTRAIT_TAN)) : fov;
  }

  private along(keys: Key[], t: number, P: boolean) {
    // a held key and the one after it share the hold's straight-line drift velocity
    const vel = (get: (k: Key) => THREE.Vector3) => {
      const d: (THREE.Vector3 | undefined)[] = keys.map(() => undefined);
      keys.forEach((k, i) => {
        if (!k.hold || i + 1 >= keys.length) return;
        const v = get(keys[i + 1]).sub(get(k)).divideScalar(keys[i + 1].t - k.t);
        d[i] = v;
        d[i + 1] = d[i + 1] ?? v.clone();
      });
      return keys.map((k, i) => ({ t: k.t, p: get(k), ...(d[i] ? { d: d[i] } : {}) }));
    };
    const pos = curveV3(t, vel((k) => V(...k.pos)));
    const target = curveV3(t, vel((k) => V(...k.tgt)));
    const fov = curveV3(t, vel((k) => V(k.fov, 0, 0))).x;
    return { pos, target, fov: this.fovP(fov, P) };
  }

  /** the prologue's opening frame: book-01's exact t = 0 camera (toy look openingCam); CAMERAS.wide only if the scene can't load */
  private opening?: (P: boolean, aspect: number) => { pos: THREE.Vector3; target: THREE.Vector3; fov: number };
  /** the prologue's opening frame per aspect, computed once (the kitchen's master for the overture) */
  private landed: Partial<Record<'land' | 'port', { pos: THREE.Vector3; target: THREE.Vector3; fov: number }>> = {};
  private landing(P: boolean) {
    const k = P ? 'port' : 'land';
    return (this.landed[k] ??= this.prologueCam(P));
  }
  private aspect = 16 / 9;
  private prologueCam(P: boolean) {
    if (this.opening) return this.opening(P, this.aspect);
    const c = CAMERAS.wide[P ? 'port' : 'land'];
    return { pos: V(...c.pos), target: V(...c.target), fov: c.fov };
  }

  private overtureCam(f: StageFrame, P: boolean): { pos: THREE.Vector3; target: THREE.Vector3; fov: number; focus?: number } {
    const end = this.scene.timing.duration;
    const fin = this.landing(P);
    // landscape keys; the last one is the prologue's frame in either aspect (its fov is already the aspect's own)
    const keys = overtureKeys(this.marks, end, fin);
    const c = this.along(keys, f.t, P);
    // portrait: along() widens every key; over the last move, land on the portrait master's own fov
    if (P) c.fov = THREE.MathUtils.lerp(c.fov, fin.fov, ss(keys[keys.length - 2].t, keys[keys.length - 1].t, f.t));
    return c;
  }

  private curtainCam(f: StageFrame, P: boolean): { pos: THREE.Vector3; target: THREE.Vector3; fov: number } {
    const S = CURTAIN_SHOTS(this.marks);
    const shot = S.shots.find((s) => f.frameT >= s.t0 && f.frameT < s.t1) ?? S.shots[S.shots.length - 1];
    return this.along(shot.keys, f.t, P);
  }

  // ---------------------------------------------------------------- light
  private light(cin: Cinema, f: StageFrame, sub: SubFrame, inside: boolean) {
    const n = night(f.clock);
    EX.uKeyDir.value.copy(n.keyDir);
    EX.uKeyCol.value.copy(n.keyCol).lerp(new THREE.Color(1, 0.92, 0.84), 0.45 * n.dawn);
    EX.uKeyI.value = KEY_NIGHT * n.moon * (1 - n.dawn) + KEY_DAY * n.dawn;
    EX.uTop.value.copy(n.top);
    EX.uHor.value.copy(n.hor);
    EX.uHaze.value.copy(n.haze);
    EX.uGround.value.setRGB(0.09, 0.06, 0.045).lerp(new THREE.Color(0.32, 0.24, 0.18), n.day);
    EX.uFill.value = THREE.MathUtils.lerp(FILL_NIGHT, FILL_DAY, n.day);
    EX.uDay.value = n.day;
    EX.uLit.value = n.lit;
    EX.uTime.value = f.t;
    if (sub.k === 0) lightWindows(this.world, n.lit, n.day, f.t);
    // the point lights: story rooms (inside), their spill on the facade (outside), the kitchen's spill, the street lamps
    const day = n.day;
    const L: { p: THREE.Vector3; c: THREE.Color; r: number; plane: THREE.Vector4 }[] = [];
    const roomOn: Record<string, number> = this.curtain ? { okafor: 1 } : { programmer: 1, couple: 1, nurse: 1, okafor: 0 };
    for (const r of Object.values(this.rooms)) {
      if (!r) continue;
      const on = roomOn[r.name] ?? 0;
      r.pose(f.t, on, (this.marks.arpeggio?.t0 ?? 22) + 1.6);
      if (!on) continue;
      for (const l of r.lights) {
        L.push({ p: l.p, c: l.c.clone().multiplyScalar(this.curtain ? 0.5 : 1), r: l.r, plane: new THREE.Vector4(0, 0, 1, -WINDOW.glassZ + 0.03) });
        const w = winCenter(Math.round(r.origin.y / 3.2), 0);
        L.push({ p: V(r.origin.x, w.y - 0.3, FACADE_Z - 0.7), c: l.c.clone().multiplyScalar(0.35 * (1 - day)), r: 2.4, plane: new THREE.Vector4(0, 0, -1, -2.6) });
      }
    }
    L.push({ p: V(-0.75, 1.3, FACADE_Z - 0.6), c: new THREE.Color(1.0, 0.72, 0.42).multiplyScalar(1.4 * (1 - day)), r: 3.0, plane: new THREE.Vector4(0, 0, -1, -2.6) });
    for (const p of this.world.streetLamps) L.push({ p, c: new THREE.Color(1.0, 0.68, 0.38).multiplyScalar(5 * (1 - day)), r: 10, plane: new THREE.Vector4(0, 0, 0, 1) });
    this.world.lampGlow.color.setRGB(4, 2.8, 1.5).multiplyScalar(1 - 0.85 * day);
    for (let i = 0; i < MAX_PL; i++) {
      const l = L[i];
      if (l) {
        EX.uPL.value[i].copy(l.p);
        EX.uPLc.value[i].copy(l.c);
        EX.uPLr.value[i] = l.r;
        EX.uPLp.value[i].copy(l.plane);
      } else EX.uPLc.value[i].setRGB(0, 0, 0);
    }
    (this.world.shop.window.uniforms.uEmis.value as THREE.Color).setRGB(1.0, 0.76, 0.48).multiplyScalar(0.22);
    // the grade: the toy look's, opened up a touch outside at night
    const G = cin.grade;
    if (!inside) {
      G.exposure = this.curtain ? 0.74 : 1.12;
      G.bloom = this.curtain ? 0.1 : 0.16;
      G.bloomRadius = 0.8;
      G.vignette = 0.32;
    }
    // the overture's opening: black, the title, then the city up from black
    if (!this.curtain) {
      const shown = f.frameT >= CITY_IN[0];
      this.toyGroup.visible = shown;
      this.worldGroup.visible = shown;
      cin.scene.background = new THREE.Color(0x000000);
      if (f.frameT >= CITY_IN[0]) G.fade = Math.max(G.fade, 1 - ss(CITY_IN[0], CITY_IN[1], f.frameT));
    } else {
      this.toyGroup.visible = true;
      this.worldGroup.visible = true;
      // the final card: the page fades up over the morning
      const a = ss(CURTAIN_SHOTS(this.marks).actAt, CURTAIN_SHOTS(this.marks).actAt + 1.0, f.frameT);
      if (a >= 1) {
        this.toyGroup.visible = false;
        this.worldGroup.visible = false;
      }
    }
  }

  // ---------------------------------------------------------------- Mr. Okafor and Ada (curtain call)
  private people(t: number) {
    if (!this.okafor || !this.ada) return;
    const UP = V(0, 1, 0);
    const fwdOf = (yaw: number) => V(Math.sin(yaw), 0, Math.cos(yaw));
    const leftOf = (yaw: number) => V(Math.cos(yaw), 0, -Math.sin(yaw));
    const pulse = (times: number[], up: number, hold: number) => times.reduce((m, t0) => Math.max(m, ss(t0, t0 + up, t) * (1 - ss(t0 + up + hold, t0 + up + hold + 0.7, t))), 0);
    // Mr. Okafor at his window, a coffee in his right hand; he raises it to the street
    {
      const { c, mug } = this.okafor;
      const s = OKAFOR_SPOT;
      const look = V(1.2, -20 - s.y, -10);
      const P = standPose(c, s.x, s.z, s.yaw, { look, headFollow: 0.6 });
      const fw = fwdOf(s.yaw), lft = leftOf(s.yaw);
      const shR = shoulderAt(c, P.pelvis, s.yaw, 0.02, -1);
      const u = pulse(OKAFOR_RAISE, 0.7, 1.6);
      const wrist = shR.clone().addScaledVector(UP, -0.32 + 0.42 * u).addScaledVector(fw, 0.26 + 0.1 * u).addScaledVector(lft, 0.08 - 0.2 * u);
      P.arms.R = { wrist, hand: frameZY(lft.clone().addScaledVector(fw, 0.5).normalize(), UP), fingers: HANDS.wrap, pole: V(0.3, -1, 0.2) };
      P.face = { ...P.face, mouth: { open: 0, wide: 0.1, smile: 0.5 + 0.3 * u, round: 0, press: 0, fv: 0, teeth: 0.2 * u, tongue: 0 } };
      c.pose(P);
      const g = c.gripWorld('R', 'wrap');
      mug.position.setFromMatrixPosition(g);
      mug.position.y -= this.okafor.wrap.position.y;
    }
    // Ada on the pavement, her face up to the kitchen window, waving
    {
      const { c } = this.ada;
      const s = ADA_SPOT;
      const win = V(-0.75, 1.6 - s.y, FACADE_Z);
      const P = standPose(c, s.x, s.z, s.yaw, { look: win, headFollow: 0.8 });
      const fw = fwdOf(s.yaw), lft = leftOf(s.yaw);
      const shR = shoulderAt(c, P.pelvis, s.yaw, 0.0, -1);
      const u = pulse(ADA_WAVE, 0.5, 2.6);
      const wig = Math.sin(t * Math.PI * 4.4) * 0.4 * u;
      const rest = P.arms.R.wrist.clone();
      const up = shR.clone().addScaledVector(UP, 0.42).addScaledVector(fw, 0.08).addScaledVector(lft, -0.2);
      P.arms.R = { wrist: rest.lerp(up, u), hand: frameZY(UP.clone().addScaledVector(lft, wig).normalize(), fw.clone().negate()), fingers: HANDS.open };
      P.face = { ...P.face, mouth: { open: 0.1 * u, wide: 0.2, smile: 0.7, round: 0, press: 0, fv: 0, teeth: 0.3, tongue: 0 } };
      c.pose(P);
    }
  }

  // ---------------------------------------------------------------- words
  private words(cin: Cinema, f: StageFrame, fov: number) {
    const C = this.cards;
    const t = f.frameT;
    C.clear();
    const P = cin.portrait;
    const fit = P ? 0.56 : 1;
    C.place(cin.camera, CARD_D, fov);
    C.group.scale.multiplyScalar(fit);
    if (!this.curtain) {
      const sting = this.marks.sting?.t0 ?? 3.0;
      const out = 1 - ss(TITLE_OUT[0], TITLE_OUT[1], t);
      Cards.alpha(C.title, ss(TITLE_IN, TITLE_IN + 0.7, t) * out);
      // THE MUSICAL lands on the sting with a springy pop
      const u = Math.max(0, t - sting);
      const pop = u <= 0 ? 0 : 1 + 0.35 * Math.exp(-u * 9) * Math.sin(u * 30) - 0.35 * Math.exp(-u * 30);
      Cards.alpha(C.musical, (t >= sting ? 1 : 0) * out);
      C.musical.scale.setScalar(Math.max(0.01, pop));
      C.musical.position.y = -2.1;
      C.title.position.y = 0.35 + 0.25 * ss(sting - 0.05, sting + 0.25, t);
      // the camera sits at the city's first key during the title (hidden); keep the type sharp
      return;
    }
    const S = CURTAIN_SHOTS(this.marks);
    for (const b of S.bows) {
      const g = C.bows[b.card];
      const a = ss(b.t0 + 0.5, b.t0 + 1.1, t) * (1 - ss(b.t1 - 0.6, b.t1 - 0.1, t));
      Cards.alpha(g, a);
      g.position.y = (P ? -3.3 : -3.55) / fit;
    }
    // the roll: from below the frame to above it
    const [r0, r1] = S.rollAt;
    if (t > r0 && t < r1 + 0.5) {
      const u = (t - r0) / (r1 - r0);
      Cards.alpha(C.roll, 1);
      C.roll.position.y = (-5.6 + ((f.t - r0) / (r1 - r0)) * (C.rollH + 11.2)) / fit;
      void u;
    }
    const a = ss(S.actAt, S.actAt + 1.0, t);
    if (a > 0) {
      Cards.alpha(C.act, a);
      (this.plate.material as THREE.MeshBasicMaterial).opacity = a;
      this.plate.visible = true;
    }
  }
}

export function createLook(): Look {
  return new ExteriorLook();
}
