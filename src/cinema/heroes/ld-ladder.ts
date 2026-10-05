import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Cinema } from '../cinema.ts';
import { hash } from '../kit/anim.ts';
import { LD } from '../songs/ladder/palette.ts';
import { SHARED, LADDER_COPY } from '../songs/ladder/copy.ts';
// STAND-IN until A's neon kit lands: same API as heroes/ld-neon.ts (NeonSign, strike, sputter, warm, chase)
import { NeonSign, strike, sputter, warm, glyphLayout } from './ld-ladder-neon.ts';

/**
 * THE LADDER (No. 17 "Ladder in the Dark", builder B owns it; used by A's intro and v1, B's hooks, C's
 * boss and v2, D's loop and bridge, E's hook 3 and outro). A sign tower's steel ladder whose rungs and rails
 * are neon tubes (argon blue: a smarter AI) that strike only when someone reaches them, with THE RUNG
 * PLATES beside every priced rung: a gold PAYOUT sign (script over the rung's exact numerals from
 * SHARED.rungs, a chasing bulb border) on the LEFT, and a red TOP RUNG? sign (script over `??` tubes that
 * sputter forever and never fully light, each rung on its own seed) on the RIGHT. Extras: a SMARTER AI tag
 * hanging under each rung, a crest of gold `$` on each PAYOUT plate (rung i has i of them), the ×5 chaser
 * arrows climbing from each PAYOUT plate to the next; steel cage hoops; the blackout ("(boom)").
 * Everything is a pure function of the state you pass (frames render out of order).
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { Ladder, LADDER, boom, ladderShot, type LadderState } from '../../../heroes/ld-ladder.ts';
 *
 *   const ladder = new Ladder({ env: cin.envMap, rungs?: 14, plates?: 7, cage?: true, lights?: true,
 *                               tags?: true, dollars?: true, x5?: true, seed?: 0, scale?: 1, world?: false,
 *                               payouts?: string[] (PAYOUT numerals by rung; default SHARED.rungs; longer = more plates) });
 *   tower.ladderFrame.add(ladder.group)      // or position ladder.group yourself. LOCAL FRAME (A's ladderFrame):
 *                                            //   origin = the foot platform's centre, +Y up the ladder, the
 *                                            //   climbing face toward +Z (the camera and the plates are on +Z), m.
 *   ladder.update(cin, t, {                  // once per SUB-frame (t = sub.t), after the group is placed
 *     frameT: sub.frameT,                    // strikes / sputters / chases key on it (identical across sub-frames)
 *     rungs:   4 | [t1, t2, …],              // a count lit since forever, or each rung's strike time (index 0 = rung 1;
 *                                            //   missing / Infinity = dark glass). Rails light with their rung.
 *     payout:  n | times,                    // each PAYOUT plate strikes (the script, then the numerals fill left to
 *                                            //   right in ~0.4 s, then the bulb border chases)
 *     top:     n | times,                    // each TOP RUNG? plate strikes; its `??` sputters from then on, forever
 *     tags?:   n | times,                    // SMARTER AI tags (A's intro)
 *     dollars?: n | times,                   // the `$` crest on each PAYOUT plate (A's intro "more money")
 *     x5?:     n | times,                    // ×5 arrow k (PAYOUT k → k+1) lights and chases upward
 *     boom?:   0..1,                         // the blackout envelope (use boom()): multiplies every light
 *     keep?:   rung,                         // that rung's `??` keeps sputtering through the blackout
 *     glass?:  1, gain?: 1, chaseRate?: 7,   // unlit-glass visibility, overall gain, bulb chase speed
 *     lightGain?: 1,                         // the light the ladder throws on steel and rain
 *   });
 *   ladder.rungFrame(i)  → { pos, quat }     // WORLD: pos = centre of rung i's TUBE; quat: x along the rung, y up,
 *                                            //   z out of the front. i may be fractional. Rung 1 = $10B at y = 2.0.
 *   ladder.rungY(i), ladder.spacing (2.0), ladder.width (1.4, rail to rail), ladder.rungRadius, ladder.rungZ
 *   ladder.plateFrame(i, 'payout' | 'top') → { center, w, h }  (world centre of the plate's face; size in m ×scale)
 *   ladder.flagFrame(i, 'left' | 'right') → { pos, quat }   (world; a flag slot on the stile at rung i: D's flags)
 *   ladder.ringFrame() → { pos, quat, radius }               (world; the world lab's ring at the foot: D)
 *   ladder.local(x, y, z) → Vector3                          (world point from ladder-local metres)
 *   ladder.topLit(state, t) → the highest lit rung (0 = none)
 *
 *   boom(t, tBoom, tBack, seed?) → 0..1      // 1 before "(boom)"; 0 from tBoom (exactly, on one frame) to tBack; then
 *                                            //   every tube re-strikes with its own stutter. A's night takes it too.
 *   ladderShot(ladder, kind, i, portrait, u?) → { pos, target, fov, focus }   (WORLD; the camera rule holds:
 *       every target is level with the lens or above it)
 *     'climb'  rung i and both its plates, level, centred between the ladder and PAYOUT
 *     'plates' closer on rung i's two plates
 *     'dark'   = framings.dark: the climber on rung i alone in its own light, the dark rungs above into cloud,
 *              the PAYOUT plate's edge at the left (D's loop repeats it exactly, one rung higher)
 *   framings = { dark, climb, plates } (the same, as named functions)
 *   darkShot(ladder, i, portrait, tIn, tOut, darks[], t, ft?) → { shot, cloudY (world), cloudLocal, notch }
 *       THE "IN THE DARK" SHOT by construction: framings.dark pushed across [tIn, tOut], and the cloud's base
 *       closing a notch on each time in `darks` (DARK_CLOUD above rung i). Hook 1: i = 5; D's loop: i = 6.
 *
 * Layout (ladder-local, ×scale): rung i at y = 2.0·i, tube at z = rungZ; rails at x = ±0.7; PAYOUT plate i
 * from x = −1.4 to about −6.8 (rung 1) … −8.5 (rung 7), centred 0.25 m above the rung, 1.6 m tall; TOP RUNG?
 * from x = +1.4 to +4.0; cage hoops from y ≈ 3 up, out to z ≈ 1.05; ×5 arrows at x ≈ −1.05 between plates.
 */

export const LADDER = {
  spacing: 1.0,
  width: 1.4,
  rungRadius: 0.016,
  rungZ: 0.1,
  railZ: 0.065,
  railRadius: 0.012,
  plateGap: 0.7,
  plateH: 0.84,
  plateLift: 0.04,
  topW: 1.9,
  /** the numerals' cap height on a PAYOUT plate (m) */
  numeralCap: 0.27,
  /** cage hoops: first hoop height, pitch, radius */
  hoop0: 2.75,
  hoopPitch: 1.5,
  hoopR: 0.75,
  hoopZc: 0.32,
} as const;

// ---------------------------------------------------------------- the blackout
/**
 * "(boom)": 1 before tBoom; 0 from tBoom to tBack (one frame, every source at once); from tBack each tube
 * re-strikes with its own stutter (seed). Key it on sub.frameT.
 */
export function boom(t: number, tBoom: number, tBack: number, seed = 0): number {
  if (t < tBoom) return 1;
  if (t < tBack) return 0;
  return strike(t, tBack + hash(seed * 3.7) * 0.12, seed + 101);
}

export interface LadderOpts {
  env?: THREE.Texture;
  rungs?: number;
  plates?: number;
  /** the PAYOUT numerals by rung (index 0 = rung 1); default SHARED.rungs' payouts. Longer lists add plates */
  payouts?: string[];
  cage?: boolean;
  lights?: boolean;
  tags?: boolean;
  dollars?: boolean;
  x5?: boolean;
  seed?: number;
  scale?: number;
  world?: boolean;
}

export interface LadderState {
  frameT?: number;
  rungs?: number | number[];
  payout?: number | number[];
  top?: number | number[];
  tags?: number | number[];
  dollars?: number | number[];
  x5?: number | number[];
  boom?: number;
  keep?: number;
  glass?: number;
  gain?: number;
  chaseRate?: number;
  lightGain?: number;
}

export interface Shot {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  focus: number;
}

const at = (v: number | number[] | undefined, i: number) =>
  v === undefined ? Infinity : typeof v === 'number' ? (i <= v ? -1e9 : Infinity) : (v[i - 1] ?? Infinity);

function steelMaterial(env?: THREE.Texture, color: THREE.ColorRepresentation = LD.steel, rough = 0.38) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.25 });
  if (env) {
    m.envMap = env;
    m.envMapIntensity = 0.012;
  }
  return m;
}

const BULB_VERT = /* glsl */ `
  attribute float iPlate; attribute float iIdx;
  uniform float uOn[16]; uniform float uT; uniform float uRate;
  varying float vLevel; varying vec3 vN; varying vec3 vV;
  void main(){
    float on = uOn[int(iPlate)];
    float step = floor(uT * uRate + 1e-4);
    float ph = mod(iIdx - step, 3.0);
    float chase = ph < 0.5 ? 1.0 : 0.16;
    vLevel = on * mix(1.0, chase, clamp(on * 2.0 - 1.0, 0.0, 1.0));
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const BULB_FRAG = /* glsl */ `
  uniform vec3 uHot; uniform vec3 uWarm; uniform float uGain;
  varying float vLevel; varying vec3 vN; varying vec3 vV;
  void main(){
    float ndv = abs(dot(normalize(vN), normalize(vV)));
    vec3 lit = mix(uWarm * 2.2, uHot * 7.0, pow(ndv, 3.0)) * vLevel * uGain;
    vec3 glass = vec3(0.5, 0.45, 0.35) * (0.01 + 0.05 * pow(1.0 - ndv, 2.0)) + vec3(0.04) * pow(ndv, 40.0);
    gl_FragColor = vec4(glass * (1.0 - clamp(vLevel, 0.0, 1.0)) + lit, 1.0);
  }`;

interface PlateIds {
  pScript: number[];
  pChars: number[][];
  tScript: number[];
  q: number[][];
  tag: number[];
  dollars: number[][];
  x5: number[][];
  x5Text: number[];
}

export class Ladder {
  readonly group = new THREE.Group();
  readonly spacing = LADDER.spacing;
  readonly width = LADDER.width;
  readonly rungRadius = LADDER.rungRadius;
  readonly rungZ = LADDER.rungZ;
  readonly nRungs: number;
  readonly nPlates: number;
  readonly payouts: string[];
  readonly neon: NeonSign;
  private rungIds: number[][] = [];
  private ids: PlateIds[] = [];
  /** PAYOUT plate widths (m, local) by rung */
  readonly payoutW: number[] = [];
  private bulbs?: THREE.InstancedMesh;
  private bulbMat?: THREE.ShaderMaterial;
  private lightRung?: THREE.PointLight;
  private lightPay?: THREE.PointLight;
  private lightTop?: THREE.PointLight;
  private seed: number;
  constructor(readonly o: LadderOpts = {}) {
    this.nRungs = o.rungs ?? 14;
    this.payouts = o.payouts ?? SHARED.rungs.map((r) => r.payout);
    this.nPlates = Math.min(o.plates ?? this.payouts.length, this.payouts.length, this.nRungs);
    this.seed = o.seed ?? 0;
    this.group.scale.setScalar(o.scale ?? 1);
    this.neon = new NeonSign({ haloRadius: 0.07, env: o.env });
    this.build();
  }

  rungY(i: number) {
    return i * LADDER.spacing;
  }

  private build() {
    const L = LADDER;
    const S = L.spacing;
    const hw = L.width / 2;
    const neon = this.neon;
    const steel: THREE.BufferGeometry[] = [];
    const dark: THREE.BufferGeometry[] = [];
    const clear: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, list = steel) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y, z);
      list.push(g);
    };
    const cyl = (r: number, len: number, axis: 'x' | 'y' | 'z', x: number, y: number, z: number, list = steel, seg = 8) => {
      const g = new THREE.CylinderGeometry(r, r, len, seg);
      if (axis === 'x') g.rotateZ(Math.PI / 2);
      if (axis === 'z') g.rotateX(Math.PI / 2);
      g.translate(x, y, z);
      list.push(g);
    };
    const top = this.rungY(this.nRungs) + 1.2;
    // the stiles (wet black steel) and the rung bars behind the tubes
    box(0.1, top + 0.4, 0.06, -hw, (top - 0.4) / 2, 0);
    box(0.1, top + 0.4, 0.06, hw, (top - 0.4) / 2, 0);
    for (let i = 1; i <= this.nRungs; i++) {
      const y = this.rungY(i);
      box(L.width, 0.045, 0.045, 0, y, 0);
      // electrode housings at the rung tube's ends, and two clear standoffs
      cyl(0.03, 0.09, 'z', -hw + 0.12, y, 0.06, dark);
      cyl(0.03, 0.09, 'z', hw - 0.12, y, 0.06, dark);
      cyl(0.008, 0.08, 'z', -0.3, y, 0.06, clear, 6);
      cyl(0.008, 0.08, 'z', 0.3, y, 0.06, clear, 6);
      // the rung's tube (argon blue), its ends diving back into the housings
      const r = neon.tube([new THREE.Vector3(-hw + 0.12, y, L.rungZ), new THREE.Vector3(hw - 0.12, y, L.rungZ)], {
        gas: 'rung',
        radius: L.rungRadius,
        dive: 0.07,
      });
      // the rail segments below it (both stiles), lit with the rung
      const y0 = this.rungY(i - 1) + 0.16;
      const y1 = y - 0.16;
      const ra = neon.tube([new THREE.Vector3(-hw, y0, L.railZ), new THREE.Vector3(-hw, y1, L.railZ)], { gas: 'rung', radius: L.railRadius, dive: 0.04 });
      const rb = neon.tube([new THREE.Vector3(hw, y0, L.railZ), new THREE.Vector3(hw, y1, L.railZ)], { gas: 'rung', radius: L.railRadius, dive: 0.04 });
      for (const yy of [y0 + 0.25, (y0 + y1) / 2, y1 - 0.25]) {
        cyl(0.006, 0.04, 'z', -hw, yy, 0.045, clear, 6);
        cyl(0.006, 0.04, 'z', hw, yy, 0.045, clear, 6);
      }
      this.rungIds.push([r, ra, rb]);
    }
    // cage hoops (flat-bar steel) and their vertical bars
    if (this.o.cage !== false) {
      const hoopPts: THREE.Vector3[] = [];
      const R = L.hoopR;
      hoopPts.push(new THREE.Vector3(-hw - 0.02, 0, 0.0), new THREE.Vector3(-hw - 0.05, 0, L.hoopZc * 0.6));
      for (let k = 0; k <= 16; k++) {
        const a = Math.PI - (k / 16) * Math.PI;
        hoopPts.push(new THREE.Vector3(Math.cos(a) * R, 0, L.hoopZc + Math.sin(a) * R));
      }
      hoopPts.push(new THREE.Vector3(hw + 0.05, 0, L.hoopZc * 0.6), new THREE.Vector3(hw + 0.02, 0, 0.0));
      const curve = new THREE.CatmullRomCurve3(hoopPts, false, 'centripetal');
      for (let y = L.hoop0; y < top - 0.5; y += L.hoopPitch) {
        const g = new THREE.TubeGeometry(curve, 40, 0.014, 4, false);
        g.scale(1, 1, 1);
        // a flat bar: squash the tube vertically into a band
        const p = g.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) * 3.2);
        g.computeVertexNormals();
        g.translate(0, y, 0);
        steel.push(g);
      }
      for (const a of [Math.PI * 0.93, Math.PI * 0.72, Math.PI * 0.28, Math.PI * 0.07]) {
        box(0.03, top - 0.5 - L.hoop0, 0.01, Math.cos(a) * R, (top - 0.5 + L.hoop0) / 2, L.hoopZc + Math.sin(a) * R);
      }
    }
    // THE RUNG PLATES
    const plateFront = 0.05;
    const tubeZ = plateFront + 0.06;
    const bulbList: { plate: number; idx: number; m: THREE.Matrix4 }[] = [];
    const F = (ox: number, oy: number, oz = tubeZ) => ({ origin: new THREE.Vector3(ox, oy, oz), right: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 1, 0) });
    const rim = (cx: number, y: number, W: number, H: number) => {
      box(W, H, 0.08, cx, y, 0);
      box(W + 0.06, 0.045, 0.1, cx, y + H / 2, 0.01);
      box(W + 0.06, 0.045, 0.1, cx, y - H / 2, 0.01);
      box(0.045, H, 0.1, cx - W / 2, y, 0.01);
      box(0.045, H, 0.1, cx + W / 2, y, 0.01);
    };
    for (let i = 1; i <= this.nPlates; i++) {
      const y = this.rungY(i) + L.plateLift;
      const H = L.plateH;
      const payout = this.payouts[i - 1];
      const unit = L.numeralCap / 6;
      const numW = glyphLayout(payout).width * unit;
      const W = numW + 0.55;
      this.payoutW.push(W);
      const xR = -(hw + L.plateGap);
      const cx = xR - W / 2;
      // PAYOUT: a painted steel backer (wet), a raised rim, outrigger brackets back to the stile
      rim(cx, y, W, H);
      box(L.plateGap + 0.3, 0.06, 0.06, xR + L.plateGap / 2 - 0.1, y + H / 2 - 0.12, -0.07);
      box(L.plateGap + 0.3, 0.06, 0.06, xR + L.plateGap / 2 - 0.1, y - H / 2 + 0.12, -0.07);
      const ids: PlateIds = { pScript: [], pChars: [], tScript: [], q: [], tag: [], dollars: [], x5: [], x5Text: [] };
      // top line: the script at the left, the `$` crest at the right (rung i has i of them: more money higher up)
      const ps = neon.text(SHARED.plates.payout, {
        style: 'script',
        frame: F(cx - W / 2 + 0.2 + 0.7, y + 0.2),
        box: { w: 1.4, h: 0.26 },
        align: 'left',
        gas: 'gold',
        id: `ladder/payout-script-${i}`,
        radius: 0.007,
      });
      ids.pScript = ps.tubes;
      if (this.o.dollars !== false) {
        for (let k = 0; k < i; k++) {
          const dx = cx + W / 2 - 0.22 - (i - 1 - k) * 0.19;
          const d = neon.text(SHARED.plates.dollar, {
            frame: F(dx, y + 0.2),
            box: { w: 0.17, h: 0.24 },
            gas: 'gold',
            id: `ladder/dollar-${i}-${k}`,
            radius: 0.006,
            maxCap: 0.15,
          });
          ids.dollars.push(d.tubes);
        }
      }
      const pn = neon.text(payout, {
        frame: F(cx, y - 0.14),
        box: { w: W - 0.3, h: L.numeralCap * 1.25 },
        gas: 'gold',
        id: `ladder/payout-${i}`,
        radius: 0.0085,
        maxCap: L.numeralCap,
      });
      ids.pChars = pn.glyphs;
      // the bulb border along the rim
      const per = 2 * (W + H);
      const nb = Math.round(per / 0.125);
      for (let k = 0; k < nb; k++) {
        let s = (k / nb) * per;
        let bx: number, by: number;
        if (s < W) [bx, by] = [cx - W / 2 + s, y + H / 2];
        else if ((s -= W) < H) [bx, by] = [cx + W / 2, y + H / 2 - s];
        else if ((s -= H) < W) [bx, by] = [cx + W / 2 - s, y - H / 2];
        else [bx, by] = [cx - W / 2, y - H / 2 + (s - W)];
        bulbList.push({ plate: i - 1, idx: k, m: new THREE.Matrix4().makeTranslation(bx, by, 0.075) });
      }
      // TOP RUNG?: the script over the `??` that never lights
      const tx = hw + L.plateGap + L.topW / 2;
      rim(tx, y, L.topW, H);
      box(L.plateGap + 0.3, 0.06, 0.06, hw + L.plateGap / 2 + 0.1, y + H / 2 - 0.12, -0.07);
      box(L.plateGap + 0.3, 0.06, 0.06, hw + L.plateGap / 2 + 0.1, y - H / 2 + 0.12, -0.07);
      const ts = neon.text(SHARED.plates.top, {
        style: 'script',
        frame: F(tx, y + 0.21),
        box: { w: L.topW - 0.3, h: 0.24 },
        gas: 'danger',
        id: `ladder/top-script-${i}`,
        radius: 0.007,
      });
      ids.tScript = ts.tubes;
      const qq = neon.text(SHARED.plates.unknown, {
        frame: F(tx, y - 0.13),
        box: { w: 0.9, h: 0.44 },
        gas: 'danger',
        id: `ladder/unknown-${i}`,
        radius: 0.0105,
        maxCap: 0.34,
      });
      ids.q = qq.glyphs;
      // SMARTER AI tag hanging under the rung
      if (this.o.tags !== false) {
        const ty = this.rungY(i) - 0.33;
        box(0.96, 0.2, 0.03, 0, ty, 0.02);
        cyl(0.004, 0.13, 'y', -0.4, ty + 0.16, 0.03, dark, 4);
        cyl(0.004, 0.13, 'y', 0.4, ty + 0.16, 0.03, dark, 4);
        const tg = neon.text(SHARED.plates.smarter, {
          frame: F(0, ty, 0.06),
          box: { w: 0.86, h: 0.15 },
          gas: 'rung',
          id: `ladder/smarter-${i}`,
          radius: 0.0045,
        });
        ids.tag = tg.tubes;
      }
      // ×5 arrow from this PAYOUT plate up to the next
      if (this.o.x5 !== false && i < this.nPlates) {
        const ax = xR + L.plateGap / 2;
        box(0.44, 0.78, 0.03, ax, y + 0.5, -0.02);
        const chev: number[][] = [];
        for (let c = 0; c < 3; c++) {
          const cy = y + 0.58 + c * 0.14;
          chev.push([
            neon.tube(
              [new THREE.Vector3(ax - 0.13, cy - 0.07, 0.04), new THREE.Vector3(ax, cy + 0.04, 0.04), new THREE.Vector3(ax + 0.13, cy - 0.07, 0.04)],
              { gas: 'gold', radius: 0.0065, dive: 0.04 },
            ),
          ]);
        }
        const xt = neon.text(LADDER_COPY.x5, {
          frame: F(ax, y + 0.3, 0.04),
          box: { w: 0.36, h: 0.17 },
          gas: 'gold',
          id: `ladder/x5-${i}`,
          radius: 0.0055,
        });
        ids.x5 = chev;
        ids.x5Text = xt.tubes;
      }
      this.ids.push(ids);
    }
    neon.build();
    this.group.add(neon.group);
    const env = this.o.env;
    const steelMesh = new THREE.Mesh(mergeGeometries(steel, false)!, steelMaterial(env));
    const darkMesh = new THREE.Mesh(mergeGeometries(dark, false)!, steelMaterial(env, '#0A0A0C', 0.5));
    const clearMat = new THREE.MeshStandardMaterial({ color: '#AEB8C6', roughness: 0.15, metalness: 0, transparent: true, opacity: 0.35 });
    if (env) {
      clearMat.envMap = env;
      clearMat.envMapIntensity = 0.1;
    }
    const clearMesh = new THREE.Mesh(mergeGeometries(clear, false)!, clearMat);
    this.group.add(steelMesh, darkMesh, clearMesh);
    // bulbs
    if (bulbList.length) {
      const g = new THREE.SphereGeometry(0.021, 10, 8);
      this.bulbMat = new THREE.ShaderMaterial({
        vertexShader: BULB_VERT,
        fragmentShader: BULB_FRAG,
        uniforms: {
          uOn: { value: new Array(16).fill(0) },
          uT: { value: 0 },
          uRate: { value: 7 },
          uHot: { value: new THREE.Color('#FFF3D0') },
          uWarm: { value: new THREE.Color(LD.gold) },
          uGain: { value: 1 },
        },
      });
      const mesh = new THREE.InstancedMesh(g, this.bulbMat, bulbList.length);
      const aPlate = new Float32Array(bulbList.length);
      const aIdx = new Float32Array(bulbList.length);
      bulbList.forEach((b, k) => {
        mesh.setMatrixAt(k, b.m);
        aPlate[k] = b.plate;
        aIdx[k] = b.idx;
      });
      g.setAttribute('iPlate', new THREE.InstancedBufferAttribute(aPlate, 1));
      g.setAttribute('iIdx', new THREE.InstancedBufferAttribute(aIdx, 1));
      mesh.frustumCulled = false;
      this.bulbs = mesh;
      this.group.add(mesh);
    }
    if (this.o.lights !== false) {
      this.lightRung = new THREE.PointLight(LD.rung, 0, 0, 2);
      this.lightPay = new THREE.PointLight(LD.gold, 0, 0, 2);
      this.lightTop = new THREE.PointLight(LD.danger, 0, 0, 2);
      this.group.add(this.lightRung, this.lightPay, this.lightTop);
    }
  }

  /** the highest rung lit at frame time t under this state (0 = none) */
  topLit(s: LadderState, t: number) {
    const ft = s.frameT ?? t;
    let n = 0;
    for (let i = 1; i <= this.nRungs; i++) if (ft >= at(s.rungs, i)) n = i;
    return n;
  }

  update(cin: Cinema, t: number, s: LadderState = {}) {
    const ft = s.frameT ?? t;
    const neon = this.neon;
    const B = s.boom ?? 1;
    const sd = this.seed * 1000;
    let topRung = 0;
    let topPay = 0;
    let topTop = 0;
    let rungLv = 0;
    let payLv = 0;
    let topLv = 0;
    for (let i = 1; i <= this.nRungs; i++) {
      const t0 = at(s.rungs, i);
      const lv = strike(ft, t0, sd + i * 7.1) * B;
      neon.set(this.rungIds[i - 1], lv, warm(ft, t0));
      if (lv > 0.02) {
        topRung = i;
        rungLv = lv;
      }
    }
    const on = new Array(16).fill(0);
    for (let i = 1; i <= this.nPlates; i++) {
      const ids = this.ids[i - 1];
      const tp = at(s.payout, i);
      neon.set(ids.pScript, strike(ft, tp, sd + i * 3.3) * B);
      const nc = ids.pChars.length;
      const fill = Math.min(0.045, 0.42 / Math.max(1, nc));
      ids.pChars.forEach((g, k) => neon.set(g, strike(ft, tp + 0.08 + k * fill, sd + i * 11 + k * 1.7) * B));
      on[i - 1] = strike(ft, tp + 0.12 + nc * fill, sd + i * 5.9) * B;
      if (ft >= tp) {
        topPay = i;
        payLv = on[i - 1];
      }
      const tt = at(s.top, i);
      const tl = strike(ft, tt, sd + i * 2.9);
      neon.set(ids.tScript, tl * B);
      const keep = s.keep === i;
      ids.q.forEach((g, k) => {
        const sp = ft >= tt ? sputter(ft, sd + i * 7.31 + k * 19.7) : 0;
        neon.set(g, keep ? sp : sp * B);
      });
      if (ft >= tt) {
        topTop = i;
        topLv = tl * B * 0.5 + (ids.q.length ? 0.3 : 0);
      }
      neon.set(ids.tag, strike(ft, at(s.tags, i), sd + i * 4.1) * B, warm(ft, at(s.tags, i)));
      const td = at(s.dollars, i);
      ids.dollars.forEach((g, k) => neon.set(g, strike(ft, td + k * 0.06, sd + i * 9 + k) * B));
      const tx = at(s.x5, i);
      if (ids.x5.length) {
        const lit = ft >= tx;
        const head = Math.floor((ft - tx) * 7 + 1e-4) % 4; // the chevrons chase upward, then a beat dark
        ids.x5.forEach((g, c) => neon.set(g, lit ? (head === c || ft - tx < 0.4 ? strike(ft, tx + c * 0.07, sd + c) : 0.18) * B : 0));
        neon.set(ids.x5Text, strike(ft, tx, sd + i * 1.3) * B);
      }
    }
    neon.update(cin, ft, { gain: s.gain ?? 1, glass: s.glass ?? 1 });
    if (this.bulbMat) {
      const u = this.bulbMat.uniforms;
      u.uOn.value = on;
      u.uT.value = ft;
      u.uRate.value = s.chaseRate ?? 7;
      u.uGain.value = s.gain ?? 1;
    }
    const lg = s.lightGain ?? 1;
    const hw = LADDER.width / 2;
    if (this.lightRung) {
      const y = this.rungY(Math.max(1, topRung));
      this.lightRung.position.set(0, y + 0.3, 0.9);
      this.lightRung.intensity = 9 * rungLv * lg;
      this.lightRung.visible = rungLv > 0.01;
    }
    if (this.lightPay) {
      const i = Math.max(1, topPay);
      this.lightPay.position.set(-(hw + LADDER.plateGap) - this.payoutW[i - 1] / 2, this.rungY(i) + LADDER.plateLift, 1.4);
      this.lightPay.intensity = 16 * payLv * lg;
      this.lightPay.visible = payLv > 0.01;
    }
    if (this.lightTop) {
      const i = Math.max(1, topTop);
      this.lightTop.position.set(hw + LADDER.plateGap + LADDER.topW / 2, this.rungY(i) + LADDER.plateLift, 1.0);
      this.lightTop.intensity = 3 * topLv * lg;
      this.lightTop.visible = topLv > 0.01;
    }
  }

  /** a world point from ladder-local metres */
  local(x: number, y: number, z: number) {
    this.group.updateWorldMatrix(true, false);
    return new THREE.Vector3(x, y, z).applyMatrix4(this.group.matrixWorld);
  }
  private worldQuat() {
    this.group.updateWorldMatrix(true, false);
    const q = new THREE.Quaternion();
    this.group.matrixWorld.decompose(new THREE.Vector3(), q, new THREE.Vector3());
    return q;
  }
  private worldScale() {
    this.group.updateWorldMatrix(true, false);
    const s = new THREE.Vector3();
    this.group.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
    return s.x;
  }
  rungFrame(i: number) {
    return { pos: this.local(0, this.rungY(i), LADDER.rungZ), quat: this.worldQuat() };
  }
  plateFrame(i: number, which: 'payout' | 'top') {
    const hw = LADDER.width / 2;
    const k = this.worldScale();
    const y = this.rungY(i) + LADDER.plateLift;
    if (which === 'payout') {
      const W = this.payoutW[Math.max(0, Math.min(this.payoutW.length - 1, i - 1))];
      return { center: this.local(-(hw + LADDER.plateGap) - W / 2, y, 0.12), w: W * k, h: LADDER.plateH * k };
    }
    return { center: this.local(hw + LADDER.plateGap + LADDER.topW / 2, y, 0.12), w: LADDER.topW * k, h: LADDER.plateH * k };
  }
  flagFrame(i: number, side: 'left' | 'right' = 'left') {
    const x = (side === 'left' ? -1 : 1) * (LADDER.width / 2 + 0.12);
    return { pos: this.local(x, this.rungY(i) + 0.9, 0.06), quat: this.worldQuat() };
  }
  ringFrame() {
    return { pos: this.local(0, 0, 0.6), quat: this.worldQuat(), radius: 6 * this.worldScale() };
  }
}

// ---------------------------------------------------------------- framings (the camera rule: never look down)
function shotLocal(l: Ladder, p: [number, number, number], tg: [number, number, number], fov: number): Shot {
  const pos = l.local(...p);
  const target = l.local(...tg);
  if (target.y < pos.y) target.y = pos.y; // the camera rule
  return { pos, target, fov, focus: pos.distanceTo(target) };
}

export const framings = {
  /** rung i and both its plates, level, centred between PAYOUT and TOP RUNG?; u (0..1) drifts the camera */
  climb(l: Ladder, i: number, portrait: boolean, u = 0): Shot {
    const y = l.rungY(i);
    return portrait
      ? shotLocal(l, [-1.7 + u * 0.3, y + 0.4, 12.5 - u * 0.5], [-1.7, y + 1.4, 0], 50)
      : shotLocal(l, [-1.2 + u * 0.4, y + 0.3, 9.6 - u * 0.5], [-1.2, y + 0.8, 0], 34);
  },
  /** closer on rung i's two plates */
  plates(l: Ladder, i: number, portrait: boolean, u = 0): Shot {
    const y = l.rungY(i) + LADDER.plateLift;
    return portrait
      ? shotLocal(l, [-2.4 + u * 0.3, y, 6.4], [-2.4, y + 0.15, 0], 48)
      : shotLocal(l, [-1.4 + u * 0.3, y - 0.05, 5.6 - u * 0.25], [-1.4, y + 0.05, 0], 36);
  },
  /**
   * THE "IN THE DARK" FRAME (D's loop repeats it exactly, one rung higher): the climber on rung i alone in its
   * own pool of light, a little from below and to the right; rung i−1's lit PAYOUT at the lower left; the dark
   * rungs above rising into the cloud. u (0..1) is a slow push across the shot.
   */
  dark(l: Ladder, i: number, portrait: boolean, u = 0): Shot {
    const y = l.rungY(i);
    return portrait
      ? shotLocal(l, [-2.0 + u * 0.15, y - 1.0, 5.6 - u * 0.4], [-0.6, y + 1.9, 0], 56)
      : shotLocal(l, [-3.3 + u * 0.2, y - 0.9, 4.4 - u * 0.35], [-0.6, y + 1.2, 0], 46);
  },
};

/** the cloud's notches in the "In the dark" frame: its base above rung i, before the first "dark" and after each */
export const DARK_CLOUD = [3.2, 2.6, 2.15, 1.95, 1.8] as const;

/**
 * THE "IN THE DARK" SHOT, as a function of time (hook 1 at 44.66 on rung 5; D's loop "right back here" on
 * rung 6 by construction): the camera (framings.dark with u = the push across [tIn, tOut]) and the cloud's base,
 * which closes a notch on each time in `darks` (DARK_CLOUD). `cloudY` is WORLD y (pass it to A's night as the
 * cloud base, minus the roof's world y if that isn't 0); `cloudLocal` is ladder-local y.
 */
export function darkShot(l: Ladder, i: number, portrait: boolean, tIn: number, tOut: number, darks: number[], t: number, ft = t) {
  const u = Math.min(1, Math.max(0, (t - tIn) / Math.max(1e-6, tOut - tIn)));
  const shot = framings.dark(l, i, portrait, u);
  let k = 0;
  for (const d of darks) if (ft >= d) k++;
  const cloudLocal = l.rungY(i) + DARK_CLOUD[Math.min(k, DARK_CLOUD.length - 1)];
  return { shot, cloudLocal, cloudY: l.local(0, cloudLocal, 0).y, notch: k };
}

export function ladderShot(l: Ladder, kind: keyof typeof framings, i: number, portrait: boolean, u = 0): Shot {
  return framings[kind](l, i, portrait, u);
}
