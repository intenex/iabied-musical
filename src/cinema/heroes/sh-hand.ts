import * as THREE from 'three';
import { ANATOMY, NBONES, boneOf, boneFrames, buildHandGeometry, clonePose, handField, restPose, skinMaterial, type HandPose } from './ay-hand.ts';
import { RealHand, type SkinLook } from './hand-real.ts';

/**
 * THE HAND (No. 10; sweep 8): a real right hand in a shirt sleeve, the one person we meet close up: it winds the
 * tripod's timer in the intro (sections/intro-hand.ts) and works the tongs in the darkroom (sh-darkroom.ts). No. 02's
 * anatomical hand (heroes/ay-hand.ts: bones, knuckles, nails, skin), meshed once in its pinch and skinned. It replaced
 * the see-through additive "ghost hands" (a puffy mitten with sausage fingers).
 *
 *   const hand = await ShHand.create({ env, skin?, sleeve? });  group.add(hand.group);
 *   hand.place(at, axis, arm)     rigid placement, every sub-frame: the pads' midpoint on `at`, the index → thumb line along `axis`,
 *                                 the forearm toward `arm` (as near as the pinch allows)
 *   hand.pose(open, arm?)         0 the pinch … 1 open, the far fingers leading (wrist first, fingers follow: pass a delayed `open`);
 *                                 `arm` (the hand's frame, toward the elbow) bends the wrist: the forearm and the sleeve go
 *                                 that way while the hand keeps its placing (sweep 9: a wrist that winds a key while the arm
 *                                 stays put); omitted, the forearm runs straight back along the hand (−X)
 *   hand.spheres()                collision spheres along the fingers, palm and forearm (kit/contact.ts)
 *
 * Tweak: `PINCH` (the pose; `gap` measured below), `OPEN` (how far it opens), `SLEEVE` (the cotton, its length).
 */

/** the pinch: the key grip, as a hand holds a key: the index bent at its knuckle, the thumb's pad pressed against its end
 *  across about 8 mm (a winding key's or a bamboo tong's thickness), the other three fingers curled into the palm. The
 *  pads' line lies across the fingers, so the forearm stays square to what it holds (solved numerically: a tip pinch's
 *  pads oppose along the fingers, which pointed the forearm straight at the key) */
export const PINCH = {
  index: { flex: [1.2, 0.5, 0.12] as [number, number, number], yaw: -0.2, roll: 0.05 },
  middle: { flex: [1.22, 1.0, 0.5] as [number, number, number], yaw: 0.0, roll: 0 },
  ring: { flex: [1.28, 1.1, 0.55] as [number, number, number], yaw: -0.06, roll: 0 },
  pinky: { flex: [1.32, 1.15, 0.55] as [number, number, number], yaw: -0.14, roll: 0 },
  thumb: { flex0: 1.485, swing: 1.353, roll: -0.969, flex: [0.12, 0.14] as [number, number] },
};
/** how the hand opens (added to the pinch at open = 1, rad; far joint about two thirds of the middle one, as real curls couple) */
export const OPEN = { flex: [-0.4, -0.22, -0.1] as [number, number, number], thumbSwing: -0.28, thumbFlex0: -0.42, thumbFlex: 0.05, lead: [0.0, 0.1, 0.16, 0.2, 0.0] };
/** the shirt sleeve: where its cuff stands behind the wrist (m along −X), its length (m), radii, colour */
export const SLEEVE = { cuff: -0.066, length: 0.62, r0: 0.041, r1: 0.056, color: 0xb9c2c8, flat: 0.82 };
/** the cotton's weave (sweep 10 round 3: the sleeve was one flat grey): a plain weave as relief, `pitch` m a thread
 *  (an oxford cloth's; finer than about 1.2 mm it shimmers at 1080p in the timer's close-up), `depth` its bump (0 = the
 *  smooth sleeve), `tone` how much darker the gaps between threads are; and the cuff's button (its radius, m; 0 = none),
 *  on the back of the wrist toward the little finger, `turn` rad round the arm from the back of the hand */
export const CLOTH = { pitch: 0.002, depth: 1.0, tone: 0.28, button: 0.0056, turn: 0.75 };
/** the cuff's fit with the real skin: it closes round the wrist as a buttoned cuff does (`r0` its half-width, `flat` its
 *  depth as a share of that; SLEEVE's 0.041 x 0.82 stood off the wrist like a bangle, with the room showing through the
 *  gap), and the forearm's skin ends `skinEnd` m behind the cuff's edge, inside the band (the bare forearm is thicker
 *  than a shirt sleeve drawn this close and came through the cloth) */
export const CUFF_FIT = { r0: 0.0335, flat: 0.8, skinEnd: 0.028 };

let weaveTex: THREE.CanvasTexture | null = null;
/** a plain weave, 8 x 8 threads a tile: warp threads over and under weft ones, each a soft rounded bar (fixed drawing:
 *  the same texture in every frame and on every worker) */
function weave() {
  if (weaveTex) return weaveTex;
  const N = 8, C = 16, S = N * C;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = Math.floor(x / C), j = Math.floor(y / C);
      const u = (x % C) / C - 0.5, v = (y % C) / C - 0.5;
      // the thread on top here runs along x when (i + j) is even, along y when odd: a rounded bar, high in the middle
      const across = (i + j) % 2 === 0 ? v : u;
      const along = (i + j) % 2 === 0 ? u : v;
      const h = Math.max(0, 1 - across * across * 4.4) * (0.78 + 0.22 * Math.cos(along * Math.PI));
      const g = Math.round(255 * (0.25 + 0.75 * h));
      const k = (y * S + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = g;
      img.data[k + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / (N * CLOTH.pitch), 1 / (N * CLOTH.pitch));
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  weaveTex = t;
  return t;
}
/** a stock geometry's 0..1 uv into metres (su along u, sv along v), so the weave has one thread size on every part */
function uvMetres(geo: THREE.BufferGeometry, su: number, sv: number) {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return geo;
}

/**
 * THE REAL SKIN (sweep 10 round 3; the critic: "one flat peach colour, no nails, no knuckle creases, fingers like a
 * mitten"). The hand's surface is the shared real hand (heroes/hand-real.ts: one swept surface a digit, webs, knuckle
 * domes, dual-quaternion skinning) with its `skin` layer on: nails, the folds over the knuckles, tendons and veins on
 * the back, fine lines, flushed knuckles and tips, light through thin flesh. Same skeleton and the same poses, so
 * place(), pose() and spheres() are as they were; the sleeve is this file's.
 *   look     any of hand-real's SkinLook values (relief, wrinkles, tendons, flush, rough, nailGloss ...); {} = its defaults
 *   veins    the veins on the back (0..1)
 *   rim      a light only the hand sees (RealHand.light), for a film's shot to set: see ShHand.rim()
 * `&skin10=0` on the studio URL (or `&look10=0`) shows the hand as it was (No. 02's field, meshed in the pinch).
 */
export const REAL_SKIN: { veins: number; look: SkinLook } = { veins: 0.8, look: { relief: 1.6, wrinkles: 2.0, tendons: 2.0, creases: 1.6, flush: 1.25, rough: 0.56 } };
export function realSkinOn() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  return !(q && (q.get('skin10') === '0' || q.get('look10') === '0'));
}

export function pinchPose(open = 0): HandPose {
  const P = restPose();
  const names = ['index', 'middle', 'ring', 'pinky'] as const;
  names.forEach((n, i) => {
    const d = PINCH[n];
    const k = Math.min(1, open * (1 + OPEN.lead[i]));
    P.fingers[i] = { yaw: d.yaw, roll: d.roll * (1 - k * 0.5), flex: d.flex.map((f, j) => f + OPEN.flex[j] * k) as [number, number, number] };
  });
  const T = PINCH.thumb;
  P.thumb = { flex0: T.flex0 + OPEN.thumbFlex0 * open, swing: T.swing + OPEN.thumbSwing * open, roll: T.roll, flex: [T.flex[0] + OPEN.thumbFlex * open, T.flex[1] + OPEN.thumbFlex * open] };
  return P;
}

/** the pad's centre on a digit's end segment, in the hand's frame */
function padOf(frames: THREE.Matrix4[], d: number) {
  const D = ANATOMY.digits[d];
  return new THREE.Vector3(D.len[2] * 0.62, -D.r[3] * 0.92, 0).applyMatrix4(frames[boneOf(d, 2)]);
}

let geoP: Promise<THREE.BufferGeometry> | null = null;
function handGeo() {
  geoP ??= (async () => {
    const P = pinchPose(0);
    const field = handField(P, { shape: { knuckles: 1, thumb: 1, wrist: 1 } });
    const geo = buildHandGeometry(P, field, { cell: 0.00085 });
    geo.computeBoundingSphere();
    return geo;
  })();
  return geoP;
}

export interface HandOpts {
  env?: THREE.Texture | null;
  envAmount?: number;
  skin?: THREE.ColorRepresentation;
  sleeve?: THREE.ColorRepresentation;
}

export class ShHand {
  readonly group = new THREE.Group();
  /** the hand's frame (X fingers, Y its back, thumb toward −Z), in the group's space */
  readonly root = new THREE.Group();
  private bones: THREE.Bone[];
  private frames: THREE.Matrix4[];
  private mid: THREE.Vector3;
  private axisHand: THREE.Vector3;
  /** the forearm and its sleeve: the bind's forearm frame turned to the posed one (the wrist), in the hand's frame */
  private forearm = new THREE.Group();
  private bind0Inv: THREE.Matrix4;
  readonly skin: THREE.MeshPhysicalMaterial;
  readonly cotton: THREE.MeshStandardMaterial;
  /** the shared real hand (REAL_SKIN), or null with `&skin10=0` */
  readonly real: RealHand | null = null;

  private constructor(geo: THREE.BufferGeometry | null, o: HandOpts) {
    this.group.add(this.root);
    const bindP = pinchPose(0);
    const bind = boneFrames(bindP);
    this.frames = bind;
    this.bones = [];
    if (!geo) {
      const rh = RealHand.make({ look: { skin: new THREE.Color(o.skin ?? 0xc69c82).getHex(), veins: REAL_SKIN.veins, env: o.envAmount ?? 0.12 }, env: o.env ?? null, skin: REAL_SKIN.look });
      this.real = rh;
      this.skin = rh.mat;
      // the forearm's skin stops inside the cuff's band (CUFF_FIT.skinEnd; bind-pose x, so it rides the forearm)
      const inner = rh.mat.onBeforeCompile;
      const cut = (SLEEVE.cuff - CUFF_FIT.skinEnd).toFixed(4);
      rh.mat.onBeforeCompile = (sh, r) => {
        inner.call(rh.mat, sh, r);
        if (!sh.fragmentShader.includes('varying vec3 vBind;')) console.warn('[sh-hand] patch vBind not found');
        sh.fragmentShader = sh.fragmentShader.replace('void main() {', `void main() {\n  if ( vBind.x < ${cut} ) discard;`);
      };
      const key = rh.mat.customProgramCacheKey?.bind(rh.mat);
      rh.mat.customProgramCacheKey = () => `${key?.() ?? ''}-shcuff${cut}`;
      this.root.add(rh.group);
      rh.setPose(bindP);
    } else {
      const mat = skinMaterial({ color: o.skin ?? 0xc69c82, detail: true });
      mat.envMap = o.env ?? null;
      mat.envMapIntensity = o.envAmount ?? 0.12;
      this.skin = mat;
      this.bones = Array.from({ length: NBONES }, () => {
        const b = new THREE.Bone();
        b.matrixAutoUpdate = false;
        this.root.add(b);
        return b;
      });
      this.bones.forEach((b, i) => b.matrix.copy(bind[i]));
      const mesh = new THREE.SkinnedMesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.root.updateMatrixWorld(true);
      mesh.bind(new THREE.Skeleton(this.bones), mesh.matrixWorld);
    }
    // the pads in the bind pose: what place() aligns
    const a = padOf(bind, 0);
    const b = padOf(bind, 4);
    this.mid = a.clone().add(b).multiplyScalar(0.5);
    this.axisHand = b.sub(a).normalize();
    // the sleeve
    this.cotton = new THREE.MeshStandardMaterial({ color: o.sleeve ?? SLEEVE.color, roughness: 0.92, envMap: o.env ?? null, envMapIntensity: o.envAmount ?? 0.1 });
    if (this.real && CLOTH.depth > 0) {
      // the weave: relief, and the gaps between threads a little darker (the same drawing as both)
      this.cotton.side = THREE.DoubleSide;
      this.cotton.bumpMap = weave();
      this.cotton.bumpScale = CLOTH.depth;
      this.cotton.map = weave();
      this.cotton.color.multiplyScalar(1 / (1 - CLOTH.tone * 0.5));
      const tone = CLOTH.tone;
      this.cotton.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP\n  diffuseColor.rgb *= mix( ${(1 - tone).toFixed(3)}, 1.0, texture2D( map, vMapUv ).g );\n#endif`);
      };
      this.cotton.customProgramCacheKey = () => `sh-cotton-${tone}`;
    }
    this.bind0Inv = bind[0].clone().invert();
    this.forearm.matrixAutoUpdate = false;
    this.forearm.add(buildSleeve(this.cotton, !!this.real));
    this.root.add(this.forearm);
  }

  static async create(o: HandOpts = {}) {
    return new ShHand(realSkinOn() ? null : await handGeo(), o);
  }

  /** a light only the hand's skin sees (the real skin only; i 0..2; `dir` toward the light, world; linear rgb): a rim
   *  from a screen behind it, a bounce from the paper under it. (0, 0, 0) switches it off */
  rim(i: number, dir: THREE.Vector3Like, r: number, g: number, b: number) {
    this.real?.light(i, dir, r, g, b);
  }

  /** the pose, 0 the pinch … 1 open; `arm`: the forearm's way from the wrist (the hand's frame; default straight back) */
  pose(open: number, arm?: THREE.Vector3) {
    const P = clonePose(pinchPose(Math.max(0, open)));
    if (arm) P.armDir = [arm.x, arm.y, arm.z];
    this.frames = boneFrames(P);
    if (this.real) this.real.setPose(P);
    this.bones.forEach((b, i) => {
      b.matrix.copy(this.frames[i]);
      b.matrixWorldNeedsUpdate = true;
    });
    // the sleeve rides the forearm's bone: its bind frame turned to the posed one, about the wrist
    this.forearm.matrix.copy(this.frames[0]).multiply(this.bind0Inv);
    this.forearm.matrixWorldNeedsUpdate = true;
  }

  /**
   * rigid placement in the group's space: the bind pinch's pads' midpoint on `at`, the index → thumb line along `axis`,
   * the forearm (−X of the hand) as near `arm` as that allows. `away` slides the whole hand back along `arm` (m); `cock`
   * tips it back about the pads' line (rad), for the wrist leading on the way in
   */
  place(at: THREE.Vector3, axis: THREE.Vector3, arm: THREE.Vector3, o: { away?: number; cock?: number } = {}) {
    const zT = axis.clone().normalize();
    const xT = arm.clone().addScaledVector(zT, -arm.dot(zT)).normalize();
    const yT = new THREE.Vector3().crossVectors(zT, xT);
    const target = new THREE.Matrix4().makeBasis(xT, yT, zT);
    const zH = this.axisHand.clone();
    const xH0 = new THREE.Vector3(-1, 0, 0);
    const xH = xH0.addScaledVector(zH, -xH0.dot(zH)).normalize();
    const yH = new THREE.Vector3().crossVectors(zH, xH);
    const handB = new THREE.Matrix4().makeBasis(xH, yH, zH);
    const q = new THREE.Quaternion().setFromRotationMatrix(target.multiply(handB.transpose()));
    if (o.cock) q.premultiply(new THREE.Quaternion().setFromAxisAngle(zT, o.cock));
    this.root.quaternion.copy(q);
    this.root.position.copy(at).sub(this.mid.clone().applyQuaternion(q)).addScaledVector(arm, o.away ?? 0);
    this.root.updateMatrix();
  }

  /** collision spheres (world): each digit's joints and midpoints, the palm, the forearm. The tip's part is `<digit>.tip` */
  spheres(): { c: THREE.Vector3; r: number; part: string }[] {
    this.root.updateWorldMatrix(true, false);
    const W = this.root.matrixWorld;
    const out: { c: THREE.Vector3; r: number; part: string }[] = [];
    const names = ['index', 'middle', 'ring', 'pinky', 'thumb'];
    for (let d = 0; d < 5; d++) {
      const D = ANATOMY.digits[d];
      for (let k = d === 4 ? 1 : 0; k < 3; k++) {
        const F = this.frames[boneOf(d, k)];
        for (const u of k === 2 ? [0, 0.5, 0.8] : [0, 0.5]) {
          const r = (D.r[k] + (D.r[k + 1] - D.r[k]) * u) * 0.92;
          out.push({ c: new THREE.Vector3(D.len[k] * u, 0, 0).applyMatrix4(F).applyMatrix4(W), r, part: k === 2 && u === 0.8 ? `${names[d]}.tip` : `${names[d]}.${k}` });
        }
      }
    }
    for (const [x, y, z, r] of [[0.03, 0, 0, 0.03], [0.06, 0, -0.012, 0.028], [0.06, 0, 0.018, 0.026], [0.02, -0.012, -0.022, 0.018]] as const) out.push({ c: new THREE.Vector3(x, y, z).applyMatrix4(W), r, part: 'palm' });
    for (let i = 0; i < 6; i++) out.push({ c: new THREE.Vector3(SLEEVE.cuff - (i / 5) * SLEEVE.length, 0, 0).applyMatrix4(this.forearm.matrix).applyMatrix4(W), r: (SLEEVE.r0 + ((SLEEVE.r1 - SLEEVE.r0) * i) / 5) * SLEEVE.flat, part: 'sleeve' });
    return out;
  }
}

/** a cotton shirt sleeve round the forearm, running back along −X from a turned-back cuff: soft folds near the cuff and elbow */
function buildSleeve(mat: THREE.Material, dressed = false) {
  const g = new THREE.Group();
  const S = dressed ? { ...SLEEVE, r0: CUFF_FIT.r0, flat: CUFF_FIT.flat } : SLEEVE;
  const N = 56, M = 40;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = S.cuff - u * S.length;
    const base = S.r0 + (S.r1 - S.r0) * u;
    for (let j = 0; j < M; j++) {
      const a = (j / M) * Math.PI * 2;
      // folds: soft ridges that wander round the arm, stronger just behind the cuff and at the elbow's end
      const fold = 0.0022 * Math.sin(a * 2 + u * 21 + Math.sin(a * 3) * 1.4) * (0.35 + Math.exp(-u * 7) * 1.3 + u * 0.8);
      const r = base + fold;
      pos.push(x, Math.cos(a) * r * S.flat, Math.sin(a) * r);
      // the weave's coordinates, in metres along the arm and round it (the seam is at j = 0 ↔ M − 1, under the arm's far side)
      uv.push(u * S.length, (j / M) * Math.PI * 2 * base);
    }
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = i * M + j, b = i * M + ((j + 1) % M), c = (i + 1) * M + j, d = (i + 1) * M + ((j + 1) % M);
      idx.push(a, b, c, b, d, c);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const sleeve = new THREE.Mesh(geo, mat);
  sleeve.castShadow = true;
  sleeve.receiveShadow = true;
  // the buttoned cuff: a shallow band with a rolled edge
  const band = new THREE.Mesh(uvMetres(new THREE.CylinderGeometry(S.r0 + 0.0028, S.r0 + 0.0012, 0.05, 40, 1, true), Math.PI * 2 * S.r0, 0.05), mat);
  band.rotation.z = Math.PI / 2;
  band.position.x = S.cuff - 0.012;
  band.scale.set(S.flat, 1, 1);
  const edge = new THREE.Mesh(uvMetres(new THREE.TorusGeometry(S.r0 + 0.002, 0.0022, 10, 40), Math.PI * 2 * S.r0, Math.PI * 2 * 0.0022), mat);
  edge.rotation.y = Math.PI / 2;
  edge.position.x = S.cuff + 0.012;
  edge.scale.set(1, S.flat, 1);
  const hem = edge.clone();
  hem.position.x = S.cuff - 0.036;
  // the far (elbow) end closed with the cotton, so an end-on sleeve is never an open tube with the skin showing through
  const cap = new THREE.Mesh(uvMetres(new THREE.CircleGeometry(S.r1, 40), S.r1 * 2, S.r1 * 2), mat);
  cap.rotation.y = -Math.PI / 2;
  cap.position.x = S.cuff - S.length;
  cap.scale.set(1, S.flat, 1);
  g.add(sleeve, band, edge, hem, cap);
  if (dressed && CLOTH.button > 0) {
    // the cuff's button: a pearl disc with a raised rim, sewn flat on the band (its axis the band's own normal there)
    const R = CLOTH.button;
    const pearl = new THREE.MeshPhysicalMaterial({ color: 0xe9e4d8, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    const btn = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.0016, 28), pearl);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.86, 0.0006, 8, 28), pearl);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.0008;
    const well = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.4, R * 0.4, 0.0017, 16), new THREE.MeshStandardMaterial({ color: 0xa9a294, roughness: 0.6 }));
    btn.add(disc, rim, well);
    const a = CLOTH.turn;
    const rb = S.r0 + 0.002 + 0.0008;
    btn.position.set(S.cuff - 0.012, Math.cos(a) * rb * S.flat, Math.sin(a) * rb);
    // the disc's axis (its y) along the band's outward normal
    btn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, Math.cos(a) / S.flat, Math.sin(a)).normalize());
    btn.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
    g.add(btn);
  }
  return g;
}
