import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * THE WRIGHT MACHINES, engraved: the 1901 glider and the 1903 Flyer, plus the
 * 60-foot launch rail. Real proportions (metres), built procedurally:
 *
 *  1903 Flyer: biplane wings 12.3 m span x 1.98 m chord, 1.83 m gap, arched
 *  tips (anhedral droop), ribs every 0.3 m in muslin, spruce struts and wire
 *  cross-bracing; the biplane canard elevator out front with its two
 *  half-moon "blinkers"; twin rudders on outriggers at the back; two
 *  counter-rotating 2.6 m pusher propellers driven by bicycle chains from the
 *  12 hp engine on the lower wing; skids; the pilot lies prone beside the
 *  engine (a dark silhouette, no face).
 *  1901 glider: 6.7 m x 2.1 m, deep camber, single front elevator, no tail.
 *
 * Frame: nose +x, up +y, span z. Origin: lower wing, mid chord, centre span.
 *
 * Materials (one shader, four kinds): spruce (grain lines along each member,
 * thick in the light), muslin (rib lines, weave hatch, glowing when backlit
 * with the ribs as shadows), metal (dark, specular), and the silhouette.
 */

export function flyerUniforms() {
  return {
    uKey: { value: new THREE.Vector3(-0.5, 0.4, 0.6).normalize() },
    uKeyCol: { value: new THREE.Color(1.0, 0.95, 0.88) },
    uKeyI: { value: 1.2 },
    uRim: { value: new THREE.Color(0.25, 0.4, 0.8) },
    uRimI: { value: 0.5 },
    uAmb: { value: new THREE.Color(0.05, 0.055, 0.07) },
    uFog: { value: new THREE.Color(0.1, 0.11, 0.14) },
    uFogD: { value: 0.004 },
    uBack: { value: 0.9 },
    uTime: { value: 0 },
    uFade: { value: 1 },
    uBlue: { value: 0 },
    /** 0 engraved bone, 1 real materials: varnished spruce, off-white muslin with a sheen */
    uReal: { value: 0 },
  };
}
export type FlyerU = ReturnType<typeof flyerUniforms>;

type Kind = 0 | 1 | 2 | 3; // wood, cloth, metal, silhouette

export function flyerMaterial(U: FlyerU, kind: Kind) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U },
    defines: { KIND: kind },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aGrain; attribute vec3 aCloth;
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vGrain; varying vec3 vCloth;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vO = position;
        vN = normalize(mat3(modelMatrix) * normal);
        vGrain = aGrain; vCloth = aCloth;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uKey, uKeyCol, uRim, uAmb, uFog;
      uniform float uKeyI, uRimI, uFogD, uBack, uTime, uFade, uBlue, uReal;
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vGrain; varying vec3 vCloth;
      float lines(float f, float w){
        float fw = max(fwidth(f), 1e-5);
        float x = abs(fract(f) - 0.5);
        float L = 1.0 - smoothstep(w * 0.5 - fw, w * 0.5 + fw, x);
        return mix(L, w, smoothstep(0.3, 0.7, fw));
      }
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        bool flip = dot(n, v) < 0.0;
        if(flip) n = -n;
        float ndl = dot(n, uKey);
        float dif = max(ndl, 0.0);
        float rim = pow(1.0 - abs(dot(n, v)), 3.0);
        vec3 col;
        #if KIND == 0
          // spruce: grain lines along the member, thicker in the light
          float g = dot(vO, normalize(cross(vGrain, vec3(0.31, 0.77, 0.55)))) * 140.0 + 0.6 * sin(dot(vO, vGrain) * 9.0);
          float L = lines(g, mix(0.08, 0.55, dif));
          vec3 wood = vec3(0.86, 0.8, 0.68);
          col = mix(wood * 0.025, wood * (0.06 + 1.2 * dif) * uKeyCol * uKeyI, L);
          col += uAmb * 0.6 + uRim * rim * uRimI * 0.6;
          if(uReal > 0.0){
            // varnished spruce: warm albedo, darker grain, a soft varnish highlight
            vec3 spruce = vec3(0.7, 0.47, 0.26);
            vec3 light = uAmb * 1.8 + uKeyCol * (0.04 + 1.0 * dif) * uKeyI;
            vec3 real = spruce * light * (0.72 + 0.28 * (1.0 - L));
            real += uKeyCol * pow(max(dot(reflect(-v, n), uKey), 0.0), 16.0) * 0.14 * uKeyI;
            real += uRim * rim * uRimI * 0.5;
            col = mix(col, real, uReal);
          }
        #elif KIND == 1
          // muslin, engraved: lines run along the chord (parallel to the ribs) with an octave LOD so they stay
          // ~6 px apart at any distance; every rib is a bolder line; light through the fabric from behind
          float fv = vCloth.x * 26.0;
          float fw0 = max(fwidth(fv), 1e-5);
          float lod = clamp(log2(fw0 / 0.17), 0.0, 6.0);
          float k = floor(lod); float s1 = exp2(k);
          float lit = clamp(dif * uKeyI, 0.0, 1.0);
          float w = mix(0.07, 0.62, lit);
          float L = mix(lines(fv / s1, w), lines(fv / (s1 * 2.0), w), smoothstep(0.0, 1.0, fract(lod)));
          float rib = lines(vCloth.y / vCloth.z, 0.07) * (1.0 - smoothstep(0.2, 0.5, fwidth(vCloth.y / vCloth.z)));
          vec3 cloth = vec3(0.92, 0.89, 0.8);
          col = cloth * 0.012 + cloth * uKeyCol * (0.02 + 1.05 * lit) * (0.18 + 0.82 * L);
          col = mix(col, cloth * 0.01 + cloth * uKeyCol * 0.25 * lit, rib * 0.6);
          float tr = max(-ndl, 0.0) * uBack;
          col += cloth * uKeyCol * tr * (0.5 - 0.42 * rib) * (0.35 + 0.65 * L);
          col += uAmb * (0.35 + 0.65 * L) + uRim * rim * uRimI * 0.4;
          if(uReal > 0.0){
            // real muslin: off-white, a faint weave, a soft sheen, warm sun glowing through with the ribs in silhouette
            float ribR = lines(vCloth.y / vCloth.z, 0.11) * (1.0 - smoothstep(0.25, 0.6, fwidth(vCloth.y / vCloth.z)));
            float weave = 0.5 + 0.5 * sin(vCloth.x * 900.0) * sin(vCloth.y * 900.0);
            vec3 c2 = vec3(0.95, 0.91, 0.82);
            vec3 real = c2 * (uAmb * 1.6 + uKeyCol * (0.1 + 0.9 * dif) * uKeyI) * (0.95 + 0.05 * weave);
            real = mix(real, real * 0.7, ribR * 0.45);
            real += uKeyCol * pow(max(dot(reflect(-v, n), uKey), 0.0), 7.0) * 0.16 * uKeyI;
            // light through the cloth: stronger looking toward the sun (forward scatter)
            float fwdS = pow(max(dot(-v, uKey), 0.0), 3.0);
            float trR = min(1.1, max(-ndl, 0.0) * uBack * (0.55 + 1.6 * fwdS));
            real += vec3(1.0, 0.82, 0.56) * uKeyCol * trR * (0.7 - 0.64 * ribR) * (0.92 + 0.08 * weave);
            real += uRim * rim * uRimI * 0.3;
            col = mix(col, real, uReal);
          }
          col = mix(col, vec3(0.25, 0.5, 1.0) * (0.4 + 0.6 * L) * 0.6, uBlue);
        #elif KIND == 2
          // metal: dark with a hard highlight
          vec3 h = normalize(uKey + v);
          float sp = pow(max(dot(n, h), 0.0), 60.0);
          col = vec3(0.02, 0.022, 0.025) + vec3(0.1, 0.1, 0.11) * dif + uKeyCol * sp * 1.6 * uKeyI + uRim * rim * uRimI;
        #else
          col = vec3(0.012, 0.013, 0.016) + uRim * rim * uRimI * 0.5 + uKeyCol * pow(dif, 3.0) * 0.04;
        #endif
        float d = length(cameraPosition - vW);
        col = mix(col, uFog, 1.0 - exp(-d * uFogD));
        gl_FragColor = vec4(col * uFade, 1.0);
      }`,
  });
}

// ------------------------------------------------------------------ geometry helpers
function tag(g: THREE.BufferGeometry, grain: THREE.Vector3, cloth = new THREE.Vector3(0, 0, 0.3)) {
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a.set([grain.x, grain.y, grain.z], i * 3);
    c.set([cloth.x, cloth.y, cloth.z], i * 3);
  }
  g.setAttribute('aGrain', new THREE.BufferAttribute(a, 3));
  g.setAttribute('aCloth', new THREE.BufferAttribute(c, 3));
  return g;
}

function clean(g: THREE.BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'aGrain', 'aCloth'].includes(k)) n.deleteAttribute(k);
  if (!n.getAttribute('normal')) n.computeVertexNormals();
  return n;
}
const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map(clean), false)!;

/** a square-section member (spruce stick) from a to b */
function stick(a: THREE.Vector3, b: THREE.Vector3, w = 0.035, h = w) {
  const len = a.distanceTo(b);
  const g = new THREE.BoxGeometry(w, len, h);
  g.translate(0, len / 2, 0);
  const dir = b.clone().sub(a).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  return tag(g, dir);
}
function tube(a: THREE.Vector3, b: THREE.Vector3, r = 0.02, seg = 8) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1);
  g.translate(0, len / 2, 0);
  const dir = b.clone().sub(a).normalize();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
  g.translate(a.x, a.y, a.z);
  return tag(g, dir);
}
function curveTube(pts: THREE.Vector3[], r: number, seg = 40) {
  const c = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(c, seg, r, 8, false);
  return tag(g, pts[pts.length - 1].clone().sub(pts[0]).normalize());
}

export interface WingSpec {
  span: number;
  chord: number;
  /** camber as a fraction of chord */
  camber: number;
  /** tip droop (m) */
  droop: number;
  /** leading edge x, centre y */
  x0: number;
  y0: number;
  rib: number;
  /** cut out the centre (m of span) */
  gap?: number;
}

/** wing height offset at (u along chord 0..1, z) */
function wingY(w: WingSpec, u: number, z: number) {
  const s = (2 * z) / w.span;
  return w.y0 - w.droop * s * s + w.camber * w.chord * 4 * u * (1 - u) * (u < 0.3 ? 1 : 1 - 0.2 * (u - 0.3));
}

/** a muslin surface (single sheet) with gentle sag between ribs */
function wingSheet(w: WingSpec, nS = 90, nC = 14) {
  const pos: number[] = [];
  const cloth: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nS; i++) {
    const z = (i / nS - 0.5) * w.span;
    for (let j = 0; j <= nC; j++) {
      const u = j / nC;
      const ribPh = z / w.rib;
      const sag = -0.006 * Math.pow(Math.sin(Math.PI * ribPh), 2) * (0.3 + u);
      const x = w.x0 - u * w.chord;
      pos.push(x, wingY(w, u, z) + sag, z);
      cloth.push(u * w.chord, z, w.rib);
    }
  }
  for (let i = 0; i < nS; i++)
    for (let j = 0; j < nC; j++) {
      const a = i * (nC + 1) + j;
      const b = a + nC + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCloth', new THREE.Float32BufferAttribute(cloth, 3));
  const gr = new Float32Array((pos.length / 3) * 3);
  for (let i = 0; i < pos.length / 3; i++) gr.set([1, 0, 0], i * 3);
  g.setAttribute('aGrain', new THREE.BufferAttribute(gr, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** leading/trailing spars following the wing */
function wingSpars(w: WingSpec, n = 40) {
  const gs: THREE.BufferGeometry[] = [];
  for (const u of [0.0, 1.0]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const z = (i / n - 0.5) * w.span;
      pts.push(new THREE.Vector3(w.x0 - u * w.chord, wingY(w, u, z) - 0.005, z));
    }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, u === 0 ? 0.03 : 0.014, 6, false);
    gs.push(tag(g, new THREE.Vector3(0, 0, 1)));
  }
  return gs;
}

/** a two-bladed Wright propeller: wide paddle blades with twist, in the yz plane, thrust along x */
function propeller(D = 2.59) {
  const R = D / 2;
  const blades: THREE.BufferGeometry[] = [];
  for (const sgn of [1, -1]) {
    const pos: number[] = [];
    const idx: number[] = [];
    const nR = 24;
    const nC = 8;
    for (let i = 0; i <= nR; i++) {
      const r = 0.08 + (i / nR) * (R - 0.08);
      const s = r / R;
      // chord: narrow at the hub, widest near 70%, rounded tip
      const chord = 0.05 + 0.2 * Math.sin(Math.min(1, s * 1.15) * Math.PI * 0.62) * (s > 0.86 ? Math.sqrt(Math.max(0, 1 - Math.pow((s - 0.86) / 0.14, 2))) : 1);
      const twist = Math.atan2(0.9, 2 * Math.PI * r * 0.7) * 1.1;
      for (let j = 0; j <= nC; j++) {
        const c = (j / nC - 0.5) * chord;
        const th = 0.012 * (1 - Math.abs(j / nC - 0.5) * 2);
        // blade section in its local plane, rotated by the twist about the radius
        const lx = -Math.sin(twist) * c + th;
        const lt = Math.cos(twist) * c;
        pos.push(lx, sgn * r, sgn * lt);
      }
    }
    for (let i = 0; i < nR; i++)
      for (let j = 0; j < nC; j++) {
        const a = i * (nC + 1) + j;
        const b = a + nC + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    blades.push(tag(g, new THREE.Vector3(0, 1, 0)));
  }
  const hub = new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12).rotateZ(Math.PI / 2);
  blades.push(tag(hub, new THREE.Vector3(1, 0, 0)));
  return merge(blades);
}

/** an upright figure lying prone (a silhouette: no face), head toward +x */
function pilot() {
  const gs: THREE.BufferGeometry[] = [];
  const body = new THREE.CapsuleGeometry(0.17, 0.75, 6, 12).rotateZ(Math.PI / 2).translate(-0.1, 0.18, 0);
  const head = new THREE.SphereGeometry(0.11, 14, 10).translate(0.48, 0.25, 0);
  const legL = new THREE.CapsuleGeometry(0.075, 0.7, 4, 8).rotateZ(Math.PI / 2).translate(-0.85, 0.12, 0.1);
  const legR = new THREE.CapsuleGeometry(0.075, 0.7, 4, 8).rotateZ(Math.PI / 2).translate(-0.85, 0.12, -0.1);
  const cap = new THREE.CylinderGeometry(0.11, 0.12, 0.05, 12).translate(0.48, 0.34, 0);
  for (const g of [body, head, legL, legR, cap]) gs.push(tag(g, new THREE.Vector3(1, 0, 0)));
  return merge(gs);
}

export interface WrightMachine {
  group: THREE.Group;
  props: THREE.Object3D[];
  mats: THREE.ShaderMaterial[];
  /** points of interest in local space */
  poi: Record<string, THREE.Vector3>;
  span: number;
}

function cross(gs: THREE.BufferGeometry[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, wires: number[]) {
  // X bracing between two struts (a-b top/bottom of one, c-d of the next)
  wires.push(a.x, a.y, a.z, d.x, d.y, d.z, b.x, b.y, b.z, c.x, c.y, c.z);
  void gs;
}

function finish(U: FlyerU, parts: { wood: THREE.BufferGeometry[]; cloth: THREE.BufferGeometry[]; metal: THREE.BufferGeometry[]; dark: THREE.BufferGeometry[] }, wires: number[]) {
  const group = new THREE.Group();
  const mats = [flyerMaterial(U, 0), flyerMaterial(U, 1), flyerMaterial(U, 2), flyerMaterial(U, 3)];
  const list: [THREE.BufferGeometry[], THREE.ShaderMaterial][] = [
    [parts.wood, mats[0]],
    [parts.cloth, mats[1]],
    [parts.metal, mats[2]],
    [parts.dark, mats[3]],
  ];
  for (const [gs, m] of list) {
    if (!gs.length) continue;
    const mesh = new THREE.Mesh(merge(gs), m);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  if (wires.length) {
    const wg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    const wm = new THREE.LineBasicMaterial({ color: new THREE.Color(0.32, 0.31, 0.3), transparent: true, opacity: 0.85 });
    const lines = new THREE.LineSegments(wg, wm);
    lines.frustumCulled = false;
    group.add(lines);
    mats.push(wm as unknown as THREE.ShaderMaterial);
  }
  return { group, mats };
}

// ------------------------------------------------------------------ 1903 Flyer
export function buildFlyer1903(U: FlyerU): WrightMachine {
  const wood: THREE.BufferGeometry[] = [];
  const cloth: THREE.BufferGeometry[] = [];
  const metal: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const wires: number[] = [];
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const SPAN = 12.29;
  const CH = 1.98;
  const GAP = 1.83;
  const lower: WingSpec = { span: SPAN, chord: CH, camber: 0.05, droop: 0.25, x0: CH / 2, y0: 0, rib: 0.31 };
  const upper: WingSpec = { ...lower, y0: GAP };
  cloth.push(wingSheet(lower), wingSheet(upper));
  wood.push(...wingSpars(lower), ...wingSpars(upper));
  // uprights at the front and rear spars, and their X bracing
  const zs = [0.53, 1.6, 2.66, 3.72, 4.78, 5.84];
  for (const sgn of [1, -1])
    for (let k = 0; k < zs.length; k++) {
      const z = sgn * zs[k];
      for (const u of [0.02, 0.96]) {
        const a = v(CH / 2 - u * CH, wingY(lower, u, z), z);
        const b = v(CH / 2 - u * CH, wingY(upper, u, z), z);
        wood.push(stick(a, b, 0.032, 0.05));
      }
      if (k < zs.length - 1) {
        const z2 = sgn * zs[k + 1];
        for (const u of [0.02, 0.96]) {
          const x = CH / 2 - u * CH;
          cross(wood, v(x, wingY(lower, u, z), z), v(x, wingY(upper, u, z), z), v(x, wingY(lower, u, z2), z2), v(x, wingY(upper, u, z2), z2), wires);
        }
      }
    }
  // skids: two runners, upturned at the front, carrying the elevator outriggers
  for (const z of [0.42, -0.42]) {
    wood.push(curveTube([v(-1.2, -0.3, z), v(0.5, -0.32, z), v(2.2, -0.3, z), v(3.3, -0.18, z), v(3.7, 0.05, z)], 0.028));
    wood.push(stick(v(0.9, -0.3, z), v(CH / 2, 0, z), 0.03));
    wood.push(stick(v(-0.9, -0.3, z), v(-CH / 2, 0, z), 0.03));
  }
  // the canard: biplane elevator, 3.6 m x 0.76 m, ahead of the wings, with the half-moon blinkers
  const eX = 3.5;
  const eLow: WingSpec = { span: 3.6, chord: 0.76, camber: 0.06, droop: 0, x0: eX, y0: 0.5, rib: 0.25 };
  const eUp: WingSpec = { ...eLow, y0: 1.22 };
  cloth.push(wingSheet(eLow, 30, 8), wingSheet(eUp, 30, 8));
  wood.push(...wingSpars(eLow, 16), ...wingSpars(eUp, 16));
  for (const z of [1.3, -1.3, 0.42, -0.42]) wood.push(stick(v(eX - 0.38, wingY(eLow, 0.5, z), z), v(eX - 0.38, wingY(eUp, 0.5, z), z), 0.025));
  // blinkers: vertical half-discs between the elevator surfaces
  for (const z of [0.95, -0.95]) {
    const s = new THREE.CircleGeometry(0.36, 20, -Math.PI / 2, Math.PI);
    s.rotateY(Math.PI / 2);
    s.translate(eX - 0.4, 0.86, z);
    const n = s.getAttribute('position').count;
    const cl = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cl.set([s.getAttribute('position').getY(i) * 2, s.getAttribute('position').getX(i), 0.12], i * 3);
    tag(s, v(0, 1, 0));
    s.setAttribute('aCloth', new THREE.BufferAttribute(cl, 3));
    cloth.push(s);
  }
  // outriggers from the skids and the wing leading edge up to the elevator
  for (const z of [0.42, -0.42]) {
    wood.push(stick(v(CH / 2, GAP - 0.02, z), v(eX - 0.38, 1.22, z), 0.03));
    wood.push(stick(v(CH / 2, 0.0, z), v(eX - 0.38, 0.5, z), 0.03));
    wood.push(stick(v(3.3, -0.18, z), v(eX - 0.38, 0.5, z), 0.03));
  }
  // twin rudders on outriggers, 1.8 m x 0.36 m, 0.5 m apart, behind the trailing edge
  const rX = -4.25;
  for (const z of [0.28, -0.28]) {
    const r = new THREE.PlaneGeometry(0.42, 1.8, 6, 18);
    r.rotateY(Math.PI / 2);
    r.translate(rX, 0.92, z);
    const n = r.getAttribute('position').count;
    const cl = new Float32Array(n * 3);
    const P = r.getAttribute('position');
    for (let i = 0; i < n; i++) cl.set([P.getX(i) - rX, P.getY(i), 0.3], i * 3);
    tag(r, v(0, 1, 0));
    r.setAttribute('aCloth', new THREE.BufferAttribute(cl, 3));
    cloth.push(r);
    wood.push(stick(v(rX + 0.21, 0.02, z), v(rX + 0.21, 1.82, z), 0.025), stick(v(rX - 0.21, 0.02, z), v(rX - 0.21, 1.82, z), 0.025));
  }
  for (const z of [0.5, -0.5]) {
    wood.push(stick(v(-CH / 2, 0.0, z * 1.4), v(rX + 0.21, 0.05, z * 0.56), 0.028));
    wood.push(stick(v(-CH / 2, GAP, z * 1.4), v(rX + 0.21, 1.8, z * 0.56), 0.028));
  }
  // engine (right of centre), radiator, fuel tank, flywheel
  const eng = new THREE.Group();
  metal.push(tag(new THREE.BoxGeometry(0.55, 0.22, 0.32).translate(-0.25, 0.2, 0.42), v(1, 0, 0)));
  for (let c = 0; c < 4; c++) metal.push(tag(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 10).translate(-0.48 + c * 0.15, 0.38, 0.42), v(0, 1, 0)));
  metal.push(tag(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 20).rotateX(Math.PI / 2).translate(-0.25, 0.22, 0.62), v(0, 0, 1)));
  metal.push(tag(new THREE.BoxGeometry(0.06, 0.7, 0.22).translate(0.75, 0.75, 0.3), v(0, 1, 0)));
  metal.push(tag(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 10).translate(0.7, 1.45, 0.05), v(0, 1, 0)));
  void eng;
  // chains in their guide tubes, engine sprocket to each propeller shaft (one crossed)
  const propZ = 1.62;
  const propX = -1.25;
  const propY = 0.92;
  for (const sgn of [1, -1]) {
    const a = v(-0.3, 0.28, 0.42);
    const b = v(propX + 0.18, propY, sgn * propZ);
    metal.push(tube(a, b, 0.013));
    metal.push(tube(a.clone().add(v(0, 0.06, 0)), b.clone().add(v(0, sgn > 0 ? 0.06 : -0.06, 0)), 0.01));
    // shaft supports to the wing spars
    wood.push(stick(v(-CH / 2, 0.02, sgn * propZ), v(propX, propY, sgn * propZ), 0.03), stick(v(-CH / 2, GAP - 0.02, sgn * propZ), v(propX, propY, sgn * propZ), 0.03));
  }
  // the pilot, prone, left of centre
  dark.push(pilot().translate(0.05, 0.03, -0.42));
  // hip cradle
  wood.push(stick(v(-0.4, 0.06, -0.62), v(-0.4, 0.06, -0.22), 0.03));

  const built = finish(U, { wood, cloth, metal, dark }, wires);
  const props: THREE.Object3D[] = [];
  const pg = propeller();
  for (const sgn of [1, -1]) {
    const pivot = new THREE.Group();
    pivot.position.set(propX, propY, sgn * propZ);
    const m = new THREE.Mesh(pg, built.mats[0]);
    if (sgn < 0) m.scale.z = -1; // counter-rotating: mirrored blades
    m.frustumCulled = false;
    pivot.add(m);
    pivot.userData.dir = sgn;
    built.group.add(pivot);
    props.push(pivot);
  }
  return {
    group: built.group,
    props,
    mats: built.mats,
    span: SPAN,
    poi: {
      elevator: v(eX, 0.86, 0),
      rudder: v(rX, 0.92, 0),
      propR: v(propX, propY, propZ),
      propL: v(propX, propY, -propZ),
      wingTipR: v(0, 0, SPAN / 2),
      wingTipL: v(0, 0, -SPAN / 2),
      engine: v(-0.25, 0.3, 0.42),
      pilot: v(0.05, 0.25, -0.42),
      centre: v(0, 0.9, 0),
    },
  };
}

// ------------------------------------------------------------------ 1901 glider
export function buildGlider1901(U: FlyerU): WrightMachine {
  const wood: THREE.BufferGeometry[] = [];
  const cloth: THREE.BufferGeometry[] = [];
  const metal: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const wires: number[] = [];
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const SPAN = 6.7;
  const CH = 2.13;
  const GAP = 1.42;
  const lower: WingSpec = { span: SPAN, chord: CH, camber: 0.075, droop: 0.12, x0: CH / 2, y0: 0, rib: 0.3 };
  const upper: WingSpec = { ...lower, y0: GAP };
  cloth.push(wingSheet(lower, 60, 14), wingSheet(upper, 60, 14));
  wood.push(...wingSpars(lower, 30), ...wingSpars(upper, 30));
  const zs = [0.45, 1.35, 2.25, 3.2];
  for (const sgn of [1, -1])
    for (let k = 0; k < zs.length; k++) {
      const z = sgn * zs[k];
      for (const u of [0.03, 0.95]) {
        const x = CH / 2 - u * CH;
        wood.push(stick(v(x, wingY(lower, u, z), z), v(x, wingY(upper, u, z), z), 0.03, 0.045));
      }
      if (k < zs.length - 1) {
        const z2 = sgn * zs[k + 1];
        for (const u of [0.03, 0.95]) {
          const x = CH / 2 - u * CH;
          cross(wood, v(x, wingY(lower, u, z), z), v(x, wingY(upper, u, z), z), v(x, wingY(lower, u, z2), z2), v(x, wingY(upper, u, z2), z2), wires);
        }
      }
    }
  // skids
  for (const z of [0.45, -0.45]) {
    wood.push(curveTube([v(-1.0, -0.22, z), v(0.6, -0.24, z), v(1.9, -0.2, z), v(2.35, 0.0, z)], 0.025));
    wood.push(stick(v(0.8, -0.23, z), v(CH / 2, 0, z), 0.028), stick(v(-0.9, -0.22, z), v(-CH / 2, 0, z), 0.028));
  }
  // front elevator (single surface) on outriggers
  const eX = 2.55;
  const el: WingSpec = { span: 2.9, chord: 0.62, camber: 0.07, droop: 0, x0: eX, y0: 0.62, rib: 0.24 };
  cloth.push(wingSheet(el, 24, 8));
  wood.push(...wingSpars(el, 12));
  for (const z of [0.45, -0.45]) {
    wood.push(stick(v(CH / 2, GAP - 0.02, z), v(eX - 0.3, 0.64, z), 0.026), stick(v(2.1, -0.12, z), v(eX - 0.3, 0.6, z), 0.026));
  }
  dark.push(pilot().translate(0.0, 0.03, 0));
  const built = finish(U, { wood, cloth, metal, dark }, wires);
  return {
    group: built.group,
    props: [],
    mats: built.mats,
    span: SPAN,
    poi: { elevator: v(eX, 0.62, 0), wingTipR: v(0, 0, SPAN / 2), wingTipL: v(0, 0, -SPAN / 2), centre: v(0, 0.7, 0) },
  };
}

// ------------------------------------------------------------------ the launch rail ("Grand Junction Railroad") and its truck
export function buildRail(U: FlyerU, length = 18.3) {
  const group = new THREE.Group();
  const wood: THREE.BufferGeometry[] = [];
  const metal: THREE.BufferGeometry[] = [];
  // 2x4s laid on edge, end to end, along +x from 0, on little blocks
  for (let x = 0; x < length; x += 4.57) {
    const L = Math.min(4.57, length - x) - 0.02;
    const g = new THREE.BoxGeometry(L, 0.09, 0.045).translate(x + L / 2, 0.06, 0);
    wood.push(tag(g, new THREE.Vector3(1, 0, 0)));
  }
  for (let x = 0.4; x < length; x += 1.5) wood.push(tag(new THREE.BoxGeometry(0.12, 0.03, 0.3).translate(x, 0.012, 0), new THREE.Vector3(0, 0, 1)));
  metal.push(tag(new THREE.BoxGeometry(length, 0.008, 0.05).translate(length / 2, 0.109, 0), new THREE.Vector3(1, 0, 0)));
  const railMesh = new THREE.Mesh(merge(wood), flyerMaterial(U, 0));
  const strip = new THREE.Mesh(merge(metal), flyerMaterial(U, 2));
  railMesh.frustumCulled = strip.frustumCulled = false;
  group.add(railMesh, strip);
  // the truck: a plank crosswise with two small wheels riding the rail
  const truck = new THREE.Group();
  const tw: THREE.BufferGeometry[] = [tag(new THREE.BoxGeometry(0.3, 0.04, 1.6).translate(0, 0.2, 0), new THREE.Vector3(0, 0, 1)), tag(new THREE.BoxGeometry(0.5, 0.05, 0.08).translate(0, 0.16, 0), new THREE.Vector3(1, 0, 0))];
  const tm: THREE.BufferGeometry[] = [];
  for (const x of [-0.18, 0.18]) tm.push(tag(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16).rotateX(Math.PI / 2).translate(x, 0.155, 0), new THREE.Vector3(0, 0, 1)));
  const tmesh = new THREE.Mesh(merge(tw), flyerMaterial(U, 0));
  const tmet = new THREE.Mesh(merge(tm), flyerMaterial(U, 2));
  tmesh.frustumCulled = tmet.frustumCulled = false;
  truck.add(tmesh, tmet);
  group.add(truck);
  return { group, truck, length };
}
