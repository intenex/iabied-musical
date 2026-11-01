import * as THREE from 'three';
import { MACHINE } from '../../../heroes/gh-machine.ts';

/**
 * THE UNVEIL (intro, "Behold!"): a black satin cloth with a red lining,
 * draped over the chess machine, whipped off by its left edge.
 * Pure function of time: the draped shape is a tent over the bell jar that
 * hangs down past the cabinet's edges in folds; the whip is follow-the-leader
 * (each point of the cloth follows the grabbed edge's path a little later,
 * the further it is from the hand), so it streams off like a flag.
 */

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

/** what else stands up under the cloth besides the bell jar (machine-local, m): the brass arm folded at its bracket
 *  (shoulder, elbow, wrist at the intro's ARM_REST), each a post the cloth tents over, `r` its top's radius. Sweep 7:
 *  the drape ignored them and the elbow and the column's brass came through it (up to 67 px, 0-4 s) */
const DRAPE_POSTS = [
  { x: 0.25, y: 0.98, z: -0.195, r: 0.05 },
  { x: 0.307, y: 1.28, z: -0.07, r: 0.04 },
  { x: 0.33, y: 0.975, z: -0.02, r: 0.05 },
];
/** the cloth hangs this far (m) outside the cabinet's body: clear of the cornice (+0.03) and the brass beading */
const DRAPE_CLEAR = 0.07;
/** in the whip the cloth streams BEHIND her (house side = +z): its nearest edge DRAPE_BEHIND[0] m behind her hand, the
 *  far edge DRAPE_BEHIND[1] further (sweep 7: half of it streamed in front of her and half behind, through her body) */
const DRAPE_BEHIND = [0.05, 0.12] as const;
/** and its billow (the travelling waves) only pushes it further back by this share of the wave, so the whole flag stays
 *  between her (z 0.16) and the placard behind her (z -0.16) */
const DRAPE_BILLOW = 0.25;
/** a point lifted off the drape first rises clear of the cabinet's top (m above it), then goes to the streamer, so the
 *  cloth slides up and off the machine instead of cutting through its front and its arm */
const LIFT_CLEAR = 0.08;

export const CLOTH = {
  /** side length (m) */
  size: 2.3,
  /** grid resolution */
  n: 44,
  /** how fast the pull travels across the cloth (m/s): lower = more lag, a longer streamer */
  lag: 5.5,
};

export class UnveilCloth {
  readonly mesh: THREE.Mesh;
  private geo: THREE.PlaneGeometry;
  private drape: Float32Array;
  /** the drape's crown over the jar (world y) */
  private jarTop = 0;
  constructor(readonly machinePos: THREE.Vector3) {
    const N = CLOTH.n;
    this.geo = new THREE.PlaneGeometry(1, 1, N, N);
    const mat = new THREE.MeshPhysicalMaterial({ color: 0x050405, roughness: 0.38, sheen: 0.6, sheenRoughness: 0.3, sheenColor: new THREE.Color(0.3, 0.28, 0.27), side: THREE.DoubleSide, envMapIntensity: 0.04 });
    mat.onBeforeCompile = (sh) => {
      // the lining: signal red on the back faces
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if(!gl_FrontFacing) diffuseColor.rgb = vec3(0.55, 0.035, 0.02);`,
      );
    };
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.drape = new Float32Array((N + 1) * (N + 1) * 3);
    this.buildDrape();
  }

  /** the draped rest shape (world) */
  private buildDrape() {
    const N = CLOTH.n;
    const S = CLOTH.size;
    const M = MACHINE;
    const top = M.h + 0.03;
    const jarTop = M.h + 0.014 + M.colH + 0.012 + 0.01 + M.jarWall + (M.jarR - 0.004) * 0.9 + 0.04;
    this.jarTop = jarTop;
    const cx = this.machinePos.x;
    const cz = this.machinePos.z + M.colZ * 0.55;
    const hw = M.w / 2 + DRAPE_CLEAR;
    const hd = M.d / 2 + DRAPE_CLEAR;
    // the cloth's grid is centred on the jar (cz); the cabinet on the machine's own centre
    const dz0 = cz - this.machinePos.z;
    for (let j = 0; j <= N; j++)
      for (let i = 0; i <= N; i++) {
        const s = i / N;
        const r = j / N;
        let x = (s - 0.5) * S;
        let z = (r - 0.5) * S;
        // over the bell jar: a rounded crown, then the cloth falls off the jar's shoulder in radial folds
        const jx = x;
        const jz = z + M.colZ * 0.45;
        const dj = Math.hypot(jx, jz);
        const ang = Math.atan2(jz, jx);
        const R = M.jarR + 0.02;
        const crown = jarTop - 0.07 * Math.min(1, (dj / R) ** 2);
        const fall = smooth((dj - R) / 0.2);
        const fold = Math.sin(ang * 9 + 0.6) * 0.022 * smooth((dj - R * 0.8) / 0.15) * (1 - smooth((dj - R - 0.35) / 0.2));
        let y = dj < R ? crown : crown + (top + 0.01 - crown) * fall;
        // the arm's posts: the cloth tents over each one too
        for (const P of DRAPE_POSTS) {
          const dp = Math.hypot(x - P.x, z + dz0 - P.z);
          y = Math.max(y, top + 0.01 + (P.y + 0.03 - top - 0.01) * (1 - smooth((dp - P.r) / 0.22)));
        }
        y += fold * (dj < R ? 0.2 : 1) + 0.006 * Math.sin(x * 31 + z * 17) * fall;
        // the folds also swing the cloth in and out a little as it falls
        x += Math.cos(ang) * fold * 0.6;
        z += Math.sin(ang) * fold * 0.6;
        // past the cabinet's edge it hangs straight down (length is conserved), in folds
        const zc = z + dz0;
        const ex = Math.max(0, Math.abs(x) - hw);
        const ez = Math.max(0, Math.abs(zc) - hd);
        const e = Math.max(ex, ez) + Math.min(ex, ez) * 0.4;
        if (e > 0) {
          const along = ex > ez ? zc : x;
          // folds only swing outward (inward they went into the cabinet)
          const fold = 0.035 * (0.5 + 0.5 * Math.sin(along * 26 + (ex > ez ? 1.3 : 0.4))) * smooth(e / 0.25);
          if (ex > ez) x = Math.sign(x) * (hw + 0.02 + fold + e * 0.08);
          if (ez >= ex) z = Math.sign(zc) * (hd + 0.02 + fold + e * 0.08) - dz0;
          if (ex > 0 && ez > 0) {
            x = Math.sign(x) * (hw + 0.02 + ex * 0.15);
            z = Math.sign(zc) * (hd + 0.02 + ez * 0.15) - dz0;
          }
          y = top - e * 0.95;
        }
        const k = (j * (N + 1) + i) * 3;
        this.drape[k] = cx + x;
        this.drape[k + 1] = Math.max(0.05, y);
        this.drape[k + 2] = cz + z;
      }
  }

  /** world point of the draped grab point (left edge, middle) */
  grabRest() {
    const N = CLOTH.n;
    const k = ((N / 2) * (N + 1) + 0) * 3;
    return V3(this.drape[k], this.drape[k + 1], this.drape[k + 2]);
  }

  /**
   * pose at time t. lead(τ) is the grabbed edge's world position at time τ
   * (the Professor's hand during the whip, then a throw); tLift is when the
   * pull starts. Points the pull hasn't reached yet stay draped.
   */
  pose(t: number, tLift: number, lead: (tau: number) => THREE.Vector3) {
    const N = CLOTH.n;
    const S = CLOTH.size;
    const pos = this.geo.getAttribute('position') as THREE.BufferAttribute;
    const g0 = this.grabRest();
    const p = new THREE.Vector3();
    for (let j = 0; j <= N; j++)
      for (let i = 0; i <= N; i++) {
        const s = i / N;
        const r = j / N;
        const k = (j * (N + 1) + i) * 3;
        const along = s * S;
        const across = (r - 0.5) * S;
        const tau = t - along / CLOTH.lag - Math.abs(across) / (CLOTH.lag * 2.2);
        const w = smooth((tau - tLift) / 0.22);
        const d = V3(this.drape[k], this.drape[k + 1], this.drape[k + 2]);
        if (w <= 0) {
          pos.setXYZ(j * (N + 1) + i, d.x, d.y, d.z);
          continue;
        }
        const L = lead(tau);
        // the trailing streamer: the cloth hangs back along the path (via tau); its width hangs down and back
        // like a flag, so it shows its face to the house, and it billows in travelling waves
        const wave = Math.sin(t * 14 - s * 7 + r * 3) * (0.06 + 0.1 * s);
        const wave2 = Math.sin(t * 9 - s * 4 - r * 6) * 0.05;
        const back = DRAPE_BEHIND[0] + ((across + S / 2) / S) * DRAPE_BEHIND[1] + DRAPE_BILLOW * (wave + 0.16);
        p.set(L.x + across * 0.22 + wave2 * 0.5, L.y - (across + S / 2) * 0.42 + wave * 0.6 - s * 0.08, L.z - back);
        // before the grab reaches it, it lifts off its own rest point toward the lead
        const near = d.clone().add(L.clone().sub(g0).multiplyScalar(0.25));
        // up first (to clear the cabinet and the arm), then across to the streamer
        // (a point right of the jar's left side must pass over the jar on its way left)
        const over = near.x > this.machinePos.x - MACHINE.jarR - 0.1 ? this.jarTop : MACHINE.h;
        const up = V3(near.x, Math.max(near.y, over + LIFT_CLEAR), near.z);
        const w1 = smooth(w / 0.45);
        const w2 = smooth((w - 0.3) / 0.7);
        const q = near.lerp(up, w1).lerp(p, w2);
        pos.setXYZ(j * (N + 1) + i, q.x, q.y, q.z);
      }
    pos.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}
