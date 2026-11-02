import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Sculpt, meshSculpt, ellipsoid, chain, cone, sphere, vnoise3, type V3 } from '../../../heroes/pieces-sculpt.ts';
import { IC } from '../palette.ts';
import { candy, chrome, satin, labelTexture, fitFont, CF, applyStudioEnv } from '../../../heroes/ic-studio.ts';

/**
 * VERSE 2 shots G–H (builder C): "Trained us all for babies, so we / Found a
 * way to have the fun and skip the babies, see?" The stork (a white stork:
 * white body and neck, black flight feathers, a long orange-red bill and
 * legs) flies in with a bundle in its bill, reaches a pastel front door with
 * a NO DELIVERIES sign and the calendar pill pack hung beside it, shrugs its
 * wings, and flies off. Tasteful: a door, a sign, a pill pack, a shrug.
 *
 * Units: metres. The stork is sculpted in the gliding pose: body along -x
 * (head at -x), wings out along ±z; flap() bends the wings, shrug() lifts the
 * shoulders. Origin: the body's centre.
 *   const st = new Stork(env); await st.ready
 *   st.pose({ pos, yaw, flap: phase (radians), spread: 0 folded .. 1 open, shrug: 0..1, bundle: true })
 *   new FrontDoor(env, { sign, sub }) → a little door on a stoop; await door.ready
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- the stork
function storkMat(env: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.6, sheen: 0.7, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.5, envMap: env, envMapIntensity: 0.5 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying vec3 vObj; varying float vAO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vAO = ao;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying float vAO;').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       // white plumage with a soft feather grain
       float g = fract(sin(dot(floor(vObj*vec3(260.0, 260.0, 90.0)), vec3(12.9898, 78.233, 37.719)))*43758.5453);
       diffuseColor.rgb = vec3(0.93, 0.92, 0.9) * (0.92 + 0.08*g) * mix(0.55, 1.0, vAO);`,
    );
  };
  return m;
}

/** a wing (one side): white coverts, black flight feathers (primaries splayed at the tip, like a stork's) */
function wingGeometry(side: 1 | -1) {
  const g = new THREE.Group();
  return g;
}

export class Stork {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  private body = new THREE.Group();
  private wings: { root: THREE.Group; mid: THREE.Group; side: number }[] = [];
  private bundle = new THREE.Group();
  constructor(env: THREE.Texture) {
    this.group.add(this.body);
    const white = storkMat(env);
    const black = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.45, sheen: 0.4, sheenColor: new THREE.Color(0x4466aa), envMap: env, envMapIntensity: 0.4, side: THREE.DoubleSide });
    const orange = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#E8452A'), roughness: 0.3, clearcoat: 0.6, envMap: env, envMapIntensity: 0.6 });
    // wings: built feather by feather. A white stork's wing is white along the front (the coverts)
    // and black along the whole trailing half (the flight feathers), the black primaries splayed
    // like fingers at the tip.
    const feather = (w: number, L: number) => {
      const sh = new THREE.Shape();
      sh.moveTo(-w / 2, 0);
      sh.lineTo(-w / 2, L - w / 2);
      sh.absarc(0, L - w / 2, w / 2, Math.PI, 0, true);
      sh.lineTo(w / 2, 0);
      sh.lineTo(-w / 2, 0);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0015, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0016, bevelSegments: 2, curveSegments: 6 });
      // a slight cup across the vane and a droop toward the tip
      const pa = g.getAttribute('position');
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i);
        const y = pa.getY(i);
        pa.setZ(i, pa.getZ(i) - 0.6 * x * x - 0.03 * (y / L) * (y / L) * L);
      }
      g.computeVertexNormals();
      // lay it in the wing plane (x = chord, z = span): the feather points +x (backward)
      g.rotateX(-Math.PI / 2);
      g.rotateY(-Math.PI / 2);
      return g;
    };
    const fw = new THREE.MeshPhysicalMaterial({ color: 0xf2f0ec, roughness: 0.62, sheen: 0.6, sheenColor: new THREE.Color(0xffffff), envMap: env, envMapIntensity: 0.5, side: THREE.DoubleSide });
    for (const side of [-1, 1] as const) {
      const root = new THREE.Group();
      root.position.set(-0.03, 0.05, side * 0.06);
      const mid = new THREE.Group();
      mid.position.set(0.0, 0, side * 0.4);
      root.add(mid);
      // the arm: a slim white leading edge
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.38, 4, 10), fw);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(-0.02, 0.004, side * 0.2);
      root.add(arm);
      const hand = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.18, 4, 10), fw);
      hand.rotation.x = Math.PI / 2;
      hand.position.set(-0.02, 0.004, side * 0.09);
      mid.add(hand);
      // inner wing: two rows of white coverts over a row of long black secondaries
      for (let k = 0; k < 11; k++) {
        const z = side * (0.02 + k * 0.036);
        const sec = new THREE.Mesh(feather(0.05, 0.24), black);
        sec.position.set(0.02, -0.004, z);
        sec.rotation.y = side * -0.04;
        root.add(sec);
        const cov = new THREE.Mesh(feather(0.05, 0.12), fw);
        cov.position.set(-0.03, 0.002, z + side * 0.01);
        root.add(cov);
        const cov2 = new THREE.Mesh(feather(0.04, 0.08), fw);
        cov2.position.set(-0.04, 0.006, z - side * 0.008);
        root.add(cov2);
        const cov3 = new THREE.Mesh(feather(0.034, 0.05), fw);
        cov3.position.set(-0.045, 0.009, z + side * 0.006);
        root.add(cov3);
      }
      // outer wing: white coverts, then 8 black primaries splayed at the tip
      for (let k = 0; k < 5; k++) {
        const cov = new THREE.Mesh(feather(0.045, 0.1), fw);
        cov.position.set(-0.03, 0.004, side * (0.02 + k * 0.035));
        mid.add(cov);
      }
      for (let k = 0; k < 8; k++) {
        const L = 0.32 - Math.abs(k - 5) * 0.03;
        const f = new THREE.Mesh(feather(0.045, L), black);
        // the primaries fan from the wrist: rear ones point back, the outermost point out along the span
        const a = -0.15 + k * 0.2;
        f.position.set(0.0, -0.003 - k * 0.0008, side * (0.06 + k * 0.022));
        f.rotation.y = side * -a;
        mid.add(f);
      }
      this.wings.push({ root, mid, side });
      this.body.add(root);
    }
    this.bundle.add(makeBundle(env));
    this.body.add(this.bundle);
    this.ready = (async () => {
      const S = new Sculpt();
      // body (a long egg), the neck stretched forward (storks fly with the neck extended), the head
      S.add(ellipsoid([0, 0, 0], [0.22, 0.11, 0.105]), 0, 0.03);
      S.add(ellipsoid([-0.13, -0.015, 0], [0.11, 0.1, 0.095]), 0, 0.05);
      S.add(chain([[-0.18, 0.03, 0], [-0.27, 0.05, 0], [-0.36, 0.06, 0], [-0.43, 0.066, 0]], [0.058, 0.04, 0.032, 0.03], 0.02), 0, 0.035);
      S.add(ellipsoid([-0.46, 0.072, 0], [0.045, 0.036, 0.034]), 0, 0.02);
      // the shaggy lower neck feathers (storks have a loose ruff)
      for (let k = 0; k < 5; k++) S.add(ellipsoid([-0.21 - k * 0.016, 0.005 - 0.004 * k, (k % 2 ? 1 : -1) * 0.006], [0.026, 0.036, 0.026]), 0, 0.03);
      // the tail (short, white) and the black wing roots are separate meshes
      S.add(ellipsoid([0.2, 0.0, 0], [0.07, 0.02, 0.05]), 0, 0.03);
      S.noise((x, y, z) => 0.002 * (vnoise3(x * 120, y * 60, z * 120) - 0.5), 0.002);
      S.bounds([-0.54, -0.14, -0.14], [0.32, 0.14, 0.14]);
      const bodyM = new THREE.Mesh(meshSculpt(S, 0.006, 1, { aoScale: 0.012 }).geometry, white);
      bodyM.castShadow = true;
      this.body.add(bodyM);
      // the long bill (orange-red, pointed) and the legs trailing behind (orange-red)
      const B = new Sculpt();
      B.add(cone([-0.485, 0.07, 0], [-0.72, 0.04, 0], 0.02, 0.0025), 0, 0.004);
      B.bounds([-0.74, 0.02, -0.035], [-0.46, 0.1, 0.035]);
      const bill = new THREE.Mesh(meshSculpt(B, 0.0025, 1, { aoScale: 0.004 }).geometry, orange);
      this.body.add(bill);
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.007, 0.4, 10), orange);
        leg.rotation.z = Math.PI / 2 - 0.12;
        leg.position.set(0.36, -0.04, s * 0.025);
        this.body.add(leg);
      }
      // a black eye
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), new THREE.MeshBasicMaterial({ color: 0x050505 }));
        eye.position.set(-0.47, 0.082, s * 0.024);
        this.body.add(eye);
      }
      // the bundle hangs from the bill's tip
      this.bundle.position.set(-0.64, 0.03, 0);
      applyStudioEnv(this.group, env, 0.6);
    })();
  }
  pose(p: { pos: THREE.Vector3Like; yaw: number; flap: number; spread?: number; shrug?: number; bundle?: boolean; t?: number; pitch?: number; amp?: number }) {
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.set(0, p.yaw, p.pitch ?? 0, 'YXZ');
    const sp = p.spread ?? 1;
    const sh = p.shrug ?? 0;
    for (const w of this.wings) {
      // flapping: the root swings about the body's long axis, the outer wing lags
      const f = Math.sin(p.flap);
      const fo = Math.sin(p.flap - 0.7);
      const amp = p.amp ?? 0.55;
      // (the shrug droops both wings a little: rotation about x with the side sign lowers both tips)
      w.root.rotation.set(w.side * (amp * f * sp - (1 - sp) * 1.2) + 0.18 * sh, 0, 0);
      w.mid.rotation.set(w.side * (amp * 0.6 * fo * sp) + 0.22 * sh, 0, 0);
      w.root.scale.set(1, 1, 0.45 + 0.55 * sp);
    }
    this.bundle.visible = p.bundle ?? true;
    this.bundle.rotation.z = 0.2 * Math.sin((p.t ?? 0) * 3.1);
    // the shrug: shoulders up, head tipped sideways and down (a 'what can you do')
    this.body.rotation.x = 0.04 * Math.sin(p.flap) * sp;
    this.body.rotation.z = 0.16 * sh;
    this.body.position.y = -0.02 * Math.sin(p.flap) * sp + 0.05 * sh;
  }
}

void wingGeometry;

/** the stork's delivery: a cream cloth bundle tied with a pink ribbon, its knot at the origin (hang it from the bill) */
export function makeBundle(env: THREE.Texture) {
  const g = new THREE.Group();
  const cloth = satin(IC.cream, env, { roughness: 0.7 });
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 20), cloth);
  sack.scale.set(1.0, 0.85, 1.0);
  sack.position.y = -0.09;
  sack.castShadow = true;
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 10), cloth);
  knot.position.y = -0.01;
  const ears = [-1, 1].map((s) => {
    const e = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 12), cloth);
    e.position.set(s * 0.02, 0.012, 0);
    e.rotation.z = -s * 0.8;
    return e;
  });
  const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 8, 24), candy(IC.pink, env));
  ribbon.rotation.x = Math.PI / 2;
  ribbon.position.y = -0.03;
  g.add(sack, knot, ...ears, ribbon);
  return g;
}

// ---------------------------------------------------------------- the front door
/** the door set's dressing (sweep 7): the wall's wallpaper (a stripe tile `tile` m wide; the stripes' and motifs'
 *  depth), the skirting board (height, depth), the coir doormat on the stoop (size x, z; m) */
/** the wall's height (m): tall enough that 9:16's wide (G) never sees its top edge (at 4 m it showed as a black band) */
const DOOR_WALL_H = 7;
export const DOOR_DRESS = { tile: 0.24, stripe: 0.07, motif: 0.09, skirting: { h: 0.13, d: 0.022 }, mat: { w: 0.72, d: 0.36 } };

/** wallpaper: a soft regency stripe with a small diamond in the broad bands (canvas; multiplied by the wall's pink) */
function wallpaperTexture() {
  const N = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, N, N);
  const S = DOOR_DRESS.stripe;
  // two bands per tile: a broad plain one, a narrower one between pairs of fine lines
  c.fillStyle = `rgba(120,40,70,${S})`;
  c.fillRect(N * 0.62, 0, N * 0.26, N);
  c.fillStyle = `rgba(120,40,70,${S * 1.6})`;
  for (const x of [0.6, 0.9]) c.fillRect(N * x - 3, 0, 6, N);
  // small diamonds down the broad band
  c.fillStyle = `rgba(120,40,70,${DOOR_DRESS.motif})`;
  for (const y of [0.25, 0.75]) {
    const cx = N * 0.3;
    const cy = N * y;
    c.beginPath();
    c.moveTo(cx, cy - 22);
    c.lineTo(cx + 14, cy);
    c.lineTo(cx, cy + 22);
    c.lineTo(cx - 14, cy);
    c.closePath();
    c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8 / DOOR_DRESS.tile, DOOR_WALL_H / DOOR_DRESS.tile);
  t.anisotropy = 8;
  return t;
}

/** coir: tight brown bristle rows with a darker border (canvas; seeded hash, the same on every load) */
function coirTexture() {
  const W = 512;
  const H = 256;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#9C6B3A';
  c.fillRect(0, 0, W, H);
  const hash = (n: number) => {
    const x = Math.sin(n * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };
  for (let y = 0; y < H; y += 3)
    for (let x = 0; x < W; x += 3) {
      const h = hash(x * 0.37 + y * 1.91);
      c.fillStyle = h < 0.5 ? `rgba(60,34,14,${0.25 + 0.3 * h})` : `rgba(210,160,100,${0.12 + 0.2 * (h - 0.5)})`;
      c.fillRect(x, y, 2, 3);
    }
  c.strokeStyle = 'rgba(40,22,8,0.75)';
  c.lineWidth = 22;
  c.strokeRect(11, 11, W - 22, H - 22);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export class FrontDoor {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  readonly signAt = new THREE.Vector3();
  readonly hook = new THREE.Vector3();
  constructor(env: THREE.Texture, o: { sign: string; sub: string; renderer?: THREE.WebGLRenderer }) {
    // a mint front door in a cream frame on a pink wall, a brass knob, a stoop; the sign hangs on the door
    const wallM = satin(IC.pink, env, { roughness: 0.75 });
    wallM.map = wallpaperTexture();
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, DOOR_WALL_H), wallM);
    wall.position.set(0, DOOR_WALL_H / 2, -0.02);
    wall.receiveShadow = true;
    // a painted skirting board along the wall's foot
    const SK = DOOR_DRESS.skirting;
    const skirting = new THREE.Mesh(new RoundedBoxGeometry(8, SK.h, SK.d, 2, 0.006), candy(IC.cream, env, { roughness: 0.45 }));
    skirting.position.set(0, SK.h / 2, -0.02 + SK.d / 2);
    skirting.receiveShadow = true;
    this.group.add(skirting);
    const frame = new THREE.Mesh(new RoundedBoxGeometry(1.06, 2.16, 0.06, 3, 0.02), candy(IC.cream, env, { roughness: 0.4 }));
    frame.position.set(0, 1.08, 0.0);
    const door = new THREE.Mesh(new RoundedBoxGeometry(0.9, 2.04, 0.05, 3, 0.015), candy(IC.mint, env, { roughness: 0.3 }));
    door.position.set(0, 1.04, 0.03);
    door.castShadow = true;
    door.receiveShadow = true;
    // raised panels on the door
    for (const [y, h] of [
      [1.5, 0.7],
      [0.6, 0.8],
    ])
      for (const x of [-0.2, 0.2]) {
        const p = new THREE.Mesh(new RoundedBoxGeometry(0.3, h, 0.02, 2, 0.01), candy(IC.mint, env, { roughness: 0.32 }));
        p.position.set(x, y, 0.06);
        this.group.add(p);
      }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 24, 16), chrome(env, { color: 0xe8c27a, roughness: 0.15 }));
    knob.position.set(0.34, 1.0, 0.09);
    const stoop = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.12, 0.5, 3, 0.03), satin(IC.cream, env, { roughness: 0.6 }));
    stoop.position.set(0, 0.06, 0.25);
    stoop.receiveShadow = true;
    // a coir doormat on the stoop (resting on its top: 0.12)
    const M = DOOR_DRESS.mat;
    const mat = new THREE.Mesh(new RoundedBoxGeometry(M.w, 0.014, M.d, 2, 0.005), new THREE.MeshStandardMaterial({ map: coirTexture(), roughness: 1, envMap: env, envMapIntensity: 0.15 }));
    mat.position.set(0, 0.12 + 0.007, 0.27);
    mat.receiveShadow = true;
    this.group.add(wall, frame, door, knob, stoop, mat);
    // a little brass hook beside the door frame for the pill pack
    this.hook.set(0.72, 1.32, 0.03);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 8, 16, Math.PI * 1.3), chrome(env, { color: 0xe8c27a }));
    hook.position.copy(this.hook);
    this.group.add(hook);
    // the sign: a cream card on a string, hung on a nail on the door
    this.signAt.set(0, 1.5, 0.075);
    const signMat = satin(0xffffff, env, { roughness: 0.5, env: 0.4 });
    const sign = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.3, 0.008, 2, 0.004), [satin(IC.cream, env), satin(IC.cream, env), satin(IC.cream, env), satin(IC.cream, env), signMat, satin(IC.cream, env)] as unknown as THREE.Material);
    sign.position.copy(this.signAt);
    sign.rotation.z = 0.04;
    sign.castShadow = true;
    const string = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.002, 6, 24, Math.PI * 0.7), new THREE.MeshStandardMaterial({ color: 0x2a2020, roughness: 0.8, envMap: env, envMapIntensity: 0.1 }));
    string.position.set(0, 1.5 + 0.02, 0.075);
    string.rotation.z = Math.PI * 0.15;
    this.group.add(sign, string);
    this.ready = labelTexture(1240, 600, (c, w, h) => {
      c.fillStyle = '#FFF6E8';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = IC.pinkDeep;
      c.lineWidth = 16;
      c.strokeRect(22, 22, w - 44, h - 44);
      c.fillStyle = IC.ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const fs = fitFont(c, o.sign, CF.display, 220, w * 0.86, '900');
      c.font = `900 ${fs}px ${CF.display}`;
      c.fillText(o.sign, w / 2, h * 0.43);
      const ss = fitFont(c, o.sub, CF.serifIt, 70, w * 0.8, 'italic');
      c.font = `italic ${ss}px ${CF.serifIt}`;
      c.fillStyle = IC.pinkDeep;
      c.fillText(o.sub, w / 2, h * 0.76);
    }, o.renderer).then((tex) => {
      signMat.map = tex;
      signMat.needsUpdate = true;
      applyStudioEnv(this.group, env);
    });
  }
}

export type { V3 };
export { sphere };
