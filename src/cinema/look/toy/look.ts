import * as THREE from 'three';
import type { Cinema, SubFrame } from '../../cinema.ts';
import type { Look, SceneInfo, StageFrame } from '../../../show/stage/look.ts';
import { frameShot, type CamPose } from '../../../show/stage/camera.ts';
import { ToyCharacter } from './character.ts';
import { Performer, EYE_CHEAT, approxHeadPure, type PerformCtx } from './perform.ts';
import { CAMERAS, MARK_POS, SEATS, TABLE, ROOM, PENDANT, WINDOW, PROP_REST } from './set-layout.ts';
import { vinyl } from './materials.ts';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import type { CharId } from './rig.ts';

/**
 * THE DESIGNER TOY LOOK for the book scenes (src/show/stage/look.ts is the contract): toy-set's
 * kitchen (set.ts KitchenSet) and the vinyl cast (character.ts), acted by perform.ts from the
 * Blocking and the Director, shot with camera.ts frameShot on the set's master wide.
 *
 * Per sub-frame: approximate heads → the camera (for the eye-line cheat) → pose the cast → the final
 * camera on the posed heads → props in hand → the set (lights, clock, props) → eye light, the
 * laptop's glow on skin → the grade. Everything that cuts is chosen from frameT (f.shot already is).
 */

const CAST: Record<string, CharId> = { JUNE: 'june', FELIX: 'felix', OKAFOR: 'okafor', ADA: 'ada' };
/** look-dev: &toycam=wide|window|kitchen|door|hall|reverse forces one of the set's cameras */
const DEBUG_CAM = typeof location !== 'undefined' && new URLSearchParams(location.search).has('toycamdebug');
const FORCE_CAM = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toycam') : null;
/** a head's height in world metres (camera.ts framings scale with it) */
const HEAD = 0.44;
/** the warm bounce off the lit table top into the faces (stylised fill, linear) */
const FILL = 0.55;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** what look.ts needs from the set (toy-set's KitchenSet, or the stub below) */
interface SetLike {
  root: THREE.Object3D;
  env: THREE.Texture;
  envLevel?: number;
  bulb: THREE.Vector3;
  hold(name: string, gripWorld: THREE.Matrix4 | null): void;
  chairSlide?(seat: string, m: number): void;
  update(f: StageFrame, sub: SubFrame): void;
  prop(name: string): { obj: THREE.Object3D; grip: THREE.Matrix4; grip2?: THREE.Matrix4 } | null;
  cameras(portrait: boolean): Record<string, CamPose>;
  screenGlow?(): { laptop: number; phone: number; laptopPos?: THREE.Vector3; phonePos?: THREE.Vector3 };
  grade?(g: Cinema['grade'], f: StageFrame): void;
}

class ToyLook implements Look {
  samples = 4;
  private set!: SetLike;
  private chars = new Map<string, ToyCharacter>();
  private perf!: Performer;
  private scene!: SceneInfo;

  async setup(cin: Cinema, scene: SceneInfo, group: THREE.Group) {
    this.scene = scene;
    const r = cin.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.VSMShadowMap;
    const mod = (await import('./set.ts')) as unknown as { KitchenSet?: { create(cin: Cinema): Promise<SetLike> } };
    this.set = mod.KitchenSet ? await mod.KitchenSet.create(cin) : stubSet(cin);
    group.add(this.set.root);
    const ids = scene.cast.filter((id) => CAST[id]);
    const list = await Promise.all(ids.map((id) => ToyCharacter.create(CAST[id], this.set.env)));
    ids.forEach((id, i) => {
      this.chars.set(id, list[i]);
      group.add(list[i].root);
    });
    this.perf = new Performer(scene, this.chars);
    fixGrips(this.set);
  }

  frame(cin: Cinema, f: StageFrame, sub: SubFrame) {
    const P = cin.portrait;
    const cams = this.set.cameras(P);
    const wide = cams.wide;
    // 1. the camera on approximate heads (where the Blocking puts everyone), for the eye-line cheat
    const approx: Record<string, THREE.Vector3> = {};
    for (const id of this.chars.keys()) {
      const st = f.state.actors[id];
      if (!st || !(st.present || st.u < 1)) continue;
      const seated = st.posture === 'sit' && (st.to === 'chair-june' || st.to === 'chair-felix');
      const m = seated ? { x: SEATS[st.to as 'chair-june'].hip[0], z: SEATS[st.to as 'chair-june'].hip[2] } : MARK_POS[st.to] ?? MARK_POS.table;
      approx[id] = V(m.x, seated ? 1.12 : 1.45, m.z);
    }
    const heads0 = Object.keys(approx).length ? approx : { X: V(0, 1.2, 0) };
    const cam0 = frameShot(f.shot, heads0, { wide: this.chooseWide(f, cams, P, cin.aspect), portrait: P, scale: HEAD, t: f.t });
    const single = f.shot.kind === 'single' || f.shot.kind === 'close' || f.shot.kind === 'ots';
    const ctx: PerformCtx = {
      cam: cam0.pos,
      cheat: single ? 0.12 : EYE_CHEAT,
      target: () => null,
      grip: (name, second) => {
        const p = this.set.prop(name);
        if (!p) return null;
        return (second ? p.grip2 : p.grip) ?? p.grip;
      },
    };
    // 2. act
    const holds = this.perf.pose(f, ctx);
    // 3. the camera on the posed heads
    const heads: Record<string, THREE.Vector3> = {};
    for (const [id, c] of this.chars) if (c.root.visible) heads[id] = c.headWorld();
    const base = this.chooseWide(f, cams, P, cin.aspect);
    let cam = FORCE_CAM && cams[FORCE_CAM] ? cams[FORCE_CAM] : frameShot(f.shot, Object.keys(heads).length ? heads : heads0, { wide: base, portrait: P, scale: HEAD, t: f.t });
    if (!FORCE_CAM && f.shot.kind === 'ots') cam = this.otsCam(f, heads, base, P, cin.aspect) ?? cam;
    if (!FORCE_CAM) keepInRoom(cam);
    if (DEBUG_CAM && sub.k === 0) for (const [id, c] of this.chars) console.warn(`[toy-cam] t ${f.t.toFixed(2)} ${id} real ${c.headWorld().toArray().map((x) => x.toFixed(2))} approx ${this.perf.approxHeadAt(id, f.t)?.toArray().map((x) => x.toFixed(2))}`);
    const close = f.shot.kind === 'close';
    cin.shot(cam.pos, cam.target, { fov: cam.fov, focus: cam.focus, aperture: close ? 0.0042 : single ? 0.0036 : 0.0024 });
    // 4. props in hand, chairs, then the set
    // every prop is released unless a hand has it this sub-frame (holds are per frame, never sticky)
    const byProp = new Map(holds.map((h) => [h.prop, h.grip] as const));
    for (const name of Object.keys(PROP_REST)) this.set.hold(name, byProp.get(name) ?? null);
    for (const seat of ['chair-june', 'chair-felix']) this.set.chairSlide?.(seat, this.chairOut(f, seat));
    this.set.update(f, sub);
    // 5. light the eyes and the skin glow
    this.lightCast(cin, f);
    for (const c of this.chars.values()) c.setEnvLevel(this.set.envLevel ?? 1);
    // 6. grade
    cin.scene.background = new THREE.Color(0x05070b);
    const G = cin.grade;
    G.exposure = 0.95;
    G.bloom = 0.11;
    G.bloomRadius = 0.75;
    G.halation = 0.1;
    G.vignette = 0.28;
    G.aberration = 0.1;
    G.grain = 0.02;
    G.contrast = 1.04;
    G.saturation = 1.04;
    G.lift = [0.004, 0.005, 0.009];
    this.set.grade?.(G, f);
  }

  private wideCache = new Map<string, CamPose>();
  /** the master for this shot (see pickWide), chosen once per shot */
  private chooseWide(f: StageFrame, cams: Record<string, CamPose>, P: boolean, aspect: number): CamPose {
    const key = `${f.shot.t0}|${P}`;
    const hit = this.wideCache.get(key);
    if (hit) return hit;
    const best = pickWide(this.scene, f.shot, cams, aspect);
    this.wideCache.set(key, best);
    return best;
  }

  /**
   * an over-the-shoulder: the camera beside the other's shoulder and swung off the eye-line until the
   * foreground head is a soft sliver at the frame's edge (its centre at ~94% of the half-width)
   */
  private otsCam(f: StageFrame, heads: Record<string, THREE.Vector3>, wide: CamPose, P: boolean, aspect: number): CamPose | null {
    const a = f.shot.subject ? heads[f.shot.subject] : undefined;
    const b = f.shot.other ? heads[f.shot.other] : undefined;
    if (!a || !b) return null;
    const ab = b.clone().sub(a).setY(0);
    const dist = ab.length();
    const toB = ab.clone().normalize();
    const side = sideOf(a, b, wide.pos);
    const fov = P ? 40 : 30;
    let best: CamPose | null = null;
    let bestErr = 1e9;
    const tanH = Math.tan((fov * Math.PI) / 360);
    for (const D of [dist + 0.8, dist + 1.15, dist + 1.5])
      for (let th = 0.12; th <= 1.2; th += 0.02) {
        const dir = toB.clone().multiplyScalar(Math.cos(th)).addScaledVector(side, Math.sin(th));
        const pos = a.clone().addScaledVector(dir, D).add(V(0, 0.1, 0));
        const target = a.clone().add(V(0, -0.06, 0)).addScaledVector(side.clone().negate(), P ? 0 : 0.12);
        const cam = new THREE.PerspectiveCamera(fov, aspect, 0.05, 100);
        cam.position.copy(pos);
        cam.lookAt(target);
        cam.updateMatrixWorld(true);
        const v = b.clone().project(cam);
        if (v.z > 1) continue;
        // the foreground head: centre near the frame edge, and small (a soft sliver, ≤ ~20% of the frame)
        const rb = 0.22 / Math.max(0.2, b.distanceTo(pos)) / tanH / aspect;
        const err = Math.abs(Math.abs(v.x) - 0.96) + Math.max(0, rb - 0.22) * 3 + 0.02 * (D - dist);
        if (err < bestErr) {
          bestErr = err;
          best = { pos, target, fov, focus: pos.distanceTo(a) };
        }
      }
    if (best) {
      const push = f.shot.push * Math.min(1, f.shot.u);
      best.pos.lerp(best.target, 0.1 * push);
      best.focus = best.pos.distanceTo(a);
    }
    return best;
  }

  /** a chair slides back while its sitter stands up or sits down, then tucks in */
  private chairOut(f: StageFrame, seat: string) {
    for (const st of Object.values(f.state.actors)) {
      if (st.to !== seat && st.from !== seat) continue;
      if (st.postureU < 1) return 0.12 * Math.sin(Math.PI * st.postureU);
      if (st.posture === 'stand' && st.to === seat) return 0.1;
    }
    return 0;
  }

  private lightCast(cin: Cinema, f: StageFrame) {
    const cam = cin.camera;
    cam.updateMatrixWorld(true);
    const viewQ = cam.quaternion.clone().invert();
    const glow = this.set.screenGlow?.() ?? { laptop: f.state.props.laptop?.value === 'on' ? 1 : 0, phone: 0 };
    const lapPos = glow.laptopPos ?? V(PROP_REST.laptop.pos[0], TABLE.top + 0.12, PROP_REST.laptop.pos[2]);
    const lampOn = f.state.props.lamp?.value !== 'off';
    for (const [id, c] of this.chars) {
      if (!c.root.visible) continue;
      const eye = c.eyeWorld();
      const toView = (w: THREE.Vector3) => w.clone().applyQuaternion(viewQ).normalize();
      const key = toView(this.set.bulb.clone().sub(eye));
      const win = toView(V(WINDOW.cx, 1.6, ROOM.back).sub(eye));
      const blue = toView(lapPos.clone().sub(eye));
      const camDir = V(0, 0, 1);
      const catch1 = key.clone().multiplyScalar(0.45).add(camDir.clone().multiplyScalar(0.55)).add(V(-0.08, 0.12, 0)).normalize();
      const nearLaptop = id === 'JUNE' ? glow.laptop : glow.laptop * Math.max(0, 1 - eye.distanceTo(lapPos) / 1.2);
      c.lightEyes({
        key: { dir: key, col: new THREE.Color(1.05, 0.78, 0.52).multiplyScalar(lampOn ? 1 : 0.15) },
        fill: { dir: win, col: new THREE.Color(0.08, 0.11, 0.2) },
        blue: { dir: blue, col: new THREE.Color(0.1, 0.22, 0.75).multiplyScalar(nearLaptop) },
        amb: new THREE.Color(0.05, 0.045, 0.05),
        catch1,
        catch2: V(0.22, -0.16, 1).normalize(),
        catchBlue: blue.clone().multiplyScalar(0.6).add(camDir.clone().multiplyScalar(0.4)).normalize(),
        catchBlueAmt: nearLaptop * 1.2,
      });
      c.setGlow(nearLaptop > 0.02 ? blue : null, new THREE.Color(0.04, 0.36, 1.8).multiplyScalar(nearLaptop));
      // the table top, lit by the pendant, bounces warm light up into the faces round it (fades with distance)
      const tableP = V(eye.x * 0.4, TABLE.top, eye.z * 0.4 + 0.15);
      const near = Math.max(0, 1 - Math.hypot(eye.x, eye.z) / 2.2);
      c.setFill(toView(tableP.sub(eye)), new THREE.Color(1.0, 0.72, 0.48).multiplyScalar(FILL * near * (lampOn ? 1 : 0.1)));
    }
  }
}

/**
 * the master for a shot: the set's wide, unless from it one head hides another (or someone leaves the
 * frame) at some point in the shot; then the best of the set's other cameras or of generated angles on
 * the master's side. Sampled across the shot from the Blocking alone (approxHeadPure), so it is a pure
 * function of the scene and the shot, and never changes mid-shot.
 */
export function pickWide(scene: SceneInfo, shot: { kind: string; t0: number; t1: number }, cams: Record<string, CamPose>, aspect: number): CamPose {
  const ids = scene.cast.filter((id) => CAST[id]);
  const samples: THREE.Vector3[][] = [];
  const t0 = shot.t0, t1 = Math.min(shot.t1, t0 + 12);
  const n = Math.max(6, Math.min(48, Math.ceil((t1 - t0) / 0.25)));
  for (let k = 0; k < n; k++) {
    const t = t0 + ((t1 - t0) * (k + 0.5)) / n;
    samples.push(ids.map((id) => approxHeadPure(scene, id, t)).filter((h): h is THREE.Vector3 => !!h));
  }
  const score = (c: CamPose) => {
    const cam = new THREE.PerspectiveCamera(c.fov, aspect, 0.05, 100);
    cam.position.copy(c.pos);
    cam.lookAt(c.target);
    cam.updateMatrixWorld(true);
    let bad = 0;
    for (const hs of samples) {
      const pr = hs.map((h) => {
        const v = h.clone().project(cam);
        const r = (0.25 / Math.max(0.3, h.distanceTo(c.pos))) / Math.tan((c.fov * Math.PI) / 360);
        return { x: v.x, y: v.y, r, z: v.z };
      });
      for (const p of pr) if (Math.abs(p.x) > 0.92 || p.y > 0.92 || p.y < -0.6 || p.z > 1) bad += 1;
      for (let i = 0; i < pr.length; i++)
        for (let j = i + 1; j < pr.length; j++) {
          const d = Math.hypot((pr[i].x - pr[j].x) * aspect, pr[i].y - pr[j].y);
          const need = (pr[i].r + pr[j].r) * 1.15;
          if (d < need) bad += 1 + (need - d) / need;
        }
    }
    return bad;
  };
  let best = cams.wide;
  if (shot.kind !== 'establish' && shot.kind !== 'wide') return best;
  let bs = score(cams.wide) - 0.5; // the master wins ties
  if (bs <= -0.5) return best;
  const cands: (CamPose & { _pen?: number })[] = Object.entries(cams)
    .filter(([name]) => name !== 'wide' && !(name === 'hall' && !ids.includes('ADA')))
    .map(([, c]) => c);
  const all = samples.flat();
  if (all.length) {
    const cen = all.reduce((a, h) => a.add(h), V()).multiplyScalar(1 / all.length);
    const mdir = cams.wide.pos.clone().sub(cams.wide.target).setY(0).normalize();
    for (let az = -1.6; az <= 1.6001; az += 0.2)
      for (const hy of [1.3, 1.55, 1.8]) {
        const dir = mdir.clone().applyAxisAngle(V(0, 1, 0), az);
        const pos = cen.clone().addScaledVector(dir, 3.2).setY(hy);
        pos.x = Math.max(ROOM.left + 0.2, Math.min(ROOM.right - 0.2, pos.x));
        pos.z = Math.max(ROOM.back + 0.25, Math.min(ROOM.front - 0.1, pos.z));
        const target = cen.clone().add(V(0, -0.2, 0));
        const cam = new THREE.PerspectiveCamera(50, aspect, 0.05, 100);
        cam.position.copy(pos);
        cam.lookAt(target);
        cam.updateMatrixWorld(true);
        const inv = cam.matrixWorldInverse;
        let need = 0;
        for (const h of all) {
          const v = h.clone().applyMatrix4(inv);
          if (v.z > -0.3) {
            need = 99;
            break;
          }
          need = Math.max(need, (Math.abs(v.x / v.z) / aspect + 0.12) / 0.85, (Math.abs(v.y / v.z) + 0.12) / 0.85);
        }
        if (need > 5) continue;
        const fov = Math.max(30, Math.min(58, (Math.atan(need) * 360) / Math.PI));
        cands.push({ pos, target, fov, focus: pos.distanceTo(target), _pen: 0.3 * Math.abs(az) + 0.6 * Math.abs(hy - 1.5) + 0.01 * Math.abs(fov - cams.wide.fov) });
      }
  }
  for (const c of cands) {
    const sc = score(c) + (c._pen ?? 0);
    if (sc < bs) {
      bs = sc;
      best = c;
    }
  }
  return { pos: best.pos.clone(), target: best.target.clone(), fov: best.fov, focus: best.focus };
}

/** the set's camera menu from the layout (what KitchenSet.cameras returns), as CamPoses */
export function layoutCams(portrait: boolean): Record<string, CamPose> {
  const out: Record<string, CamPose> = {};
  for (const [k, v] of Object.entries(CAMERAS)) {
    const c = (v as Record<'land' | 'port', { pos: [number, number, number]; target: [number, number, number]; fov: number; focus: number }>)[portrait ? 'port' : 'land'];
    out[k] = { pos: V(...c.pos), target: V(...c.target), fov: c.fov, focus: c.focus };
  }
  return out;
}

/**
 * the camera of a scene's first frame (t = 0), exactly as this look places it: for a look that cuts or
 * pushes in to the scene's opening (the overture lands on the prologue's establishing shot)
 */
export function openingCam(scene: SceneInfo, portrait: boolean, aspect: number): CamPose {
  const shot = { ...scene.director.shot(0), u: 0 };
  const wide = pickWide(scene, shot, layoutCams(portrait), aspect);
  const heads: Record<string, THREE.Vector3> = {};
  for (const id of scene.cast) {
    const h = approxHeadPure(scene, id, 0);
    if (h) heads[id] = h;
  }
  const cam = frameShot(shot, Object.keys(heads).length ? heads : { X: V(0, 1.2, 0) }, { wide, portrait, scale: HEAD, t: 0 });
  keepInRoom(cam);
  return cam;
}

/** unit vector perpendicular to a→b (horizontal), on the side `ref` is */
function sideOf(a: THREE.Vector3, b: THREE.Vector3, ref: THREE.Vector3) {
  const ab = b.clone().sub(a).setY(0);
  const n = V(-ab.z, 0, ab.x).normalize();
  if (ref.clone().sub(a.clone().add(b).multiplyScalar(0.5)).dot(n) < 0) n.negate();
  return n;
}

/**
 * the box's grips, thumbs up: the right hand on the box's +X side, the left on its −X side, the fingers
 * along −Z (the box's front faces its carrier). The set's defaults pointed the thumbs down, which carried
 * the box upside down.
 */
function fixGrips(set: SetLike) {
  const box = set.prop('box');
  if (!box) return;
  const frame = (y: THREE.Vector3, zApprox: THREE.Vector3, o: THREE.Vector3) => {
    const Y = y.clone().normalize();
    const Z = zApprox.clone().addScaledVector(Y, -zApprox.dot(Y)).normalize();
    const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
    return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(o);
  };
  const oR = new THREE.Vector3().setFromMatrixPosition(box.grip);
  box.grip.copy(frame(V(1, 0, 0), V(0, -0.35, -1), oR));
  if (box.grip2) {
    const oL = new THREE.Vector3().setFromMatrixPosition(box.grip2);
    box.grip2.copy(frame(V(-1, 0, 0), V(0, -0.35, -1), oL));
  }
}

/**
 * a camera never stands outside the room's walls (it would see their backs): pull it in along its line
 * of sight to the target and widen the lens so the framing holds
 */
function keepInRoom(c: CamPose) {
  const m = 0.14;
  const lo = V(ROOM.left + m, 0.25, ROOM.back + m);
  const hi = V(ROOM.right - m, ROOM.ceiling - 0.12, ROOM.front + 1.5);
  const d = c.pos.clone().sub(c.target);
  const L = d.length();
  let k = 1;
  for (const ax of ['x', 'y', 'z'] as const) {
    const p = c.pos[ax];
    const tv = c.target[ax];
    if (p < lo[ax] && tv !== p) k = Math.min(k, (lo[ax] - tv) / (p - tv));
    if (p > hi[ax] && tv !== p) k = Math.min(k, (hi[ax] - tv) / (p - tv));
  }
  if (k >= 1 || k <= 0.05) return;
  c.pos.copy(c.target).addScaledVector(d, k);
  const half = (c.fov * Math.PI) / 360;
  c.fov = Math.min(80, (Math.atan(Math.tan(half) / k) * 360) / Math.PI);
  c.focus = L * k;
}

// ------------------------------------------------------------------ a stand-in room until toy-set's KitchenSet lands
function stubSet(cin: Cinema): SetLike {
  RectAreaLightUniformsLib.init();
  const pm = new THREE.PMREMGenerator(cin.renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.BoxGeometry(6, 3, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.045, 0.05), side: THREE.BackSide })));
  const lampDisc = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.6, 1.8) }));
  lampDisc.position.set(0, 1.4, 0);
  lampDisc.rotation.x = Math.PI / 2;
  envScene.add(lampDisc);
  const env = pm.fromScene(envScene, 0.03).texture;
  pm.dispose();
  const root = new THREE.Group();
  const V2 = (o: Parameters<typeof vinyl>[0]) => vinyl({ env, envI: 0.3, ...o });
  const add = (g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number], r: [number, number, number] = [0, 0, 0], parent: THREE.Object3D = root) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(...p);
    mesh.rotation.set(...r);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  add(new THREE.PlaneGeometry(10, 10), V2({ color: 0x9a7a5a, rough: 0.7 }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  const wallM = V2({ color: 0x4f6474, rough: 0.9 });
  add(new THREE.PlaneGeometry(10, ROOM.ceiling), wallM, [0, ROOM.ceiling / 2, ROOM.back]);
  add(new THREE.PlaneGeometry(10, ROOM.ceiling), wallM, [ROOM.left, ROOM.ceiling / 2, 0], [0, Math.PI / 2, 0]);
  add(new THREE.PlaneGeometry(10, ROOM.ceiling), wallM, [ROOM.right, ROOM.ceiling / 2, 0], [0, -Math.PI / 2, 0]);
  add(new THREE.PlaneGeometry(WINDOW.x1 - WINDOW.x0, WINDOW.y1 - WINDOW.y0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.12, 0.3) }), [WINDOW.cx, (WINDOW.y0 + WINDOW.y1) / 2, ROOM.back + 0.01]);
  const wood = V2({ color: 0xc9a27a, rough: 0.5, coat: 0.3 });
  add(new THREE.BoxGeometry(TABLE.w, TABLE.thick, TABLE.d), wood, [0, TABLE.top - TABLE.thick / 2, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.02, 0.016, TABLE.top - TABLE.thick, 12), wood, [sx * (TABLE.w / 2 - 0.07), (TABLE.top - TABLE.thick) / 2, sz * (TABLE.d / 2 - 0.07)]);
  const chairs: Record<string, THREE.Group> = {};
  const chairM = V2({ color: 0xd3a24a, rough: 0.55, coat: 0.25 });
  for (const [k, s] of Object.entries(SEATS)) {
    const ch = new THREE.Group();
    ch.position.set(s.chair.x, 0, s.chair.z);
    ch.rotation.y = s.chair.yaw;
    add(new THREE.BoxGeometry(0.44, 0.035, 0.42), chairM, [0, 0.4 - 0.0175, 0], [0, 0, 0], ch);
    add(new THREE.BoxGeometry(0.44, 0.2, 0.03), chairM, [0, 0.72, -0.21], [0, 0, 0], ch);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.012, 0.01, 0.38, 8), V2({ color: 0x1b1d22 }), [sx * 0.19, 0.19, sz * 0.18], [0, 0, 0], ch);
    root.add(ch);
    chairs[k] = ch;
  }
  const bulb = V(PENDANT.x, PENDANT.bulbY, PENDANT.z);
  const shade = add(new THREE.SphereGeometry(PENDANT.shadeR, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), V2({ color: 0xe0a43a, side: THREE.DoubleSide }), [0, PENDANT.rimY, 0]);
  shade.castShadow = false;
  const lamp = new THREE.SpotLight(0xffc78f, 9, 7, 1.0, 0.7, 2);
  lamp.position.copy(bulb);
  lamp.target.position.set(0.09, TABLE.top, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.02;
  lamp.shadow.radius = 4;
  root.add(lamp, lamp.target);
  const moon = new THREE.DirectionalLight(0x8fa9ff, 0.7);
  moon.position.set(-0.8, 2, -3);
  const front = new THREE.RectAreaLight(0xffe2c8, 1.2, 2.4, 1.2);
  front.position.set(0, 1.4, 2.6);
  front.lookAt(0, 1.0, 0);
  root.add(moon, front, new THREE.HemisphereLight(0x5a6a9a, 0x4a3a2e, 0.45));
  // props (simple stand-ins), grips at their origins
  const props: Record<string, { obj: THREE.Object3D; grip: THREE.Matrix4; grip2?: THREE.Matrix4 }> = {};
  const mkProp = (name: string, g: THREE.BufferGeometry, color: number, grip: THREE.Matrix4, grip2?: THREE.Matrix4) => {
    const m = new THREE.Mesh(g, V2({ color, rough: 0.6 }));
    m.castShadow = true;
    const o = new THREE.Group();
    o.add(m);
    root.add(o);
    props[name] = { obj: o, grip, grip2 };
  };
  const box = new THREE.BoxGeometry(0.34, 0.2, 0.25);
  box.translate(0, 0.1, 0);
  mkProp('box', box, 0xc49a6c, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0.17, 0.1, 0), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-0.17, 0.1, 0));
  const letter = new THREE.BoxGeometry(0.16, 0.002, 0.22);
  mkProp('letter', letter, 0xfbf8f1, new THREE.Matrix4());
  const glass = new THREE.CylinderGeometry(0.04, 0.035, 0.12, 24);
  glass.translate(0, 0.06, 0);
  mkProp('glass', glass, 0xbfd8e8, new THREE.Matrix4().setPosition(0, 0.06, 0));
  const held = new Map<string, THREE.Matrix4 | null>();
  const dropped = new Map<string, string>();
  return {
    root,
    env,
    bulb,
    hold(name, g) {
      held.set(name, g);
    },
    chairSlide(seat, m) {
      const s = SEATS[seat as 'chair-june'];
      const ch = chairs[seat];
      if (s && ch) ch.position.set(s.chair.x - Math.sin(s.chair.yaw) * m, 0, s.chair.z - Math.cos(s.chair.yaw) * m);
    },
    update(f) {
      for (const [name, p] of Object.entries(props)) {
        const g = held.get(name);
        const anyoneHolds = Object.values(f.state.actors).some((a) => a.hold.L === name || a.hold.R === name);
        if (g) {
          const m = g.clone().multiply(p.grip.clone().invert());
          m.decompose(p.obj.position, p.obj.quaternion, p.obj.scale);
          p.obj.visible = true;
        } else {
          const r = (PROP_REST as Record<string, { pos: [number, number, number]; yaw: number }>)[name];
          p.obj.visible = !!r && !anyoneHolds;
          if (r) {
            p.obj.position.set(...r.pos);
            p.obj.rotation.set(0, r.yaw, 0);
          }
        }
      }
      void dropped;
    },
    prop: (name) => props[name] ?? null,
    cameras(portrait) {
      const out: Record<string, CamPose> = {};
      for (const [k, v] of Object.entries(CAMERAS)) {
        const c = (v as Record<'land' | 'port', { pos: [number, number, number]; target: [number, number, number]; fov: number; focus: number }>)[portrait ? 'port' : 'land'];
        out[k] = { pos: V(...c.pos), target: V(...c.target), fov: c.fov, focus: c.focus };
      }
      return out;
    },
  };
}

export function createLook(): Look {
  return new ToyLook();
}
