import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { texture, paperTone } from '../../../heroes/hc-art.ts';
import { officeMat } from '../../../heroes/hc-office.ts';

/**
 * CODA PAPER (builder E): a sheet or card of paper in the office's own light
 * (builder A's real three.js lights; officeMat with the env under control), that
 * also lets light THROUGH when something bright is behind it: hold it up to the
 * machine's crack and the engraving shows against the glow, the ink dark, the
 * paper lit from behind. Used for the young man's card, the vignette cards, the
 * specification. (The book has its own leaves: coda-book.ts.)
 *
 *   const card = new PaperCard(cin, { w, h, front: canvas, back?: canvas, trans? })
 *   group.add(card.group)
 *   card.set({ pos, quat? | (yaw, tiltX, tiltZ), lift, bend, curl, show, trans, backPos, backCol })
 *     every sub-frame. Default pose lies FLAT on the desk, face up (+y), its top
 *     edge toward -z (readable from a camera at +z), like builder A's letters.
 *     quat (a full orientation of the card's face frame: x right, y up the card,
 *     z out of the face) overrides yaw/tilt: use faceToward() for held cards.
 *   card.faceAnchor     an Object3D on the face (x right, y up the card, z out), metres,
 *                       origin at the centre: put builder A's InkPrint here
 *   faceToward(eye, up?) a quaternion turning the face toward a point
 */

export interface PaperPose {
  pos?: THREE.Vector3Like;
  /** full face orientation (face frame: x right, y up the card, z out of the face); overrides yaw/tilt */
  quat?: THREE.Quaternion;
  yaw?: number;
  /** raise the far (top) edge toward the camera, radians (π/2 stands it up facing +z) */
  tiltX?: number;
  tiltZ?: number;
  /** metres above pos (along world y) */
  lift?: number;
  /** the long edges curl up (m; negative sags) */
  bend?: number;
  /** the bottom edge lifts (m): a corner being pushed, a page being picked up */
  curl?: number;
  show?: number;
  /** 0..1 how much of the light behind it passes through */
  trans?: number;
  /** where the light behind it comes from (world) and its colour × intensity */
  backPos?: THREE.Vector3Like;
  backCol?: THREE.Color;
  dim?: number;
}

const PAPER_VERT_HEAD = /* glsl */ `
  uniform float uBend, uCurl, uHalfW, uHalfH;
`;
const PAPER_VERT_APPLY = /* glsl */ `
  {
    float u = transformed.x / uHalfW;
    float v = transformed.y / uHalfH;
    transformed.z += uBend * u * u + uCurl * pow(max(0.0, -v), 2.0);
  }
`;
const PAPER_FRAG_HEAD = /* glsl */ `
  uniform vec3 uBackPos;
  uniform vec3 uBackCol;
  uniform float uTrans, uDim;
`;
const PAPER_FRAG_APPLY = /* glsl */ `
  {
    // light through the paper: from the bright thing behind, tinted by the paper, blocked by the ink
    vec3 lp = (viewMatrix * vec4(uBackPos, 1.0)).xyz;
    vec3 toL = normalize(lp + vViewPosition);
    float behind = max(0.0, dot(-normal, toL));
    #ifdef USE_MAP
      float lum = dot(sampledDiffuseColor.rgb, vec3(0.3333));
    #else
      float lum = 0.75;
    #endif
    // (small type comes down the mips as grey, not black, and it has to block the light too: sweep 8, the held cards' captions)
    float ink = 1.0 - smoothstep(0.2, 0.72, lum);
    vec3 tint = mix(vec3(1.0), vec3(1.0, 0.93, 0.8), 0.5);
    outgoingLight += uBackCol * uTrans * behind * tint * (1.0 - 0.97 * ink) * (0.35 + 0.65 * pow(behind, 0.5));
    outgoingLight *= 1.0 - uDim;
  }
`;

const tmpE = new THREE.Euler();

/** a quaternion turning a card's face (+z) toward `eye`, its top (+y) toward `up` */
export function faceToward(from: THREE.Vector3Like, eye: THREE.Vector3Like, up: THREE.Vector3Like = { x: 0, y: 1, z: 0 }, roll = 0) {
  const z = new THREE.Vector3(eye.x - from.x, eye.y - from.y, eye.z - from.z).normalize();
  const u = new THREE.Vector3(up.x, up.y, up.z);
  const x = new THREE.Vector3().crossVectors(u, z).normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
  return q;
}

export class PaperCard {
  readonly group = new THREE.Group();
  /** the face frame (x right, y up the card, z out of the face) */
  readonly face = new THREE.Group();
  readonly faceAnchor = new THREE.Object3D();
  readonly w: number;
  readonly h: number;
  private mats: THREE.MeshStandardMaterial[] = [];
  private u = {
    uBend: { value: 0 },
    uCurl: { value: 0 },
    uHalfW: { value: 0.05 },
    uHalfH: { value: 0.05 },
    uBackPos: { value: new THREE.Vector3(0, 1, -2) },
    uBackCol: { value: new THREE.Color(0, 0, 0) },
    uTrans: { value: 0 },
    uDim: { value: 0 },
  };
  private flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

  constructor(cin: Cinema, o: { w: number; h: number; front: HTMLCanvasElement; back?: HTMLCanvasElement; seg?: [number, number]; rough?: number; alphaTest?: number }) {
    this.w = o.w;
    this.h = o.h;
    this.u.uHalfW.value = o.w / 2;
    this.u.uHalfH.value = o.h / 2;
    const [sx, sy] = o.seg ?? [12, 12];
    const mk = (cv: HTMLCanvasElement | undefined, backSide: boolean) => {
      const geo = new THREE.PlaneGeometry(o.w, o.h, sx, sy);
      const mat = officeMat(cin, { map: cv ? texture(cv) : null, color: cv ? paperTone() : paperTone().multiply(new THREE.Color(0xe9dfc8)), roughness: o.rough ?? 0.86, env: 0.05, transparent: false, alphaTest: o.alphaTest ?? 0.5 });
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, this.u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${PAPER_VERT_HEAD}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${PAPER_VERT_APPLY}`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${PAPER_FRAG_HEAD}`).replace('#include <opaque_fragment>', `${PAPER_FRAG_APPLY}\n#include <opaque_fragment>`);
      };
      mat.customProgramCacheKey = () => 'hc-paper-card';
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      if (backSide) {
        m.rotation.y = Math.PI;
        // the back's bend must mirror the front's: same uniforms, mirrored x is symmetric (u²), fine
        m.position.z = -0.0002;
      }
      this.mats.push(mat);
      this.face.add(m);
      return m;
    };
    mk(o.front, false);
    mk(o.back, true);
    this.face.add(this.faceAnchor);
    this.faceAnchor.position.z = 0.0006;
    this.group.add(this.face);
  }

  set(p: PaperPose) {
    const show = p.show ?? 1;
    this.group.visible = show > 0.001;
    if (!this.group.visible) return;
    const pos = p.pos ?? { x: 0, y: 0, z: 0 };
    this.group.position.set(pos.x, pos.y + (p.lift ?? 0) + 0.0006, pos.z);
    if (p.quat) {
      this.face.quaternion.copy(p.quat);
    } else {
      tmpE.set(p.tiltX ?? 0, p.yaw ?? 0, p.tiltZ ?? 0, 'YXZ');
      this.face.quaternion.setFromEuler(tmpE).multiply(this.flat);
    }
    this.u.uBend.value = p.bend ?? 0;
    this.u.uCurl.value = p.curl ?? 0;
    this.u.uTrans.value = p.trans ?? 0;
    if (p.backPos) this.u.uBackPos.value.set(p.backPos.x, p.backPos.y, p.backPos.z);
    if (p.backCol) this.u.uBackCol.value.copy(p.backCol);
    this.u.uDim.value = p.dim ?? 0;
  }
}
