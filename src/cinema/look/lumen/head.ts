import * as THREE from 'three';
import { Star } from './forms.ts';

/**
 * LUMEN HEAD: a head sculpted in code from a smooth union of ellipsoids
 * (cranium, face mass, jaw, chin, cheekbones, brow, nose, lips), read as a
 * star-shaped surface round the head centre. Its outline comes from the
 * contour extractor; the face is drawn on it as designed, animated strokes.
 *
 * Head space: origin at the head centre, +Z out of the face, +Y up, +X the
 * character's left. Face features are placed in a front-on (u, v) plane and
 * shot onto the surface along -Z (Star.front), so they wrap the form and
 * foreshorten correctly in three-quarter views.
 *
 * Expression (all 0 = neutral; see Expr): the jaw rotates the lower face about
 * a hinge near the ear (the mesh deforms, the chin drops), the lips are curves
 * shaped by viseme channels, the eyes are lids + an iris ring clipped by the
 * lids + a catchlight, the brows are tapered strokes.
 */

export interface Ell {
  c: [number, number, number];
  r: [number, number, number];
  /** smooth-union radius with the shape so far (metres) */
  k?: number;
}

export interface HeadDesign {
  parts: Ell[];
  eye: {
    u: number; v: number; hw: number; up: number; lo: number;
    /** outer corner height relative to the inner (+ = up) */
    tilt: number;
    /** upper lid peak position 0..1 from the inner corner */
    peak: number;
    lash: number; crease: number;
    iris: number;
    /** colour multiplier of the iris ring */
    irisCol: [number, number, number];
    /** colour of the catchlight (what the eye reflects) */
    catch?: [number, number, number];
    /** a faint line under the eye (tiredness) */
    bags?: number;
    /** laugh lines at the outer corner when squinting */
    crows?: number;
  };
  brow: { dv: number; hw: number; arch: number; tilt: number; w: number };
  mouth: { v: number; hw: number; lipLo: number; bow: number; /** the upper lip's outline (cupid's bow) */ lipLine?: number };
  nose: { tipV: number; wing: number };
  ear: { yaw: number; pitch: number; ry: number; rp: number };
  jaw: { hy: number; hz: number; max: number };
  /** smile-line strength (nasolabial folds when smiling) */
  folds: number;
}

/** expression channels; every field optional, 0 = neutral */
export interface Expr {
  /** jaw opening 0..1 */
  jaw?: number;
  /** -1 pucker … +1 spread */
  wide?: number;
  /** -1 frown … +1 smile (corners) */
  smile?: number;
  /** lips pressed (M/B/P) 0..1 */
  press?: number;
  /** upper teeth showing 0..1 */
  teeth?: number;
  /** lower lip tucked under the upper teeth (F/V) 0..1 */
  tuck?: number;
  /** lips rounded and pushed forward (O/U/W) 0..1 */
  round?: number;
  /** 0 open … 1 shut */
  blink?: number;
  /** upper-lid droop (tired) 0..1 */
  lid?: number;
  /** cheeks raised, lower lids up (smiling eyes) 0..1 */
  squint?: number;
  /** eyes wide (surprise) 0..1 */
  wideEye?: number;
  /** gaze in head space: x (+ = character's left), y (+ = up), each about -1..1 */
  gaze?: [number, number];
  /** both brows up/down -1..1 */
  browUp?: number;
  /** inner corners up (worry, +) / down (anger, -) */
  browIn?: number;
  /** brows pulled together 0..1 */
  browKnit?: number;
  /** one brow up (+ left, - right) */
  browAsym?: number;
  /** cheek warmth on top of the design's resting amount */
  blush?: number;
}

export interface FeatureLine {
  /** points in head space */
  p: THREE.Vector3[];
  /** width per point (design px) */
  w: number[];
  /** colour multiplier */
  col?: [number, number, number];
  intensity?: number;
  /** a dot instead of a line (p[0]) */
  dot?: number;
  closed?: boolean;
  /** halo amount (default 1) */
  glow?: number;
}

function smax(a: number, b: number, k: number) {
  if (k <= 0) return Math.max(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

/** distance from the origin along unit dir d to the far side of an ellipsoid (0 if the ray misses) */
function exitDist(dx: number, dy: number, dz: number, e: Ell) {
  const [cx, cy, cz] = e.c;
  const [rx, ry, rz] = e.r;
  const a = (dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rz) ** 2;
  const b = -2 * ((dx * cx) / (rx * rx) + (dy * cy) / (ry * ry) + (dz * cz) / (rz * rz));
  const c = (cx / rx) ** 2 + (cy / ry) ** 2 + (cz / rz) ** 2 - 1;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return 0;
  const t = (-b + Math.sqrt(disc)) / (2 * a);
  return Math.max(0, t);
}

export function headRadial(parts: Ell[]) {
  return (x: number, y: number, z: number) => {
    let r = exitDist(x, y, z, parts[0]);
    for (let i = 1; i < parts.length; i++) {
      const e = parts[i];
      const t = exitDist(x, y, z, e);
      if (t > 0) r = smax(r, t, e.k ?? 0.006);
    }
    return r;
  };
}

const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** a 0..1..0 hump peaking at `peak` */
const hump = (s: number, peak: number) => {
  const g = s < peak ? 0.5 * (s / peak) : 0.5 + 0.5 * ((s - peak) / (1 - peak));
  return Math.sin(Math.PI * Math.min(1, Math.max(0, g)));
};

const _q = new THREE.Vector3();

export class Head {
  readonly star: Star;
  readonly geom: THREE.BufferGeometry;
  private restPos: Float32Array;
  private restNrm: Float32Array;
  private jawW: Float32Array;
  readonly defPos: Float32Array;
  readonly defNrm: Float32Array;
  private jawAngle = 0;

  constructor(readonly d: HeadDesign, lat = 56, lon = 72) {
    this.star = new Star(headRadial(d.parts));
    this.geom = this.star.geometry(lat, lon);
    this.restPos = (this.geom.getAttribute('position').array as Float32Array).slice();
    this.restNrm = (this.geom.getAttribute('normal').array as Float32Array).slice();
    const n = this.restPos.length / 3;
    this.jawW = new Float32Array(n);
    for (let i = 0; i < n; i++) this.jawW[i] = this.meshJawW(this.restPos[i * 3 + 1], this.restPos[i * 3 + 2]);
    this.defPos = this.restPos.slice();
    this.defNrm = this.restNrm.slice();
  }

  /** how much a head-space point follows the jaw */
  meshJawW(y: number, z: number) {
    const m = this.d.mouth.v;
    return sm(m - 0.004, m - 0.02, y) * sm(-0.05, 0.025, z);
  }

  /** rotate p about the jaw hinge by the current angle, weighted */
  jawMove(p: THREE.Vector3, w: number) {
    if (w <= 0 || this.jawAngle === 0) return p;
    const a = this.jawAngle * w;
    const { hy, hz } = this.d.jaw;
    const y = p.y - hy, z = p.z - hz;
    const c = Math.cos(a), s = Math.sin(a);
    p.y = hy + y * c - z * s;
    p.z = hz + y * s + z * c;
    return p;
  }

  /** deform the mesh for this jaw opening (0..1); returns true if changed */
  setJaw(jaw: number) {
    const a = jaw * this.d.jaw.max;
    if (Math.abs(a - this.jawAngle) < 1e-5) return false;
    this.jawAngle = a;
    const P = this.restPos, N = this.restNrm, W = this.jawW;
    const { hy, hz } = this.d.jaw;
    for (let i = 0; i < W.length; i++) {
      const o = i * 3;
      const w = W[i];
      if (w <= 0) {
        this.defPos[o] = P[o]; this.defPos[o + 1] = P[o + 1]; this.defPos[o + 2] = P[o + 2];
        this.defNrm[o] = N[o]; this.defNrm[o + 1] = N[o + 1]; this.defNrm[o + 2] = N[o + 2];
        continue;
      }
      const aa = a * w;
      const c = Math.cos(aa), s = Math.sin(aa);
      const y = P[o + 1] - hy, z = P[o + 2] - hz;
      this.defPos[o] = P[o];
      this.defPos[o + 1] = hy + y * c - z * s;
      this.defPos[o + 2] = hz + y * s + z * c;
      const ny = N[o + 1], nz = N[o + 2];
      this.defNrm[o] = N[o];
      this.defNrm[o + 1] = ny * c - nz * s;
      this.defNrm[o + 2] = ny * s + nz * c;
    }
    return true;
  }

  /** a face point from the front plane, following the jaw by weight w (default: the mesh's) */
  fp(u: number, v: number, lift = 0, w?: number) {
    const p = this.star.front(u, v, lift);
    return this.jawMove(p, w ?? this.meshJawW(p.y, p.z));
  }

  /** the face's strokes for this expression (head space) */
  features(e: Expr, out: FeatureLine[], cam?: THREE.Vector3) {
    const d = this.d;
    const blink = e.blink ?? 0, lid = e.lid ?? 0, squint = e.squint ?? 0, wideEye = e.wideEye ?? 0;
    const open = Math.max(0, (1 - blink) * (1 - 0.42 * lid) * (1 + 0.28 * wideEye) * (1 - 0.72 * squint));
    const gaze = e.gaze ?? [0, 0];
    for (const sg of [1, -1]) {
      const E = d.eye;
      const u0 = sg * E.u;
      const uAt = (s: number) => u0 + sg * (-E.hw + 2 * E.hw * s);
      const vc = (s: number) => E.v + E.tilt * (s - 0.5) + squint * 0.0016;
      const vLo = (s: number) => vc(s) - E.lo * hump(s, 0.58) * (1 - 1.9 * squint);
      const vUp = (s: number) => vc(s) + E.up * hump(s, E.peak) * open + (vLo(s) - vc(s)) * (1 - Math.min(1, open)) - (open > 1 ? 0 : 0);
      // eyeball bulge
      const bulge = (s: number) => 0.0032 * Math.sin(Math.PI * Math.min(1, Math.max(0, s)));
      // upper lid (the lash line)
      const up: THREE.Vector3[] = [];
      const upW: number[] = [];
      const N = 22;
      const sEnd = 1 + 0.1 * E.lash;
      for (let i = 0; i <= N; i++) {
        const s = -0.04 + (sEnd + 0.04) * (i / N);
        let v = vUp(Math.min(1, s));
        let u = uAt(s);
        if (s > 1) {
          // the flick: out and up past the outer corner
          const k = (s - 1) / 0.1;
          v = vUp(1) + 0.0026 * k * k + 0.0008 * k;
          u = uAt(1) + sg * 0.0035 * k;
        }
        up.push(this.fp(u, v, bulge(s) + 0.0012, 0));
        const thick = 0.6 + 0.9 * hump(Math.min(1, Math.max(0, s)), 0.68);
        upW.push(s > 1 ? thick * (1 - 0.8 * ((s - 1) / 0.1)) : thick);
      }
      out.push({ p: up, w: upW, intensity: 1.15 });
      // lower lid: thin, outer two thirds, fading as the eye closes
      const loVis = Math.min(1, open * 1.4) * (1 - 0.3 * squint) + squint * 0.6;
      if (loVis > 0.05) {
        const lo: THREE.Vector3[] = [];
        const loW: number[] = [];
        for (let i = 0; i <= 14; i++) {
          const s = 0.42 + 0.52 * (i / 14);
          lo.push(this.fp(uAt(s), vLo(s) - 0.0004, bulge(s) * 0.7 + 0.0008, 0));
          loW.push(0.4 * Math.sin(Math.PI * (i / 14)) + 0.04);
        }
        out.push({ p: lo, w: loW, intensity: 0.4 * loVis });
      }
      // under-eye line: tired
      if ((E.bags ?? 0) > 0 && open > 0.3) {
        const bg: THREE.Vector3[] = [];
        const bw: number[] = [];
        for (let i = 0; i <= 10; i++) {
          const s = 0.28 + 0.6 * (i / 10);
          bg.push(this.fp(uAt(s), vLo(s) - 0.0042 - 0.0008 * hump(s, 0.55) + squint * 0.0016, 0.001, 0));
          bw.push(0.34 * Math.sin(Math.PI * (i / 10)) + 0.03);
        }
        out.push({ p: bg, w: bw, intensity: 0.28 * (E.bags ?? 0) });
      }
      // laugh lines fanning from the outer corner
      if ((E.crows ?? 0) > 0 && squint > 0.25) {
        for (const [dv, ang] of [[0.0012, 0.35], [-0.0014, -0.15], [-0.0036, -0.55]]) {
          const cp: THREE.Vector3[] = [];
          const cw: number[] = [];
          for (let i = 0; i <= 5; i++) {
            const k = i / 5;
            cp.push(this.fp(uAt(1) + sg * (0.0035 + 0.006 * k), vc(1) + dv + Math.sin(ang) * 0.004 * k, 0.001, 0));
            cw.push(0.42 * (1 - k) + 0.06);
          }
          out.push({ p: cp, w: cw, intensity: 0.42 * (E.crows ?? 0) * Math.min(1, (squint - 0.25) * 2.5) });
        }
      }
      // crease above the lid
      if (E.crease > 0 && open > 0.35) {
        const cr: THREE.Vector3[] = [];
        const crW: number[] = [];
        for (let i = 0; i <= 12; i++) {
          const s = 0.22 + 0.72 * (i / 12);
          cr.push(this.fp(uAt(s), vc(s) + E.up * hump(s, E.peak) * Math.max(open, 0.7) + 0.0034 + 0.001 * hump(s, 0.5), 0.002, 0));
          crW.push(0.36 * Math.sin(Math.PI * (i / 12)) + 0.04);
        }
        out.push({ p: cr, w: crW, intensity: 0.42 * E.crease * Math.min(1, (open - 0.35) * 3) });
      }
      // iris ring clipped by the lids, and its catchlight
      if (open > 0.08) {
        const ri = E.iris * (1 + 0.06 * wideEye);
        const cu = u0 + sg * 0.0006 + gaze[0] * E.hw * 0.42;
        const cv = E.v - 0.0006 + gaze[1] * E.up * 0.3 - squint * 0.0006;
        const sOf = (u: number) => (sg * (u - u0) + E.hw) / (2 * E.hw);
        const M = 40;
        let run: THREE.Vector3[] = [];
        let runW: number[] = [];
        const flush = () => {
          if (run.length > 1) out.push({ p: run, w: runW, col: E.irisCol, intensity: 0.95, glow: 0.4 });
          run = [];
          runW = [];
        };
        // start the loop at the bottom so a lid cut never splits the visible arc
        for (let i = 0; i <= M; i++) {
          const a = -Math.PI / 2 + (i / M) * Math.PI * 2;
          const u = cu + Math.cos(a) * ri, v = cv + Math.sin(a) * ri;
          const s = sOf(u);
          const inside = s > 0.02 && s < 0.98 && v < vUp(s) - 0.0007 && v > vLo(s) + 0.0003;
          if (inside) {
            run.push(this.fp(u, v, bulge(s) + 0.0016, 0));
            runW.push(0.62);
          } else flush();
        }
        flush();
        // catchlight: up and toward the key
        const lu = cu - sg * 0.0 + ri * 0.38 * (sg > 0 ? -1 : -1), lv = cv + ri * 0.42;
        const ls = sOf(lu);
        if (lv < vUp(ls) - 0.0006 && lv > vLo(ls)) out.push({ p: [this.fp(lu, lv, bulge(ls) + 0.002, 0)], w: [1], dot: 2.2, intensity: 1.6, col: E.catch });
      }
      // brow
      {
        const B = d.brow;
        const br: THREE.Vector3[] = [];
        const bw: number[] = [];
        const bUp = (e.browUp ?? 0) + (e.browAsym ?? 0) * sg * 0.9;
        const bIn = e.browIn ?? 0;
        const knit = e.browKnit ?? 0;
        for (let i = 0; i <= 16; i++) {
          const s = i / 16;
          let u = u0 + sg * (-B.hw * 0.92 + 2 * B.hw * s) - sg * knit * 0.0042 * Math.pow(1 - s, 1.5);
          const v =
            E.v + B.dv + B.arch * hump(s, 0.6) + B.tilt * (s - 0.5) + bUp * 0.0042 + bIn * 0.0045 * Math.pow(1 - s, 1.6) - knit * 0.0016 * Math.pow(1 - s, 2) + squint * 0.0012 - bIn * 0.001 * s;
          u += 0;
          br.push(this.fp(u, v, 0.0016, 0));
          bw.push(B.w * (s < 0.1 ? 0.7 + 0.3 * (s / 0.1) : 1 - 0.88 * Math.pow((s - 0.1) / 0.9, 1.3)));
        }
        out.push({ p: br, w: bw, intensity: 1.05 });
      }
    }
    this.nose(out, e, cam);
    this.mouth(e, out);
    this.ears(out);
  }

  private nose(out: FeatureLine[], e: Expr, cam?: THREE.Vector3) {
    // one hook on the far side of the nose (the line an artist draws); straight on, both whisper
    const side = cam ? Math.max(-1, Math.min(1, (cam.x / Math.max(0.05, cam.z)) * 2.2)) : 0;
    const d = this.d;
    const t = d.nose.tipV;
    const W = d.nose.wing;
    const sq = (e.smile ?? 0) > 0 ? (e.smile ?? 0) * 0.0012 : 0;
    for (const sg of [1, -1]) {
      const far = Math.max(0, -sg * side);
      const k = 0.12 + 0.75 * far + 0.25 * Math.max(0, 1 - Math.abs(side) * 3);
      if (k < 0.15) continue;
      const ctrl: [number, number][] = [
        [0.3, 0.0062], [0.78, 0.0022], [0.98, -0.0016], [0.72, -0.0046], [0.32, -0.0054],
      ];
      const pts: THREE.Vector3[] = [];
      const w: number[] = [];
      const n = 14;
      for (let i = 0; i <= n; i++) {
        const f = (i / n) * (ctrl.length - 1);
        const j = Math.min(ctrl.length - 2, Math.floor(f));
        const u = f - j;
        const g = (q: number) => ctrl[Math.max(0, Math.min(ctrl.length - 1, q))];
        const cr = (a0: number, b0: number, c0: number, d0: number) => 0.5 * (2 * b0 + (-a0 + c0) * u + (2 * a0 - 5 * b0 + 4 * c0 - d0) * u * u + (-a0 + 3 * b0 - 3 * c0 + d0) * u * u * u);
        const uu = cr(g(j - 1)[0], g(j)[0], g(j + 1)[0], g(j + 2)[0]);
        const vv = cr(g(j - 1)[1], g(j)[1], g(j + 1)[1], g(j + 2)[1]);
        pts.push(this.fp(sg * uu * W, t + vv + sq, 0.0012 + 0.003 * far, 0));
        w.push(0.85 * Math.sin(Math.PI * Math.min(1, 0.06 + 0.94 * (i / n))) + 0.08);
      }
      out.push({ p: pts, w, intensity: Math.min(1, k) });
    }
  }

  private mouth(e: Expr, out: FeatureLine[]) {
    const d = this.d;
    const M = d.mouth;
    const jaw = Math.max(0, e.jaw ?? 0), wide = e.wide ?? 0, smile = e.smile ?? 0, press = e.press ?? 0;
    const teeth = e.teeth ?? 0, tuck = e.tuck ?? 0, round = e.round ?? 0;
    const hw = M.hw * (1 + 0.2 * wide + 0.1 * Math.max(0, smile) - 0.36 * round);
    const lift = smile * 0.0042;
    const lipLift = 0.0012 + round * 0.0045;
    // the line where the lips meet / the upper inner edge
    const vU = (s: number) => M.v + M.bow * (1 - s * s) * (1 - press * 0.7) + lift * Math.pow(Math.abs(s), 2.2) + jaw * 0.0018 * (1 - s * s) + round * 0.0022 * (1 - s * s) + teeth * 0.0012 * (1 - s * s);
    // lower inner edge before the jaw moves it (round and open shapes bow it down)
    const sepRest = (round * 0.0035 + tuck * -0.0) * Math.pow(Math.max(0, 1 - s2(0)), 1);
    void sepRest;
    const vL = (s: number) => vU(s) - (round * 0.0042 + jaw * 0.0016) * Math.pow(Math.max(0, 1 - s * s), 0.8) + tuck * 0.0005;
    const jawW = (s: number) => Math.pow(Math.max(0, 1 - Math.abs(s) ** 2.2), 0.55) * (1 - tuck * 0.8);
    const lipW = (s: number) => Math.pow(Math.max(0, 1 - Math.abs(s) ** 2.4), 0.5);
    const Nm = 24;
    const upper: THREE.Vector3[] = [];
    const lower: THREE.Vector3[] = [];
    const uw: number[] = [];
    const lw: number[] = [];
    for (let i = 0; i <= Nm; i++) {
      const s = -1 + 2 * (i / Nm);
      const u = s * hw;
      upper.push(this.fp(u, vU(s), lipLift * lipW(s) + 0.001, 0.05 * lipW(s)));
      lower.push(this.fp(u, vL(s), lipLift * lipW(s) + 0.001, jawW(s)));
      const cw = 0.35 + 0.65 * Math.pow(lipW(s), 0.6);
      uw.push(cw * (1 + press * 0.35));
      lw.push(cw);
    }
    // is the mouth open? compare the middle gap
    const gap = upper[Nm / 2].distanceTo(lower[Nm / 2]);
    const lipCol: [number, number, number] = [1.0, 0.78, 0.74];
    if (gap > 0.0022) {
      // one closed loop: upper edge left→right, lower edge right→left
      const loop = [...upper, ...lower.slice(1, -1).reverse()];
      const lwid = [...uw, ...lw.slice(1, -1).reverse()];
      out.push({ p: loop, w: lwid.map((x) => x * 1.05), col: lipCol, intensity: 1.15, closed: true });
      // upper teeth edge inside the opening
      if (teeth > 0.05) {
        const tp: THREE.Vector3[] = [];
        const tw: number[] = [];
        for (let i = 0; i <= 14; i++) {
          const s = -0.78 + 1.56 * (i / 14);
          tp.push(this.fp(s * hw, vU(s) - 0.0034 - 0.0006 * (1 - s * s), 0.0014, 0.05));
          tw.push(0.55 * Math.sin(Math.PI * (i / 14)) + 0.05);
        }
        const room = Math.min(1, (gap - 0.004) / 0.004);
        if (room > 0) out.push({ p: tp, w: tw, intensity: 0.8 * teeth * room, col: [1, 0.96, 0.92] });
      }
    } else {
      out.push({ p: upper, w: uw.map((x) => x * 1.1), col: lipCol, intensity: 1.1 });
    }
    // the upper lip's outline: a faint cupid's bow
    if ((M.lipLine ?? 0) > 0) {
      const p: THREE.Vector3[] = [];
      const w: number[] = [];
      for (let i = 0; i <= 16; i++) {
        const s = -0.8 + 1.6 * (i / 16);
        const bowV = 0.0045 - 0.0009 * Math.exp(-(s * s) / 0.01) + 0.0007 * Math.exp(-((Math.abs(s) - 0.22) ** 2) / 0.01) - 0.0026 * s * s;
        p.push(this.fp(s * hw * 0.92, vU(s) + bowV + jaw * 0.001, 0.0016, 0.03));
        w.push(0.42 * Math.sin(Math.PI * (i / 16)) + 0.03);
      }
      out.push({ p, w, intensity: (M.lipLine ?? 0) * (1 - press * 0.5), col: [1.0, 0.78, 0.74] });
    }
    // corner ticks when smiling
    if (smile > 0.15) {
      for (const sg of [1, -1]) {
        const c0 = upper[sg > 0 ? Nm : 0];
        const p: THREE.Vector3[] = [];
        const w: number[] = [];
        for (let i = 0; i <= 5; i++) {
          const k = i / 5;
          p.push(this.fp(sg * (hw + 0.0016 + 0.0016 * k), vU(1) + 0.0004 + 0.0028 * k * k, 0.0012, 0.1));
          w.push(0.5 * (1 - k) + 0.1);
        }
        void c0;
        out.push({ p, w, intensity: 0.65 * Math.min(1, (smile - 0.15) * 2), col: lipCol });
      }
    }
    // lower lip shadow (a short arc under the lower lip; follows the jaw)
    {
      const p: THREE.Vector3[] = [];
      const w: number[] = [];
      const ll = M.lipLo * (1 - press * 0.35) * (1 - tuck * 0.5);
      for (let i = 0; i <= 10; i++) {
        const s = -0.36 + 0.72 * (i / 10);
        p.push(this.fp(s * hw * 0.9, vL(s * 0.9) - ll - 0.001 * (1 - 7 * s * s), 0.001, 1 - tuck * 0.7));
        w.push(0.42 * Math.sin(Math.PI * (i / 10)) + 0.04);
      }
      out.push({ p, w, intensity: 0.5 });
    }
    // smile folds
    const fold = d.folds * Math.max(0, smile - 0.1);
    if (fold > 0.02) {
      for (const sg of [1, -1]) {
        const p: THREE.Vector3[] = [];
        const w: number[] = [];
        for (let i = 0; i <= 10; i++) {
          const k = i / 10;
          const u = sg * (d.nose.wing + 0.006 + 0.008 * k + 0.004 * Math.sin(k * Math.PI) + 0.002 * smile);
          const v = d.nose.tipV - 0.002 - 0.021 * k;
          p.push(this.fp(u, v, 0.0014, k * 0.4));
          w.push(0.5 * Math.sin(Math.PI * Math.min(1, k * 1.1)) + 0.04);
        }
        out.push({ p, w, intensity: 0.55 * Math.min(1, fold * 1.6) });
      }
    }
  }

  private ears(out: FeatureLine[]) {
    const E = this.d.ear;
    for (const sg of [1, -1]) {
      const p: THREE.Vector3[] = [];
      const w: number[] = [];
      for (let i = 0; i <= 18; i++) {
        const k = i / 18;
        const a = Math.PI * (0.62 - 1.55 * k);
        const yaw = sg * (E.yaw - Math.cos(a) * E.ry * 0.5 + 0.0);
        const pitch = E.pitch + Math.sin(a) * E.rp;
        const lift = 0.009 * Math.sin(Math.PI * Math.min(1, k * 1.05)) + 0.002;
        p.push(this.star.ang(yaw + sg * Math.cos(a) * E.ry, pitch, lift));
        w.push(0.85 * Math.sin(Math.PI * Math.min(1, 0.08 + k * 0.9)) + 0.1);
      }
      out.push({ p, w, intensity: 0.85 });

    }
  }

  /** the outward normal at a head-space point (for lighting) */
  normal(p: THREE.Vector3, out = new THREE.Vector3()) {
    return this.star.normalAt(_q.copy(p), out);
  }
}

function s2(x: number) {
  return x * x;
}
