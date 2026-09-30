import * as THREE from 'three';
import { BlockFont, blockMaterial, type BlockMaterial } from '../../../heroes/blocktype.ts';

/**
 * THE TYPE TUNNEL: a corridor whose walls, floor and ceiling are rows of
 * giant extruded letters. The camera stays near the origin looking down -z;
 * the rows slide toward +z by `travel` (each row wraps on its own phrase
 * period, so the corridor is endless and seamless). Rows can be blown
 * outward (reveal) or funnelled into a point ahead (collapse).
 */

export type Surface = 'L' | 'R' | 'F' | 'C';

interface Row {
  mesh: THREE.Mesh;
  mat: BlockMaterial;
  surface: Surface;
  slot: number;
  nSlots: number;
  /** phrase period in cap units (unscaled) */
  period: number;
  length: number;
  seed: number;
}

const BASIS: Record<Surface, [THREE.Vector3, THREE.Vector3, THREE.Vector3]> = {
  // [reading dir (local x), letter up (local y), face normal (local z)]
  L: [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)],
  R: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)],
  F: [new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)],
  C: [new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)],
};

export interface TunnelRowSpec {
  surface: Surface;
  slot: number;
  phrase: string;
  mode: number;
  emit?: number;
}

export interface TunnelPose {
  travel: number;
  /** half width / half height of the corridor */
  W: number;
  H: number;
  /** 0..1 rows blown outward (walls open) */
  open: number;
  /** 0..1 rows funnel to a point ahead */
  collapse: number;
  /** 0..1 the left / right wall parts (rows spread apart) for a glimpse outside */
  breachL?: number;
  breachR?: number;
  /** z of the far point the collapse funnels into */
  collapseZ: number;
  /** base letter size (cap height) */
  size: number;
  t: number;
}

export class TypeTunnel {
  readonly group = new THREE.Group();
  readonly rows: Row[] = [];
  /** visible corridor length ahead of the camera */
  reach = 170;
  behind = 14;

  constructor(font: BlockFont, specs: TunnelRowSpec[], private slotsPer: Record<Surface, number>) {
    const cache = new Map<string, { g: THREE.BufferGeometry; period: number; length: number }>();
    specs.forEach((s, i) => {
      const unit = s.phrase + '   ';
      let e = cache.get(unit);
      if (!e) {
        const period = font.layout(unit, 0.06).width + 0.06;
        // enough copies to cover reach + behind + one period at the smallest size
        const reps = Math.ceil((this.reach + this.behind) / (period * 0.9)) + 2;
        const { geometry, width } = font.word(unit.repeat(reps), { anchor: 0, tracking: 0.06 });
        e = { g: geometry, period, length: width };
        cache.set(unit, e);
      }
      const mat = blockMaterial({ mode: s.mode, emit: s.emit ?? 0, chars: true, lineFreq: 12, fogDensity: 0.022, rimAmt: 0.7 });
      mat.uniforms.uSeed.value = i * 7.31;
      const mesh = new THREE.Mesh(e.g, mat);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      this.rows.push({ mesh, mat, surface: s.surface, slot: s.slot, nSlots: slotsPer[s.surface], period: e.period, length: e.length, seed: i });
    });
  }

  update(P: TunnelPose, perRow?: (r: Row, m: BlockMaterial) => void) {
    const m = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    for (const r of this.rows) {
      const [bx, by, bz] = BASIS[r.surface];
      const side = r.surface === 'L' || r.surface === 'R';
      const span = side ? P.H : P.W;
      const n = this.slotsPer[r.surface];
      // slot centres spread across the surface
      const pitch = (2 * span) / n;
      const size = Math.min(P.size, pitch * 0.8);
      const c = -span + pitch * (r.slot + 0.5);
      const period = r.period * size;
      const off = ((P.travel % period) + period) % period;
      // where the row's letter-centre line sits across the corridor
      const across = new THREE.Vector3();
      if (r.surface === 'L') across.set(-P.W, c, 0);
      if (r.surface === 'R') across.set(P.W, c, 0);
      if (r.surface === 'F') across.set(c, -P.H, 0);
      if (r.surface === 'C') across.set(c, P.H, 0);
      // breach: the rows of one wall slide apart from the middle
      const br = r.surface === 'L' ? P.breachL ?? 0 : r.surface === 'R' ? P.breachR ?? 0 : 0;
      if (br > 0) {
        const mid = (n - 1) / 2;
        const k = r.slot - mid;
        across.y += (k === 0 ? 1 : Math.sign(k)) * br * span * (0.75 + 0.15 * Math.abs(k));
        across.x += (r.surface === 'L' ? -1 : 1) * br * 1.5;
      }
      // open: rows fly outward, tumbling a little
      const o = P.open;
      if (o > 0) {
        const outward = bz.clone().multiplyScalar(-1);
        const k = o * o * (18 + 14 * ((r.seed * 0.618) % 1));
        across.addScaledVector(outward, k);
      }
      // collapse: every row funnels toward the axis
      const cl = P.collapse;
      if (cl > 0) {
        const k = Math.pow(cl, 1.6);
        across.x *= 1 - k;
        across.y *= 1 - k;
      }
      // local origin: the row's reading start, centred on its letter height
      pos.copy(across).addScaledVector(by, -0.5 * size);
      // reading start so the row spans from behind the camera into the distance
      const zStart = r.surface === 'R' ? -(r.length * size - this.behind) + off : this.behind + off;
      pos.z = zStart + (cl > 0 ? P.collapseZ * cl * cl * 0.0 : 0);
      m.makeBasis(bx, by, bz);
      const s = size * (1 - 0.9 * Math.pow(cl, 2.2));
      m.scale(new THREE.Vector3(s, s, s * (1 + 0.8 * o)));
      if (o > 0) {
        const tumble = new THREE.Matrix4().makeRotationAxis(bx, o * o * ((r.seed % 2) * 2 - 1) * 0.5);
        m.premultiply(tumble);
      }
      m.setPosition(pos);
      if (cl > 0) {
        // squeeze depth toward the far point: z' = zc + (z - zc) * (1 - cl)
        const zc = P.collapseZ;
        const sq = new THREE.Matrix4().makeTranslation(0, 0, zc).multiply(new THREE.Matrix4().makeScale(1, 1, 1 - 0.9 * Math.pow(cl, 1.4))).multiply(new THREE.Matrix4().makeTranslation(0, 0, -zc));
        m.premultiply(sq);
        // and the whole corridor wrings itself into a vortex as it folds
        m.premultiply(new THREE.Matrix4().makeRotationZ(cl * 3.4 * (r.slot % 2 ? 1 : 0.75)));
      }
      r.mesh.matrix.copy(m);
      r.mesh.matrixWorldNeedsUpdate = true;
      r.mat.uniforms.uTime.value = P.t;
      perRow?.(r, r.mat);
    }
  }
}

/**
 * Speed streaks: points that rush past the camera with the travel (the
 * accumulation shutter stretches them into streaks), self-defocusing like
 * the Dust motes.
 */
export class Streaks {
  readonly points: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  constructor(lens: Record<string, THREE.IUniform>, n = 2200, box = new THREE.Vector3(14, 10, 180)) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    const h = (i: number, k: number) => {
      const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (h(i, 1) - 0.5) * box.x;
      pos[i * 3 + 1] = (h(i, 2) - 0.5) * box.y;
      pos[i * 3 + 2] = h(i, 3) * box.z;
      seed[i] = h(i, 4);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...lens, uTravel: { value: 0 }, uLen: { value: box.z }, uColor: { value: new THREE.Color(0.8, 0.85, 1.0) }, uAmt: { value: 1 }, uSquash: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uTravel, uLen, uFocus, uCoC, uPxH, uSquash;
        uniform mat4 uBaseView, uBaseProj; varying float vA; varying float vSoft;
        void main(){
          vec3 p = position;
          p.z = mod(p.z + uTravel*(0.7 + 0.6*seed), uLen) - uLen + 12.0;
          p.xy *= uSquash;
          vec4 mv = uBaseView * modelMatrix * vec4(p, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.2, -mv.z);
          float core = (0.5 + 1.2*seed) * uPxH * 0.0022 / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 48.0);
          vA = (0.3 + 0.7*fract(seed*7.3)) * clamp((core*core)/(size*size), 0.0, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          if(z < 0.5) vA = 0.0;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uAmt; varying float vA; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = sqrt(dot(c,c))*2.0; if(r>1.0) discard;
          float fall = mix(1.0 - r*r, 0.85, vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
          gl_FragColor = vec4(uColor*vA*uAmt*fall*2.5, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
  }
}

/** a soft HDR glow disc (the light at the end of the tunnel), additive, depth-tested */
export function glowDisc(color = new THREE.Color(0.6, 0.75, 1.4), size = 30) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uAmt: { value: 1 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uAmt; varying vec2 vUv;
      void main(){
        float r = length(vUv - 0.5) * 2.0;
        float g = exp(-r*r*5.0)*0.6 + exp(-r*r*40.0)*1.6 + exp(-r*3.0)*0.15;
        g *= 1.0 - smoothstep(0.85, 1.0, r);
        gl_FragColor = vec4(uColor * g * uAmt, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  m.frustumCulled = false;
  return m;
}
