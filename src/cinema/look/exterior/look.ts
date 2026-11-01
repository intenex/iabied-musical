import * as THREE from 'three';
import type { Cinema, SubFrame } from '../../cinema.ts';
import type { Look, SceneInfo, StageFrame } from '../../../show/stage/look.ts';
import { createLook as createToyLook, openingCam } from '../toy/look.ts';
import { night } from '../toy/set-night.ts';
import { WRAPPED_MASTER } from '../toy/set.ts';
import { CAMERAS, ROOM, SOLIDS, WINDOW } from '../toy/set-layout.ts';
import { FACE } from '../toy/rig.ts';
import { STREET_Y } from '../toy/set-city.ts';
import { ToyCharacter, HANDS, frameZY } from '../toy/character.ts';
import { standPose, shoulderAt } from '../toy/poses.ts';
import { curveV3, minJerk } from '../../kit/motion.ts';
import { EX, MAX_PL, exMat } from './shade.ts';
import { buildWorld, lightWindows, winCenter, FACADE_Z, type World } from './world.ts';
import { buildRooms, type Room } from './rooms.ts';
import { Cards } from './cards.ts';
import { Handoff } from './handoff.ts';
import { OvertureShot, OV_FADE_IN, OV_LAND_EARLY, OV_MUSICAL_OUT, OV_MUSICAL_Y, OV_PULL_FROM_STING, OV_PULL_SAMPLES } from './overture.ts';
import { loadScene } from '../../../show/stage/scene-video.ts';
import type { RoomName } from './world.ts';

/**
 * THE EXTERIOR LOOK: the overture (book-00, r8: the fine print on the back of
 * Felix's offer letter, then a pull-back to the prologue's first frame, all in
 * the kitchen: overture.ts) and the curtain call (book-20, 7:02 a.m., outside
 * the kitchen window).
 * It wraps the toy look (the kitchen, its cast, acted from the Blocking) and
 * adds the street (world.ts), the story windows (rooms.ts) and the words
 * (cards.ts, copy.ts), then flies its own camera.
 *
 * Everything that moves is keyed to the medley's fragments (the timing JSON's
 * `medley` marks, tools/voice/medley.ts), so re-cutting the music keeps the
 * picture on it. Edit map: ./EDIT.md.
 */

// ════════════════════════════════════════════════════════════ tunables
// (the overture's are in overture.ts: it plays in the kitchen, from the back of the letter to the prologue's frame 0)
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
/** the scene the overture runs into: its first frame is the overture's last */
const PROLOGUE = 'book-01';
/** Mr. Okafor's and Ada's direct light outside (the set's sun is tuned for the kitchen) */
const OUTSIDE_DIRECT = 0.16;
const OUTSIDE_ENV = 0.35;
/** look-dev: &exwrap=0 leaves the kitchen on its own master in the overture (the before, for A/B checks) */
const NO_WRAP = typeof location !== 'undefined' && new URLSearchParams(location.search).get('exwrap') === '0';
/** look-dev: &exhandoff=0 leaves the overture's cast as its own staging has it at the cut (the before, for A/B checks) */
const NO_HANDOFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('exhandoff') === '0';

/**
 * the shutter's sub-frames per output frame (as the toy look's STROBE, toy/look.ts, for the kitchen's own scenes): the
 * frame is posed at PROBES moments across the shutter, and the fastest anything seen travels on screen sets n so that
 * neighbouring sub-frames land at most PX apart at the release's resolution (REF on the long side), from MIN to MAX. What
 * is followed: the whole image as the camera flies (a 5×5 grid at the city, the street or the kitchen behind each point),
 * the kitchen's cast when it shows, Mr. Okafor and Ada, the story rooms' figures, and the words. Four sub-frames strobed
 * the flight down into the kitchen (00 at 35.7 s, 8 px between them)
 */
const STROBE = { px: 2.5, ref: 1920, min: 4, max: 48, probes: 5, edge: 1.1, grid: 5, far: 300 };
/** `&toysamples=<n>` forces n (A/B); `&toystrobelog` keeps each frame's { n, px, pan } in globalThis.__toySamples */
const STROBE_FIXED = typeof location !== 'undefined' && new URLSearchParams(location.search).get('toysamples') ? Number(new URLSearchParams(location.search).get('toysamples')) : null;
const STROBE_LOG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('toystrobelog');
/** the kitchen and its furniture (set-layout SOLIDS), for the estimate once the camera is inside */
const ROOM_BOX = new THREE.Box3(new THREE.Vector3(ROOM.left, 0, ROOM.back), new THREE.Vector3(ROOM.right, ROOM.ceiling, ROOM.front));
const FURNITURE = SOLIDS.filter((o) => o.name !== 'freezer-swing').map((o) => new THREE.Box3(new THREE.Vector3(o.rect[0], o.y0, o.rect[1]), new THREE.Vector3(o.rect[2], o.y1, o.rect[3])));

type Key = { t: number; pos: [number, number, number]; tgt: [number, number, number]; fov: number; hold?: boolean };
type Marks = Record<string, { t0: number; t1: number }>;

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
  /** this output frame's sub-frames (STROBE: set by prepare, read after it) */
  private nSamples = STROBE.min;
  get samples() {
    return this.nSamples;
  }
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
  /** the overture's shot: the fine print on the letter's back and the pull-back to the prologue's frame 0 */
  private ov?: OvertureShot;
  /** the overture's cast settling into the prologue's frame 0 over its last moments (handoff.ts) */
  private handoff?: Handoff;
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
      this.handoff = new Handoff(pro, this.toy, this.toyGroup);
      await this.handoff.setup(cin);
    }
    await this.toy.setup(cin, scene, this.toyGroup);
    if (!this.curtain) {
      this.ov = new OvertureShot();
      await this.ov.setup(this.toyGroup);
      this.handoff!.tapAll();
    }
    this.world = buildWorld();
    this.worldGroup.add(this.world.root);
    // (the interaction QA's strobe kind measures the camera's travel at the same depths: toy/qa.ts setDepth)
    if (typeof window !== 'undefined') (window as unknown as { __strobeDepth?: (o: THREE.Vector3, d: THREE.Vector3) => number }).__strobeDepth = (o, d) => this.depthAlong(o, d);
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

  /** once per output frame, before its sub-frames: how many the shutter needs (STROBE) */
  prepare(cin: Cinema, f: StageFrame) {
    this.nSamples = STROBE_FIXED ?? this.strobe(cin, f);
    // (the overture's pull-back passes close by the letter, Felix's hand and his face, nearer than the strobe's probes look)
    if (!this.curtain && !STROBE_FIXED && f.frameT > this.pullAt() - 0.05 && f.frameT < this.scene.timing.duration) this.nSamples = Math.max(this.nSamples, OV_PULL_SAMPLES);
  }
  private strobe(cin: Cinema, f: StageFrame) {
    const half = (0.5 * (cin.shutter || 0.5)) / (cin.fps || 30);
    const aspect = cin.aspect;
    const probes: { cam: THREE.PerspectiveCamera; pts: THREE.Vector3[]; world: boolean }[] = [];
    for (let i = 0; i < STROBE.probes; i++) {
      const t = f.t - half + (2 * half * i) / (STROBE.probes - 1);
      this.frame(cin, { ...this.frameAt(f, t), frameT: f.frameT, shot: f.shot, sinceSwitch: f.sinceSwitch }, { t, frameT: f.frameT, k: -1, n: 0 });
      const c = new THREE.PerspectiveCamera(cin.lens.fov, aspect, 0.05, 400);
      c.position.copy(cin.camera.position);
      c.quaternion.copy(cin.camera.quaternion);
      c.updateMatrixWorld(true);
      probes.push({ cam: c, pts: this.strobePoints(), world: this.worldGroup.visible });
    }
    const W = aspect >= 1 ? STROBE.ref : STROBE.ref * aspect;
    const H = aspect >= 1 ? STROBE.ref / aspect : STROBE.ref;
    const cl = (x: number) => Math.max(-STROBE.edge, Math.min(STROBE.edge, x));
    const inFrame = (v: THREE.Vector3) => v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
    let worst = 0;
    const path = (ws: THREE.Vector3[]) => {
      const vs = ws.map((w, i) => w.clone().project(probes[i].cam));
      if (!vs.some(inFrame) || vs.some((v) => !(v.z < 1 && v.z > -1) || !Number.isFinite(v.x))) return 0;
      const ps = vs.map((v) => [((cl(v.x) + 1) / 2) * W, ((1 - cl(v.y)) / 2) * H]);
      // (its travel over the whole shutter at the rate of its fastest stretch)
      let L = 0;
      for (let i = 1; i < ps.length; i++) L = Math.max(L, Math.hypot(ps[i][0] - ps[i - 1][0], ps[i][1] - ps[i - 1][1]) * (ps.length - 1));
      worst = Math.max(worst, L);
      return L;
    };
    // the whole image: a grid over the middle probe's frame at what stands behind each point, carried with the world
    let pan = 0;
    const mid = probes[Math.floor(probes.length / 2)];
    if (mid.world) {
      const c = mid.cam;
      for (let gx = 0; gx < STROBE.grid; gx++)
        for (let gy = 0; gy < STROBE.grid; gy++) {
          const d = V(-1 + (2 * gx) / (STROBE.grid - 1), -1 + (2 * gy) / (STROBE.grid - 1), 0.5).unproject(c).sub(c.position).normalize();
          const w = c.position.clone().addScaledVector(d, this.depthAlong(c.position, d));
          pan = Math.max(pan, path(probes.map(() => w)));
        }
    }
    const n = Math.min(...probes.map((p) => p.pts.length));
    for (let i = 0; i < n; i++) path(probes.map((p) => p.pts[i]));
    const k = Math.min(STROBE.max, Math.max(STROBE.min, Math.ceil(worst / STROBE.px)));
    if (STROBE_LOG) ((globalThis as { __toySamples?: Record<string, { n: number; px: number; pan: number }> }).__toySamples ??= {})[f.frameT.toFixed(4)] = { n: k, px: worst, pan };
    return k;
  }
  /** a frame for another time in the same shot (the toy look's frameAtT) */
  private frameAt(f: StageFrame, t: number): StageFrame {
    const sc = f.scene;
    const cues: StageFrame['cues'] = {};
    for (const id of Object.keys(f.cues)) cues[id] = sc.director.actor(id, t);
    const sh = f.shot;
    return { ...f, t, frameT: t, state: sc.blocking.at(t), cues, clock: sc.clock0 + t / 3600, shot: { ...sh, u: sh.t1 > sh.t0 ? (t - sh.t0) / (sh.t1 - sh.t0) : 0 } };
  }
  /** how far along the ray (o, d) something stands: the street, a building's face, or (from inside it) the kitchen's far side */
  private depthAlong(o: THREE.Vector3, d: THREE.Vector3) {
    let best = STROBE.far;
    const slab = (b: THREE.Box3) => {
      let t0 = -Infinity;
      let t1 = Infinity;
      for (const k of ['x', 'y', 'z'] as const) {
        const inv = 1 / (d[k] || 1e-9);
        let a = (b.min[k] - o[k]) * inv;
        let c = (b.max[k] - o[k]) * inv;
        if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a);
        t1 = Math.min(t1, c);
      }
      return [t0, t1];
    };
    if (d.y < -1e-4) {
      const t = (STREET_Y - o.y) / d.y;
      if (t > 0) best = Math.min(best, t);
    }
    for (const b of this.world.boxes) {
      const [t0, t1] = slab(b);
      if (t0 <= t1 && t0 > 0.05) best = Math.min(best, t0);
    }
    // the kitchen, from inside it or looking into it (through the window's reveal, inside the building's own volume): its
    // far side or the furniture
    const [r0, r1] = slab(ROOM_BOX);
    if (r0 <= r1 && r1 > 0.05) {
      best = Math.min(best, r1);
      for (const b of FURNITURE) {
        const [t0, t1] = slab(b);
        if (t0 <= t1 && t0 > 0.05) best = Math.min(best, t0);
      }
    }
    return best;
  }
  /** what STROBE follows besides the image itself, in a fixed order, at the pose now (NaN where it isn't shown) */
  private strobePoints() {
    const out: THREE.Vector3[] = [];
    const off = () => V(NaN, NaN, NaN);
    // the kitchen's cast (the toy look's own list), while the kitchen shows
    const toyPts = (this.toy as unknown as { strobePoints?: () => THREE.Vector3[] }).strobePoints?.call(this.toy) ?? [];
    for (const p of toyPts) out.push(this.toyGroup.visible ? p : off());
    // Mr. Okafor and Ada
    for (const c of [this.okafor?.c, this.ada?.c]) {
      if (!c) continue;
      const show = this.worldGroup.visible && c.root.visible;
      c.headGroup.updateWorldMatrix(true, false);
      const M = c.headGroup.matrixWorld;
      const A = c.anchors;
      const F = FACE[c.id];
      const cr = F.cranium;
      const loc: [number, number, number][] = [
        [A.eyeL[0], A.eyeL[1], A.eyeL[2]], [-A.eyeL[0], A.eyeL[1], A.eyeL[2]], [A.browL[0], A.browL[1], A.browL[2]], [-A.browL[0], A.browL[1], A.browL[2]],
        [A.nose[0], A.nose[1], A.nose[2]], [A.mouth[0], A.mouth[1], A.mouth[2]], [F.ear.c[0], F.ear.c[1], F.ear.c[2]], [-F.ear.c[0], F.ear.c[1], F.ear.c[2]],
        [cr.c[0] + cr.r[0], cr.c[1], cr.c[2]], [cr.c[0] - cr.r[0], cr.c[1], cr.c[2]], [cr.c[0], cr.c[1] + cr.r[1], cr.c[2]],
      ];
      for (const l of loc) out.push(show ? V(l[0], l[1], l[2]).applyMatrix4(M) : off());
      for (const sd of ['L', 'R'] as const) {
        out.push(show ? c.jointWorld(`fore${sd}`) : off());
        const h = c.hands[sd];
        h.frame.updateWorldMatrix(true, false);
        for (const b of h.bones) out.push(show ? b.position.clone().applyMatrix4(h.frame.matrixWorld) : off());
      }
    }
    if (this.okafor) out.push(this.worldGroup.visible ? this.okafor.mug.getWorldPosition(V()) : off());
    // the story rooms' figures (each part's place)
    for (const r of Object.values(this.rooms)) {
      if (!r) continue;
      r.group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) out.push(this.worldGroup.visible && r.group.visible ? o.getWorldPosition(V()) : off());
      });
    }
    // the words: each card's corners
    const C = this.cards;
    for (const g of [C.title, C.musical, C.roll, C.act, ...Object.values(C.bows)]) {
      const b = new THREE.Box3().setFromObject(g);
      for (let i = 0; i < 8; i++) out.push(g.visible && !b.isEmpty() ? V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z) : off());
    }
    return out;
  }

  frame(cin: Cinema, f: StageFrame, sub: SubFrame) {
    if (!this.curtain) return this.overtureFrame(cin, f, sub);
    const P = cin.portrait;
    const cam = this.curtainCam(f, P);
    // the kitchen and its cast, acted from the Blocking (its camera is replaced below)
    this.toy.frame(cin, f, sub);
    // while the words are the picture (the credits), focus on the type and let the world go soft
    const dist = cam.pos.distanceTo(cam.target);
    const onType = this.typeFocus(f.frameT) ? 1 : 0;
    const focus = Math.exp(Math.log(dist) + onType * (Math.log(CARD_D) - Math.log(dist)));
    const inside = cam.pos.z > WINDOW.glassZ;
    cin.shot(cam.pos, cam.target, { fov: cam.fov, focus, aperture: inside ? 0.0024 : AP_EXT });
    this.light(cin, f, sub, inside);
    this.people(f.t);
    this.words(cin, f, cam.fov);
    // the interaction QA's debug camera (render/toy-qa.ts close-ups), when one is set
    window.__toyQA?.shot(cin);
  }

  /**
   * THE OVERTURE (overture.ts): the kitchen at the prologue's first moment, seen first through the fine print on the
   * back of Felix's letter, then from the prologue's own frame 0, where the camera lands on the scene's last frame
   */
  private overtureFrame(cin: Cinema, f: StageFrame, sub: SubFrame) {
    const P = cin.portrait;
    // the kitchen and its cast, acted from the Blocking, with the prologue's first frame as its master (no push): the
    // eye-line cheat and the cast's camera-space face light are the ones 01 opens on, so at the landing they already
    // turn and light as in 01's frame 0. Its own lens (focus, aperture) for that frame is where the pull-back lands.
    // (the prologue's frame 0, acted off screen once, first: handoff.ts)
    if (!NO_HANDOFF) this.handoff?.prime(cin);
    if (this.opening && !NO_WRAP) WRAPPED_MASTER.cam = (Pm) => {
      const c = this.landing(Pm);
      return { ...c, focus: c.pos.distanceTo(c.target) };
    };
    this.toy.frame(cin, { ...f, shot: { ...f.shot, push: 0 } }, sub);
    WRAPPED_MASTER.cam = null;
    const end = this.scene.timing.duration - OV_LAND_EARLY;
    // the cast settles into the prologue's frame 0 over the last moments, and the room stands as 01 opens on it, so the
    // cut doesn't jump; the camera lands on 01's own frame-0 lens
    // (01's openingCam() and the wrapped kitchen's own lens: at the cut the set matches 01's frame 0 to the pixel in both
    // aspects; 01's camera read back from the off-screen kitchen stood a hair off)
    const lens = { focus: cin.lens.focus, aperture: cin.lens.aperture };
    if (!NO_HANDOFF && this.handoff) {
      this.handoff.settle(cin, f.t, end);
      this.handoff.furniture(cin);
    }
    const cam = this.ov!.cam(f.t, P, cin.aspect, this.pullAt(), end, this.landing(P), lens);
    cin.shot(cam.pos, cam.target, { fov: cam.fov, roll: cam.roll, focus: cam.focus, aperture: cam.aperture });
    this.ov!.terms(f.t, end);
    // the whole of it is inside: the toy look's own light and grade, no street
    this.toyGroup.visible = true;
    this.worldGroup.visible = false;
    if (typeof window !== 'undefined' && new URLSearchParams(location.search).has('ovdebug'))
      (window as unknown as { __ovDebug?: unknown }).__ovDebug = { t: f.t, cam: { pos: cam.pos.toArray(), target: cam.target.toArray(), fov: cam.fov, roll: cam.roll, focus: cam.focus, aperture: cam.aperture }, land: { pos: this.landing(P).pos.toArray(), target: this.landing(P).target.toArray(), fov: this.landing(P).fov }, lens };
    this.ovWords(cin, f, cam.fov, cam.focus);
    window.__toyQA?.shot(cin);
  }

  /** the overture's pull-back from the page starts here (s): just after the bright run (THE MUSICAL) */
  private pullAt() {
    return (this.marks.sting?.t0 ?? this.scene.timing.duration - 5.0) + OV_PULL_FROM_STING;
  }

  private typeFocus(t: number) {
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
    this.toyGroup.visible = true;
    this.worldGroup.visible = true;
    // the final card: the page fades up over the morning
    const a = ss(CURTAIN_SHOTS(this.marks).actAt, CURTAIN_SHOTS(this.marks).actAt + 1.0, f.frameT);
    if (a >= 1) {
      this.toyGroup.visible = false;
      this.worldGroup.visible = false;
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
  // ---------------------------------------------------------------- the overture's words
  /**
   * the overture's words: the title is the fine print on the letter (overture.ts); THE MUSICAL lands under it on the
   * sting with a springy pop and goes as the camera pulls away. Up from black at the start (the veil, in front of the
   * world and behind the type)
   */
  private ovWords(cin: Cinema, f: StageFrame, fov: number, focus: number) {
    const C = this.cards;
    const t = f.frameT;
    C.clear();
    const P = cin.portrait;
    // (at the lens's focus, so the type is as sharp as the page it sits on)
    C.place(cin.camera, focus, fov);
    C.group.scale.multiplyScalar(P ? 0.56 : 1);
    const sting = this.marks.sting?.t0 ?? 5.6;
    const pull = this.pullAt();
    const out = 1 - ss(pull + OV_MUSICAL_OUT[0], pull + OV_MUSICAL_OUT[1], t);
    const u = Math.max(0, t - sting);
    const pop = u <= 0 ? 0 : 1 + 0.35 * Math.exp(-u * 9) * Math.sin(u * 30) - 0.35 * Math.exp(-u * 30);
    Cards.alpha(C.musical, (t >= sting ? 1 : 0) * out);
    C.musical.scale.setScalar(Math.max(0.01, pop));
    C.musical.position.y = (P ? OV_MUSICAL_Y.port : OV_MUSICAL_Y.land) / (P ? 0.56 : 1);
    const [v0, v1] = OV_FADE_IN;
    C.veil.visible = t < v1;
    (C.veil.material as THREE.MeshBasicMaterial).opacity = 1 - ss(v0, v1, t);
  }
}

export function createLook(): Look {
  return new ExteriorLook();
}
