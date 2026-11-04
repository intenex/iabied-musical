import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * VESSELS: two engraved machines that reach the same shore by different
 * means: a full-rigged sailing ship and a twin-engine airliner. Procedural
 * geometry (lofted hull, billowing sails, spars, rigging; lathed fuselage,
 * lofted swept wings, nacelles), rendered as copperplate engraving (bone
 * lines on near-black, following the form: planking, canvas seams, frames).
 *
 * X-ray: each vessel has a scan plane. On one side it is the engraved
 * object; past the plane its skin turns to a glassy Cherenkov x-ray and its
 * core shows: the ship's keel, ribs and the wind in its canvas; the plane's
 * turbofans (spinning fan, compressor stages, a burning core).
 *
 * Local frames: both vessels point along +x (bow / nose at +x), y up.
 */

// ------------------------------------------------------------ material
export interface VesselMatOpts {
  /** engraving line direction in object space (lines are iso-lines of dot(p, axis)) */
  axis?: THREE.Vector3;
  freq?: number;
  /** second family (cross-hatch in the shadows) */
  axis2?: THREE.Vector3;
  base?: number;
  /** 0 opaque engraved pass, 1 additive x-ray pass */
  pass?: 0 | 1;
  side?: THREE.Side;
  /** interior parts: glowing emissive (only visible past the scan plane) */
  interior?: boolean;
  emissive?: number;
  /** airliner skin: frames + stringers on the fuselage, ribs on the wings, a window row */
  plane?: boolean;
}

export function vesselUniforms() {
  return {
    uKey: { value: new THREE.Vector3(0.55, 0.45, 0.7).normalize() },
    uKeyCol: { value: new THREE.Color(1.0, 0.97, 0.92) },
    uRim: { value: new THREE.Color(0.35, 0.55, 1.0) },
    uFog: { value: new THREE.Color(0.02, 0.022, 0.028) },
    uFogD: { value: 0.012 },
    /** scan plane (world): points with dot(p, n) > d are x-rayed */
    uScanN: { value: new THREE.Vector3(1, 0, 0) },
    uScanD: { value: 1e4 },
    uXray: { value: 0 },
    uCore: { value: 0 },
    uTime: { value: 0 },
    uLight: { value: 1 },
  };
}
export type VesselUniforms = ReturnType<typeof vesselUniforms>;

export function vesselMaterial(U: VesselUniforms, o: VesselMatOpts = {}) {
  const pass = o.pass ?? 0;
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uAxis: { value: (o.axis ?? new THREE.Vector3(0, 1, 0)).clone().normalize() },
      uAxis2: { value: (o.axis2 ?? new THREE.Vector3(1, 0, 0)).clone().normalize() },
      uFreq: { value: o.freq ?? 30 },
      uBase: { value: o.base ?? 0.012 },
      uEmis: { value: o.emissive ?? 1 },
    },
    defines: { PASS: pass, INTERIOR: o.interior ? 1 : 0, PLANE: o.plane ? 1 : 0 },
    side: o.side ?? THREE.DoubleSide,
    transparent: pass === 1 || !!o.interior,
    depthWrite: pass === 0 && !o.interior,
    blending: pass === 1 || o.interior ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vO; varying vec3 vN;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vO = position; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uKey, uKeyCol, uRim, uFog, uScanN, uAxis, uAxis2;
      uniform float uFogD, uScanD, uXray, uCore, uTime, uFreq, uBase, uLight, uEmis;
      varying vec3 vW; varying vec3 vO; varying vec3 vN;
      ${NOISE}
      float lines(float f, float lit, float lo, float hi){
        float w = mix(lo, hi, lit);
        float x = abs(fract(f) - 0.5);
        float aa = fwidth(f) * 1.1;
        return 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
      }
      void main(){
        float sd = dot(vW, uScanN) - uScanD;       // > 0: x-rayed side
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        if(dot(n, v) < 0.0) n = -n;   // consistent lighting regardless of winding
        float fres = pow(max(1.0 - abs(dot(n, v)), 0.0), 2.2);
        float d = length(cameraPosition - vW);
        float fog = 1.0 - exp(-d*uFogD);
        vec3 cher = vec3(0.24, 0.48, 1.0);
        #if INTERIOR == 1
          // core parts: only past the scan plane, glowing
          if(sd < 0.0 || uXray < 0.01) discard;
          float edge = exp(-sd*3.0);
          float L = lines(dot(vO, uAxis) * uFreq, 0.8, 0.15, 0.5);
          vec3 col = cher * (0.25 + 0.9*fres + 0.6*L) * uEmis * (1.0 + 2.5*uCore) + vec3(0.9, 0.95, 1.0) * edge * 0.8;
          col *= uXray * (1.0 - fog);
          gl_FragColor = vec4(col, 1.0);
        #elif PASS == 1
          // x-ray skin: glassy fresnel + faint engraving, additive
          if(sd < 0.0 || uXray < 0.01) discard;
          float L = lines(dot(vO, uAxis) * uFreq, 0.3, 0.06, 0.2);
          float scanGlow = exp(-sd*6.0) * 2.5;
          vec3 col = cher * (fres*0.9 + L*0.12 + 0.02) + vec3(0.8, 0.9, 1.0) * scanGlow * (0.3 + fres);
          col *= uXray * (1.0 - fog);
          gl_FragColor = vec4(col, 1.0);
        #else
          if(sd > 0.0 && uXray > 0.01) discard;
          float dif = clamp(dot(n, uKey), 0.0, 1.0);
          float lit = clamp(dif * uLight, 0.0, 1.0);
          float f = dot(vO, uAxis) * uFreq + 0.25*fbm3(vO*2.0);
          float L = lines(f, lit, 0.05, 0.5);
          // cross-hatch in the half-tones and shadows
          float sh = (1.0 - smoothstep(0.1, 0.55, lit));
          L = max(L, lines(dot(vO, uAxis2) * uFreq * 0.9, 0.2, 0.05, 0.3) * sh * 0.5);
          float win = 0.0;
          #if PLANE == 1
          {
            // fuselage vs flying surfaces: distance from the fuselage axis
            float rf = length(vO.yz - vec2(max(0.0, -vO.x - 3.0)*0.12, 0.0));
            float fus = 1.0 - smoothstep(0.66, 0.78, rf);
            float ang = atan(vO.z, vO.y);
            // fuselage: frames (rings) + stringers (lines along the length), engraved tone lines between
            float frames = lines(vO.x * 2.6, 0.2, 0.09, 0.09);
            float str = lines(ang * 4.77, 0.2, 0.08, 0.08);
            float tone = lines(ang * 14.0 + vO.x*0.3, lit, 0.05, 0.6);
            float Lf = max(tone, max(frames, str) * (0.55 + 0.45*lit));
            // window row and doors
            float wy = abs(vO.y - 0.16);
            float wx = abs(fract(vO.x * 4.2) - 0.5);
            win = fus * step(0.3, abs(vO.z)) * (1.0 - smoothstep(0.045, 0.055, wy)) * (1.0 - smoothstep(0.17, 0.2, wx)) * step(-3.6, vO.x) * step(vO.x, 4.6);
            // wings / tail: ribs (spanwise stations) + chordwise tone lines, a spar line
            float ribs = lines(vO.z * 2.2 + vO.y * 2.2, 0.2, 0.09, 0.09);
            float chord = lines(vO.z * 9.0 + vO.x * 0.4, lit, 0.05, 0.55);
            float Lw = max(chord, ribs * (0.55 + 0.45*lit));
            L = mix(Lw, Lf, fus);
          }
          #endif
          vec3 base = vec3(uBase) * vec3(0.9, 0.95, 1.1);
          vec3 col = mix(base, uKeyCol * (0.05 + 1.4*lit), L);
          col = mix(col, vec3(0.004) + uKeyCol * 0.35 * lit * (1.0 - smoothstep(0.02, 0.04, abs(abs(vO.y - 0.16) - 0.045))), win);
          col += uRim * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0) * (0.25 + 0.5*L);
          // the scan front glows as it passes
          if(uXray > 0.01) col += cher * exp(-abs(sd)*14.0) * 3.0 * uXray;
          col = mix(col, uFog, fog);
          gl_FragColor = vec4(col, 1.0);
        #endif
      }`,
  });
  return m;
}

// ------------------------------------------------------------ geometry helpers
/** loft a surface through cross-sections: rings[i][j] points; closes around if `closed` */
function loft(rings: THREE.Vector3[][], closed = false) {
  const nr = rings.length;
  const np = rings[0].length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  const cols = closed ? np : np - 1;
  for (let i = 0; i < nr - 1; i++)
    for (let j = 0; j < cols; j++) {
      const j2 = (j + 1) % np;
      const a = i * np + j;
      const b = i * np + j2;
      const c = (i + 1) * np + j;
      const d = (i + 1) * np + j2;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function cyl(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, seg = 8) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, false);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  return g;
}

function clean(g: THREE.BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
  if (!n.getAttribute('normal')) n.computeVertexNormals();
  return n;
}
const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map(clean), false)!;

// ------------------------------------------------------------ the sailing ship
export interface Ship {
  group: THREE.Group;
  sails: THREE.Mesh;
  /** points on the sails for the wind streamlines (object space) */
  sailPts: THREE.Vector3[];
  interior: THREE.Group;
  length: number;
}

export function buildShip(U: VesselUniforms): Ship {
  const group = new THREE.Group();
  const L = 10; // length on deck
  // hull half-breadth / depth / sheer along x in [-L/2, L/2]
  const rings: THREE.Vector3[][] = [];
  const NU = 40;
  const NV = 14;
  for (let i = 0; i <= NU; i++) {
    const u = i / NU; // stern 0 -> bow 1
    const x = (u - 0.5) * L;
    const beam = 1.45 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.95)), 0.55) * (1 - 0.25 * Math.pow(u, 3));
    const depth = 1.25 * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.05 + 0.05)));
    const sheer = 1.1 + 0.55 * Math.pow(1 - u, 3) * 1.4 + 0.45 * Math.pow(u, 4); // high stern castle, rising bow
    const ring: THREE.Vector3[] = [];
    for (let j = 0; j <= NV * 2; j++) {
      // around the section: starboard deck edge -> keel -> port deck edge
      const v = j / (NV * 2);
      const a = (v - 0.5) * Math.PI; // -pi/2 .. pi/2
      const s = Math.sin(a);
      const c = Math.cos(a);
      // tumblehome: slightly narrower at the deck than at the waterline
      const k = 1 - 0.12 * Math.pow(c, 6) + 0.08 * c;
      const z = s * beam * k;
      const y = sheer - depth * (1 - Math.pow(Math.abs(s), 3.2));
      ring.push(new THREE.Vector3(x, y, z));
    }
    rings.push(ring);
  }
  const hullG = loft(rings);
  // deck
  const deckRings: THREE.Vector3[][] = [];
  for (let i = 0; i <= NU; i++) {
    const r = rings[i];
    const a = r[0];
    const b = r[r.length - 1];
    deckRings.push([a.clone().setY(a.y - 0.12), new THREE.Vector3(a.x, a.y - 0.08, 0), b.clone().setY(b.y - 0.12)]);
  }
  const deckG = loft(deckRings);
  const hull = new THREE.Mesh(merge([hullG, deckG]), vesselMaterial(U, { axis: new THREE.Vector3(0, 1, 0), freq: 7, axis2: new THREE.Vector3(1, 0, 0.3) }));
  const hullX = new THREE.Mesh(hull.geometry, vesselMaterial(U, { pass: 1, axis: new THREE.Vector3(0, 1, 0), freq: 7 }));
  group.add(hull, hullX);
  // spars: masts, yards, bowsprit
  const spars: THREE.BufferGeometry[] = [];
  const masts = [
    { x: 2.7, h: 9.4 },
    { x: 0.1, h: 10.6 },
    { x: -2.6, h: 8.4 },
  ];
  const deckY = 1.15;
  const sailGs: THREE.BufferGeometry[] = [];
  const sailPts: THREE.Vector3[] = [];
  for (const m of masts) {
    spars.push(cyl(new THREE.Vector3(m.x, deckY - 0.5, 0), new THREE.Vector3(m.x, deckY + m.h, 0), 0.13, 0.05, 8));
    // three square sails per mast, narrowing toward the top
    const tiers = [
      { y0: deckY + 1.4, y1: deckY + 4.2, w: 4.6 },
      { y0: deckY + 4.4, y1: deckY + 6.8, w: 3.8 },
      { y0: deckY + 7.0, y1: deckY + 8.8, w: 2.8 },
    ];
    tiers.forEach((tr, ti) => {
      if (tr.y1 > deckY + m.h - 0.4) tr.y1 = deckY + m.h - 0.4;
      const wTop = tr.w * (ti === 2 ? 0.8 : 0.86);
      spars.push(cyl(new THREE.Vector3(m.x, tr.y1, -wTop / 2 - 0.3), new THREE.Vector3(m.x, tr.y1, wTop / 2 + 0.3), 0.05, 0.05, 6));
      // billowing sail: grid across (z) and down (y), bellied forward (+x)
      const NX = 14;
      const NY = 12;
      const sr: THREE.Vector3[][] = [];
      for (let iy = 0; iy <= NY; iy++) {
        const v = iy / NY; // top 0 -> bottom 1
        const y = lerpN(tr.y1 - 0.08, tr.y0, v);
        const w = lerpN(wTop, tr.w, v);
        const row: THREE.Vector3[] = [];
        for (let ix = 0; ix <= NX; ix++) {
          const u = ix / NX;
          const z = (u - 0.5) * w;
          const belly = 0.85 * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.15 + 0.8 * v)) * (tr.w / 4.6);
          row.push(new THREE.Vector3(m.x + 0.1 + belly, y, z));
          if ((ix === 3 || ix === 7 || ix === 11) && (iy === 3 || iy === 8)) sailPts.push(new THREE.Vector3(m.x + 0.1 + belly, y, z));
        }
        sr.push(row);
      }
      sailGs.push(loft(sr));
    });
  }
  // jibs: triangles from the foremast to the bowsprit
  spars.push(cyl(new THREE.Vector3(4.2, 1.9, 0), new THREE.Vector3(8.2, 3.3, 0), 0.1, 0.04, 6));
  for (const [top, tip] of [
    [7.8, 7.6],
    [6.2, 6.7],
  ]) {
    const NS = 10;
    const tr: THREE.Vector3[][] = [];
    for (let iy = 0; iy <= NS; iy++) {
      const v = iy / NS;
      const row: THREE.Vector3[] = [];
      for (let ix = 0; ix <= 8; ix++) {
        const u = ix / 8;
        // triangle: luff from the masthead to the bowsprit tip, foot along the deck line
        const a = new THREE.Vector3(2.8, deckY + top, 0);
        const b = new THREE.Vector3(tip, 2.4 + (tip - 6.5) * 0.35, 0);
        const c = new THREE.Vector3(3.2, deckY + 1.6, 0);
        const p = a.clone().lerp(b, v).lerp(a.clone().lerp(c, v), u);
        p.z += 0.5 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
        row.push(p);
      }
      tr.push(row);
    }
    sailGs.push(loft(tr));
  }
  // spanker (fore-and-aft sail on the mizzen)
  {
    const tr: THREE.Vector3[][] = [];
    for (let iy = 0; iy <= 10; iy++) {
      const v = iy / 10;
      const row: THREE.Vector3[] = [];
      for (let ix = 0; ix <= 10; ix++) {
        const u = ix / 10;
        const x = -2.7 - u * 3.0;
        const y = lerpN(deckY + 6.2 - u * 1.2, deckY + 1.5, v);
        row.push(new THREE.Vector3(x, y, 0.45 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)));
      }
      tr.push(row);
    }
    sailGs.push(loft(tr));
    spars.push(cyl(new THREE.Vector3(-2.6, deckY + 1.4, 0), new THREE.Vector3(-5.9, deckY + 1.5, 0), 0.05, 0.04, 6));
  }
  const sparMesh = new THREE.Mesh(merge(spars), vesselMaterial(U, { axis: new THREE.Vector3(0, 1, 0), freq: 14 }));
  const sparX = new THREE.Mesh(sparMesh.geometry, vesselMaterial(U, { pass: 1, axis: new THREE.Vector3(0, 1, 0), freq: 14 }));
  const nSquare = masts.length * 3;
  const foreAft = merge(sailGs.slice(nSquare));
  const sailG = merge(sailGs.slice(0, nSquare));
  const faSails = new THREE.Mesh(foreAft, vesselMaterial(U, { axis: new THREE.Vector3(1, 0, 0), freq: 13, axis2: new THREE.Vector3(0, 1, 0), base: 0.015 }));
  const faSailsX = new THREE.Mesh(foreAft, vesselMaterial(U, { pass: 1, axis: new THREE.Vector3(1, 0, 0), freq: 13 }));
  group.add(faSails, faSailsX);
  // canvas: vertical seams, horizontal reef bands in shadow
  const sails = new THREE.Mesh(sailG, vesselMaterial(U, { axis: new THREE.Vector3(0, 0, 1), freq: 13, axis2: new THREE.Vector3(0, 1, 0), base: 0.015 }));
  const sailsX = new THREE.Mesh(sailG, vesselMaterial(U, { pass: 1, axis: new THREE.Vector3(0, 0, 1), freq: 13 }));
  group.add(sparMesh, sparX, sails, sailsX);
  // rigging: shrouds and stays as fine lines
  const rig: number[] = [];
  const seg = (a: THREE.Vector3, b: THREE.Vector3) => rig.push(a.x, a.y, a.z, b.x, b.y, b.z);
  for (const m of masts) {
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const side = Math.sign(k);
      seg(new THREE.Vector3(m.x, deckY + m.h * 0.62, 0), new THREE.Vector3(m.x + k * 0.22, deckY + 0.1, side * 1.45));
    }
  }
  seg(new THREE.Vector3(2.7, deckY + 9.2, 0), new THREE.Vector3(0.1, deckY + 10.3, 0));
  seg(new THREE.Vector3(0.1, deckY + 10.3, 0), new THREE.Vector3(-2.6, deckY + 8.2, 0));
  seg(new THREE.Vector3(2.7, deckY + 9.2, 0), new THREE.Vector3(8.2, 3.3, 0));
  seg(new THREE.Vector3(-2.6, deckY + 8.2, 0), new THREE.Vector3(-5.2, 2.2, 0));
  const rigG = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rig, 3));
  const rigging = new THREE.LineSegments(rigG, new THREE.LineBasicMaterial({ color: new THREE.Color(0.55, 0.52, 0.48), transparent: true, opacity: 0.8 }));
  group.add(rigging);
  // interior: keel, ribs (frames), a glowing wind vector field in the canvas
  const interior = new THREE.Group();
  const ribs: THREE.BufferGeometry[] = [];
  for (let i = 3; i < NU - 2; i += 2) {
    const r = rings[i];
    const pts = r.map((p) => p.clone().multiplyScalar(0.94).setX(p.x));
    const curve = new THREE.CatmullRomCurve3(pts);
    ribs.push(new THREE.TubeGeometry(curve, 24, 0.035, 5, false));
  }
  const keelPts = rings.map((r) => r[NV].clone().setY(r[NV].y + 0.05));
  ribs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(keelPts), 60, 0.07, 6, false));
  const ribMesh = new THREE.Mesh(merge(ribs), vesselMaterial(U, { interior: true, axis: new THREE.Vector3(1, 0, 0), freq: 6 }));
  interior.add(ribMesh);
  group.add(interior);
  return { group, sails, sailPts, interior, length: L };
}

// ------------------------------------------------------------ the airliner
export interface Plane {
  group: THREE.Group;
  interior: THREE.Group;
  fans: THREE.Object3D[];
  engines: THREE.Vector3[];
  length: number;
}

function airfoil(n = 16) {
  // a NACA-like section (x: 0 leading edge .. 1 trailing edge), closed loop
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = 0.5 - 0.5 * Math.cos((Math.PI * i) / n);
    const t = 0.12 * 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4);
    pts.push([x, t + 0.03 * Math.sin(Math.PI * x)]);
  }
  for (let i = n - 1; i >= 1; i--) {
    const [x, y] = pts[i];
    const t = y - 0.03 * Math.sin(Math.PI * x);
    pts.push([x, -t + 0.03 * Math.sin(Math.PI * x)]);
  }
  return pts;
}

/** a tapered swept lifting surface from root to tip (span along `spanDir`) */
function wing(root: THREE.Vector3, chord0: number, chord1: number, span: number, sweep: number, dihedral: number, spanDir: THREE.Vector3, vertical = false) {
  const af = airfoil(14);
  const rings: THREE.Vector3[][] = [];
  const N = 10;
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const c = lerpN(chord0, chord1, s);
    const off = spanDir.clone().multiplyScalar(span * s);
    const le = root.clone().add(off).add(new THREE.Vector3(-sweep * span * s, vertical ? 0 : dihedral * span * s, 0));
    const ring = af.map(([x, y]) => {
      const p = le.clone().add(new THREE.Vector3(-x * c, 0, 0));
      if (vertical) p.z += y * c;
      else p.y += y * c;
      return p;
    });
    rings.push(ring);
  }
  return loft(rings, true);
}

export function buildPlane(U: VesselUniforms): Plane {
  const group = new THREE.Group();
  const L = 12;
  // fuselage: lathe profile along the length, then turned to lie along x
  const prof: THREE.Vector2[] = [];
  const NP = 48;
  for (let i = 0; i <= NP; i++) {
    const u = i / NP; // 0 tail .. 1 nose
    let r = 0.62;
    if (u < 0.28) r = 0.62 * Math.pow(Math.sin((u / 0.28) * Math.PI * 0.5), 0.9) * 0.92 + 0.05;
    if (u > 0.86) r = 0.62 * Math.pow(Math.max(0, 1 - (u - 0.86) / 0.14), 0.45);
    prof.push(new THREE.Vector2(Math.max(0.001, r), (u - 0.5) * L));
  }
  const fus = new THREE.LatheGeometry(prof, 28);
  fus.rotateZ(-Math.PI / 2); // lathe axis y -> x (nose at +x)
  // raise the tail cone upward a little
  const pa = fus.getAttribute('position');
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i);
    const u = x / L + 0.5;
    if (u < 0.28) pa.setY(i, pa.getY(i) + (1 - u / 0.28) * 0.35);
  }
  fus.computeVertexNormals();
  const skin: THREE.BufferGeometry[] = [fus];
  // wings, stabilisers, fin
  skin.push(wing(new THREE.Vector3(1.4, -0.25, 0.4), 2.6, 0.8, 6.2, 0.42, 0.09, new THREE.Vector3(0, 0, 1)));
  skin.push(wing(new THREE.Vector3(1.4, -0.25, -0.4), 2.6, 0.8, 6.2, 0.42, 0.09, new THREE.Vector3(0, 0, -1)));
  skin.push(wing(new THREE.Vector3(-4.5, 0.15, 0.2), 1.3, 0.5, 2.2, 0.55, 0.08, new THREE.Vector3(0, 0, 1)));
  skin.push(wing(new THREE.Vector3(-4.5, 0.15, -0.2), 1.3, 0.5, 2.2, 0.55, 0.08, new THREE.Vector3(0, 0, -1)));
  skin.push(wing(new THREE.Vector3(-3.9, 0.5, 0), 2.0, 0.8, 2.6, 0.75, 0, new THREE.Vector3(0, 1, 0), true));
  // nacelles
  const engines = [new THREE.Vector3(1.55, -0.85, 2.3), new THREE.Vector3(1.55, -0.85, -2.3)];
  const nac: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const r = 0.42 * (1 - 0.35 * Math.pow(u, 2)) + 0.03 * Math.sin(Math.PI * u);
    nac.push(new THREE.Vector2(r, (0.5 - u) * 2.0));
  }
  for (const e of engines) {
    const g = new THREE.LatheGeometry(nac, 20);
    g.rotateZ(-Math.PI / 2);
    g.translate(e.x, e.y, e.z);
    skin.push(g);
    // pylon
    skin.push(new THREE.BoxGeometry(1.2, 0.5, 0.08).translate(e.x - 0.2, e.y + 0.45, e.z));
  }
  const skinG = merge(skin);
  const body = new THREE.Mesh(skinG, vesselMaterial(U, { axis: new THREE.Vector3(1, 0, 0), freq: 3.4, axis2: new THREE.Vector3(0, 1, 0.5), plane: true, base: 0.008 }));
  const bodyX = new THREE.Mesh(skinG, vesselMaterial(U, { pass: 1, axis: new THREE.Vector3(1, 0, 0), freq: 3.4 }));
  group.add(body, bodyX);
  // interior: turbofans (fan + compressor stages + burning core + shaft), fuel lines
  const interior = new THREE.Group();
  const fans: THREE.Object3D[] = [];
  const coreMat = vesselMaterial(U, { interior: true, axis: new THREE.Vector3(0, 1, 0), freq: 10 });
  for (const e of engines) {
    const eg = new THREE.Group();
    eg.position.copy(e);
    // fan: 18 twisted blades
    const fan = new THREE.Group();
    const blades: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 18; b++) {
      const bl = new THREE.BoxGeometry(0.04, 0.36, 0.1);
      bl.rotateY(0.6);
      bl.translate(0, 0.2, 0);
      bl.rotateX((b / 18) * Math.PI * 2);
      blades.push(bl);
    }
    blades.push(new THREE.SphereGeometry(0.1, 10, 8).scale(1.4, 1, 1));
    fan.add(new THREE.Mesh(merge(blades), coreMat));
    fan.position.x = 0.75;
    eg.add(fan);
    fans.push(fan);
    // compressor / turbine stages
    const stages: THREE.BufferGeometry[] = [];
    for (let s = 0; s < 9; s++) {
      const r = 0.3 - s * 0.015 - (s > 5 ? -0.04 : 0);
      stages.push(new THREE.CylinderGeometry(r, r, 0.04, 20, 1, true).rotateZ(Math.PI / 2).translate(0.45 - s * 0.14, 0, 0));
    }
    stages.push(cyl(new THREE.Vector3(0.8, 0, 0), new THREE.Vector3(-0.95, 0, 0), 0.03, 0.03, 6));
    eg.add(new THREE.Mesh(merge(stages), coreMat));
    // combustor ring
    const comb = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.05, 8, 24).rotateY(Math.PI / 2).translate(-0.3, 0, 0), vesselMaterial(U, { interior: true, freq: 20, emissive: 3 }));
    eg.add(comb);
    interior.add(eg);
  }
  // fuel lines through the wings
  const fuel: THREE.BufferGeometry[] = [];
  for (const sgn of [1, -1]) {
    const pts = [new THREE.Vector3(0.9, -0.3, 0), new THREE.Vector3(0.9, -0.3, sgn * 1.0), new THREE.Vector3(1.2, -0.6, sgn * 2.3), new THREE.Vector3(-0.8, -0.1, sgn * 5.5)];
    fuel.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.03, 5, false));
  }
  interior.add(new THREE.Mesh(merge(fuel), coreMat));
  group.add(interior);
  return { group, interior, fans, engines, length: L };
}

function lerpN(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
