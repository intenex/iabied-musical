import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { SD } from '../songs/shut/palette.ts';
import { BOWL, AISLES, TUNNELS, SEATS, SECTIONS, GATES, GATE, pathPoint, depthOf, treadD, treadY, perimeter } from './sd-stadium-map.ts';
import { PYLONS, PYLON, SDL_U, SDL_GLSL } from './sd-stadium-light.ts';
import { NATIONS, nationOfSection, drawBanner } from './sd-seals.ts';

/**
 * The stadium's parts (internal to sd-stadium.ts, builder A): the bowl's own shadows (the upper tier over the lower
 * tier's back rows, the rim), the aisle stairs with their yellow nosings and handrails, the vomitories (the tunnel
 * mouths: holes in the picture, a warm glow from the concourse inside, the section numbers painted on the lintel),
 * the railings, the nations' painted banners on the balcony and the front wall, the outside facade with its ribs and
 * lit gates, and the pylons' ladders. Public from here: seatVisibility() and solidAt() (re-exported by sd-stadium).
 */

const lin = (hex: string) => new THREE.Color(hex);

// ---------------------------------------------------------------- the bowl as a solid (for shadows)
const [BA, BB, BC] = BOWL.bands;
const F = BOWL.fascia;
const yTopC = treadY(BC, BOWL.rows - 1);
const SOFFIT = { d0: F.d + 0.4, y0: F.y0, d1: BOWL.rim.d + 0.6, y1: yTopC - 7.5 };
function bandTop(b: typeof BA, d: number) {
  const r = Math.floor((d - b.dF) / BOWL.tread);
  return treadY(b, Math.max(0, Math.min(BOWL.rows - 1, r)));
}
/** is the plan-depth/height point (d, y) inside the concrete of the bowl? */
export function solidAt(d: number, y: number): boolean {
  if (y < 0 || d < 0) return false;
  // the lower tier (solid below its treads, to its back wall)
  if (d <= BOWL.backWall.d) {
    let top: number;
    if (d < BA.dF) top = BOWL.frontWall.y;
    else if (d < BOWL.promenade.d0) top = bandTop(BA, d);
    else if (d < BB.dF) top = BOWL.promenade.y;
    else top = bandTop(BB, d);
    if (d > BOWL.backWall.d - 0.4) top = F.y0 + 2;
    if (y < top) return true;
  }
  // the upper tier's slab: between the soffit and its treads (with the fascia at its front)
  if (d >= F.d && d <= SOFFIT.d1) {
    const s = SOFFIT.y0 + ((SOFFIT.y1 - SOFFIT.y0) * Math.max(0, d - SOFFIT.d0)) / (SOFFIT.d1 - SOFFIT.d0);
    let top: number;
    if (d < BC.dF) top = F.y1;
    else if (d < treadD(BC, BOWL.rows)) top = bandTop(BC, d);
    else top = d >= BOWL.rim.d ? BOWL.rim.y : yTopC;
    if (y >= s - 0.01 && y < top) return true;
    if (d >= BOWL.rim.d && y < BOWL.rim.y) return true;
  }
  return false;
}

const _q = new THREE.Vector3();
/** visibility (0..1) of each pylon's lamp head from world point p (sampling three points across the head) */
export function visibility(p: THREE.Vector3, out = [1, 1, 1, 1]): number[] {
  for (let k = 0; k < 4; k++) {
    const P = PYLONS[k];
    const side = new THREE.Vector3(-P.head.z, 0, P.head.x).normalize();
    let seen = 0;
    for (const off of [-0.4, 0, 0.4]) {
      const h = P.head.clone().addScaledVector(side, off * PYLON.headW);
      let blocked = false;
      const N = 40;
      for (let i = 1; i <= N && !blocked; i++) {
        // denser near the point (most occluders are close)
        const f = Math.pow(i / N, 1.7);
        _q.lerpVectors(p, h, f);
        if (solidAt(depthOf(_q.x, _q.z), _q.y)) blocked = true;
      }
      if (!blocked) seen++;
    }
    out[k] = seen / 3;
  }
  return out;
}

let seatVisCache: Uint8Array | undefined;
/**
 * Per seat, how much of each pylon's light reaches a card held there (0..255 × 4: NE, SE, SW, NW). The upper tier
 * shades the lower tier's back rows; computed once (≈0.3 s) and cached. B: pass it as an instance attribute and
 * light with sdlShadeV(…, vis / 255.0, …).
 */
export function seatVisibility(): Uint8Array {
  if (seatVisCache) return seatVisCache;
  const out = new Uint8Array(SEATS.count * 4);
  const p = new THREE.Vector3();
  const v = [1, 1, 1, 1];
  for (let i = 0; i < SEATS.count; i++) {
    const yaw = SEATS.yaw[i];
    p.set(SEATS.pos[i * 3] + Math.sin(yaw) * 0.28, SEATS.pos[i * 3 + 1] + 0.8, SEATS.pos[i * 3 + 2] + Math.cos(yaw) * 0.28);
    // only the back rows of band 1 and the rows near the rim can be shaded: skip the rest
    const b = SEATS.band[i];
    if (b === 1 && SEATS.row[i] > 12) visibility(p, v);
    else v.fill(1);
    for (let k = 0; k < 4; k++) out[i * 4 + k] = Math.round(v[k] * 255);
  }
  seatVisCache = out;
  return out;
}

// ---------------------------------------------------------------- materials
/** the concrete shader for the instanced parts (aisle steps, vomitories): lit, weathered, with painted nosings */
export function partsConcrete() {
  return new THREE.ShaderMaterial({
    uniforms: { ...SDL_U, uConcrete: { value: lin(SD.concrete) }, uNosing: { value: lin(SD.cardGold).multiplyScalar(0.8) } },
    vertexShader: /* glsl */ `
      attribute vec4 aVis; attribute float aNose;
      varying vec3 vW; varying vec3 vN; varying vec4 vVis; varying vec3 vL; varying float vNose;
      void main(){
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vVis = aVis; vL = position; vNose = aNose;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${NOISE}
      ${SDL_GLSL}
      uniform vec3 uConcrete, uNosing;
      varying vec3 vW; varying vec3 vN; varying vec4 vVis; varying vec3 vL; varying float vNose;
      void main(){
        vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW);
        float big = fbm3(vW * 0.035);
        vec3 alb = uConcrete * (0.6 + 0.42 * big + 0.1 * vnoise(vW * 0.7) + 0.05 * vnoise(vW * 8.0));
        // the yellow nosing: a painted band along the step's front top edge (local box: −0.5..0.5, front = +z)
        if (vNose > 0.5 && vNose < 1.5 && vL.z > 0.5 - 0.09 && vL.y > 0.5 - 0.12) alb = mix(alb, uNosing * (0.7 + 0.4 * vnoise(vW * 3.0)), 0.9);
        vec3 dif, spec;
        sdlShadeV(vW, n, v, 10.0, vVis, dif, spec);
        // the facade's ribs (aNose 2): the concourse's lamps from their foot
        if (vNose > 1.5) dif += vec3(1.0, 0.7, 0.42) * 0.55 * exp(-vW.y / 9.0);
        vec3 col = alb / 3.14159 * dif + spec * 0.02;
        gl_FragColor = vec4(sdlFog(col, vW), 1.0);
      }`,
  });
}

// ---------------------------------------------------------------- the aisle stairs
/** the intermediate steps (two steps per row) up every aisle, their yellow nosings, and a handrail up the normal aisles */
export function buildAisles(env: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const mats: THREE.Matrix4[] = [];
  const vis: number[] = [];
  const nose: number[] = [];
  const v4 = [1, 1, 1, 1];
  const railParts: THREE.BufferGeometry[] = [];
  const p = new THREE.Vector3();
  for (const a of AISLES) {
    const B = BOWL.bands[a.band];
    const tun = TUNNELS.find((t) => t.band === a.band && t.k === a.k);
    for (let r = 0; r < BOWL.rows; r++) {
      if (tun && r >= tun.rows[0] && r < tun.rows[0] + vomRows(a.band)) continue;
      const d = treadD(B, r) + BOWL.tread * 0.75;
      const pp = pathPoint(a.u, d);
      const y = treadY(B, r) + B.riser / 4;
      // the width of the aisle at this depth (a u-wedge: wider toward the back in the ends)
      const w = a.width * (perimeterRatio(a.u, d, B));
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-pp.nx, -pp.nz));
      mats.push(new THREE.Matrix4().compose(p.set(pp.x, y, pp.z), q, new THREE.Vector3(w - 0.04, B.riser / 2, BOWL.tread / 2)));
      visibility(p.set(pp.x, y + 0.5, pp.z), v4);
      vis.push(...v4);
      nose.push(1);
    }
    // a handrail up the middle of a normal aisle: posts every third row, the rail 0.9 m over the step line
    if (!a.tunnel) {
      const pts: THREE.Vector3[] = [];
      for (let r = 0; r < BOWL.rows; r += 3) {
        const d = treadD(B, r) + BOWL.tread * 0.5;
        const pp = pathPoint(a.u, d);
        pts.push(new THREE.Vector3(pp.x, treadY(B, r) + B.riser * 0.25, pp.z));
      }
      for (let i = 0; i < pts.length; i++) {
        const top = pts[i].clone().add(new THREE.Vector3(0, 0.92, 0));
        railParts.push(tube(pts[i], top, 0.022));
        if (i > 0) railParts.push(tube(pts[i - 1].clone().add(new THREE.Vector3(0, 0.92, 0)), top, 0.024));
      }
    }
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  box.setAttribute('aVis', new THREE.InstancedBufferAttribute(new Float32Array(vis), 4));
  box.setAttribute('aNose', new THREE.InstancedBufferAttribute(new Float32Array(nose), 1));
  const steps = new THREE.InstancedMesh(box, partsConcrete(), mats.length);
  mats.forEach((m, i) => steps.setMatrixAt(i, m));
  steps.frustumCulled = false;
  g.add(steps);
  const rails = new THREE.Mesh(mergeGeometries(railParts)!, railMaterial(env));
  rails.frustumCulled = false;
  g.add(rails);
  return g;
}
/** how much wider a u-interval is at depth d than at the band's reference row (1 on the straights) */
function perimeterRatio(u: number, d: number, B: typeof BA) {
  const a = pathPoint(u, d);
  const b = pathPoint(u + 1e-4, d);
  const ar = pathPoint(u, B.dF + BOWL.tread * (BOWL.refRow + 0.55));
  const br = pathPoint(u + 1e-4, B.dF + BOWL.tread * (BOWL.refRow + 0.55));
  return Math.hypot(b.x - a.x, b.z - a.z) / Math.max(1e-6, Math.hypot(br.x - ar.x, br.z - ar.z));
}

/** a round steel member from a to b */
export function tube(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 6): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  g.deleteAttribute('uv');
  return g;
}
export function railMaterial(env: THREE.Texture) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(0.05, 0.07, 0.06), roughness: 0.42, metalness: 0.55, envMap: env, envMapIntensity: 0.06 });
}

// ---------------------------------------------------------------- the railings
/** railings round the bowl: the front wall, band 1's front wall over the promenade, the balcony, the rim */
export function buildRails(env: THREE.Texture): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const lines = [
    { d: 0.14, y: BOWL.frontWall.y, h: 1.05 },
    { d: BB.dF + 0.06, y: BB.yF, h: 0.95 },
    { d: F.d + 0.12, y: F.y1, h: 1.08 },
    { d: BOWL.rim.d + 0.3, y: BOWL.rim.y, h: 1.1 },
  ];
  /** the front rail opens at each gate (band 0's aisle feet) */
  const gateGap = (u: number) => GATES.some((g) => {
    const du = Math.abs(((u - g.u + 1.5) % 1) - 0.5);
    return du * perimeter(0.14) < g.width / 2 + 0.25;
  });
  for (const L of lines) {
    const front = L === lines[0];
    const P = perimeter(L.d);
    const n = Math.round(P / (front ? 0.6 : 2.4));
    let prevTop: THREE.Vector3 | undefined;
    let prevMid: THREE.Vector3 | undefined;
    let first: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const pp = pathPoint(u, L.d);
      const base = new THREE.Vector3(pp.x, L.y, pp.z);
      const top = base.clone().add(new THREE.Vector3(0, L.h, 0));
      const mid = base.clone().add(new THREE.Vector3(0, L.h * 0.5, 0));
      if (front && gateGap(u)) {
        prevTop = undefined;
        prevMid = undefined;
        continue;
      }
      if (i < n && (!front || i % 4 === 0 || (prevTop === undefined))) parts.push(tube(base, top, 0.03, 5));
      if (prevTop && prevMid) {
        parts.push(tube(prevTop, top, 0.035, 6));
        parts.push(tube(prevMid, mid, 0.018, 5));
      }
      prevTop = top;
      prevMid = mid;
      if (i === 0) first = [top, mid];
    }
    void first;
  }
  const m = new THREE.Mesh(mergeGeometries(parts)!, railMaterial(env));
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------- the vomitories
/** rows a vomitory's roof slab covers in each band (a 2.4 m tunnel under rows of this rake) */
export const vomRows = (band: number) => Math.ceil(2.4 / BOWL.bands[band].riser);

/** the section numbers painted on the lintels (one canvas atlas: "36 · 37" per tunnel) */
function lintelAtlas(): { tex: THREE.CanvasTexture; cols: number; rows: number } {
  const cols = 6;
  const rows = Math.ceil(TUNNELS.length / cols);
  const W = 512;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = cols * W;
  cv.height = rows * H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, cv.width, cv.height);
  TUNNELS.forEach((t, i) => {
    const x = (i % cols) * W;
    const y = Math.floor(i / cols) * H;
    // white stencil numerals on the concrete (alpha = paint): ← ACW | CW →
    c.fillStyle = '#fff';
    c.font = '800 92px "Big Shoulders Display", sans-serif';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillText(`◂ ${t.secACW}`, x + W * 0.27, y + H * 0.54);
    c.fillText(`${t.secCW} ▸`, x + W * 0.73, y + H * 0.54);
    c.fillRect(x + W / 2 - 3, y + H * 0.2, 6, H * 0.64);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  return { tex, cols, rows };
}

/** each tunnel aisle's vomitory: side walls, roof slab and lintel, a dark mouth with the concourse's warm glow
 *  deep inside, guard rails round the roof, the section numbers painted on the lintel */
export function buildVoms(env: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const shell: THREE.Matrix4[] = [];
  const shellVis: number[] = [];
  const mouths: THREE.Matrix4[] = [];
  const lintels: THREE.Matrix4[] = [];
  const lintelIdx: number[] = [];
  const railParts: THREE.BufferGeometry[] = [];
  const v4 = [1, 1, 1, 1];
  const p = new THREE.Vector3();
  TUNNELS.forEach((t, ti) => {
    const B = BOWL.bands[t.band];
    const r0 = t.rows[0];
    const nr = vomRows(t.band);
    const a = AISLES.find((x) => x.band === t.band && x.k === t.k)!;
    const d0 = treadD(B, r0);
    const d1 = treadD(B, r0 + nr);
    const y0 = treadY(B, r0);
    const roof = y0 + 2.4;
    const dm = (d0 + d1) / 2;
    const pp = pathPoint(t.u, dm);
    const yaw = Math.atan2(-pp.nx, -pp.nz);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const W = a.width * perimeterRatio(t.u, d0, B);
    const fwd = new THREE.Vector3(-pp.nx, 0, -pp.nz);
    const side = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const L = d1 - d0;
    const c = new THREE.Vector3(pp.x, 0, pp.z);
    const add = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => {
      const pos = c.clone().addScaledVector(side, cx).addScaledVector(fwd, cz).setY(cy);
      shell.push(new THREE.Matrix4().compose(pos, q, new THREE.Vector3(sx, sy, sz)));
      visibility(p.copy(pos).setY(cy + sy / 2 + 0.3), v4);
      shellVis.push(...v4);
    };
    // the side walls (full height, the length of the slab), the roof slab, the lintel over the mouth
    for (const s of [-1, 1]) add((s * (W - 0.18)) / 2, (y0 - 0.4 + roof + 0.3) / 2, 0, 0.18, roof + 0.3 - (y0 - 0.4), L);
    add(0, roof + 0.15, 0, W, 0.3, L);
    add(0, roof - 0.25, L / 2 - 0.12, W - 0.3, 0.5, 0.24);
    // the mouth (a dark opening, the glow deep inside), set just behind the lintel's face
    const mouthPos = c.clone().addScaledVector(fwd, L / 2 - 0.3).setY((y0 + roof - 0.5) / 2);
    mouths.push(new THREE.Matrix4().compose(mouthPos, q, new THREE.Vector3(W - 0.36, roof - 0.5 - y0, 1)));
    // the painted numbers on the lintel's face
    const lp = c.clone().addScaledVector(fwd, L / 2 + 0.005).setY(roof - 0.25);
    lintels.push(new THREE.Matrix4().compose(lp, q, new THREE.Vector3(W - 0.4, 0.42, 1)));
    lintelIdx.push(ti);
    // guard rails round the roof (sides and back)
    const corner = (sx: number, sz: number, h: number) => c.clone().addScaledVector(side, (sx * (W - 0.1)) / 2).addScaledVector(fwd, (sz * L) / 2).setY(roof + 0.3 + h);
    for (const [ax, az, bx, bz] of [
      [-1, -1, -1, 1],
      [1, -1, 1, 1],
      [-1, 1, 1, 1],
    ]) {
      railParts.push(tube(corner(ax, az, 1.0), corner(bx, bz, 1.0), 0.03));
      railParts.push(tube(corner(ax, az, 0), corner(ax, az, 1.0), 0.03));
      railParts.push(tube(corner(bx, bz, 0), corner(bx, bz, 1.0), 0.03));
    }
  });
  const box = new THREE.BoxGeometry(1, 1, 1);
  box.setAttribute('aVis', new THREE.InstancedBufferAttribute(new Float32Array(shellVis), 4));
  box.setAttribute('aNose', new THREE.InstancedBufferAttribute(new Float32Array(shell.length), 1));
  const sm = new THREE.InstancedMesh(box, partsConcrete(), shell.length);
  shell.forEach((m, i) => sm.setMatrixAt(i, m));
  sm.frustumCulled = false;
  g.add(sm);
  // the mouths: black with a warm glow low and deep (the concourse's lamps), the tunnel's walls falling away
  const mouthMat = new THREE.ShaderMaterial({
    uniforms: { uGlow: { value: 1 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uGlow; varying vec2 vUv;
      void main(){
        vec2 q = vUv - vec2(0.5, 0.0);
        // a perspective of the tunnel: a smaller lit doorway at the far end, the walls dark round it
        vec2 door = abs(vUv - vec2(0.5, 0.36)) / vec2(0.2, 0.36);
        float inDoor = 1.0 - smoothstep(0.85, 1.0, max(door.x, door.y));
        float floorGlow = exp(-vUv.y * 5.0) * (1.0 - smoothstep(0.2, 0.5, abs(q.x)));
        vec3 warm = vec3(1.0, 0.62, 0.3);
        // the far doorway only glimmers; the floor catches a little of it
        vec3 col = warm * (0.012 * inDoor * (0.4 + 0.6 * smoothstep(0.75, 0.0, vUv.y)) + 0.01 * floorGlow) * uGlow;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mouth = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mouthMat, mouths.length);
  mouths.forEach((m, i) => mouth.setMatrixAt(i, m));
  mouth.frustumCulled = false;
  g.add(mouth);
  // the lintel numbers: paint on the concrete, lit like it
  const atlas = lintelAtlas();
  const lg = new THREE.PlaneGeometry(1, 1);
  lg.setAttribute('aTile', new THREE.InstancedBufferAttribute(new Float32Array(lintelIdx), 1));
  const lintelMat = new THREE.ShaderMaterial({
    uniforms: { ...SDL_U, uMap: { value: atlas.tex }, uGrid: { value: new THREE.Vector2(atlas.cols, atlas.rows) } },
    vertexShader: /* glsl */ `
      attribute float aTile; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      uniform vec2 uGrid;
      void main(){
        float i = aTile; vec2 cell = vec2(mod(i, uGrid.x), floor(i / uGrid.x));
        vUv = (cell + uv * vec2(1.0, 1.0)) / uGrid; vUv.y = 1.0 - (cell.y + (1.0 - uv.y)) / uGrid.y;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz;
        vN = normalize(mat3(modelMatrix * instanceMatrix) * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${NOISE}
      ${SDL_GLSL}
      uniform sampler2D uMap; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      void main(){
        float a = texture2D(uMap, vUv).r;
        a *= 0.75 + 0.25 * vnoise(vW * 9.0);
        if (a < 0.05) discard;
        vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW);
        vec3 dif, spec; sdlShade(vW, n, v, 6.0, dif, spec);
        vec3 col = vec3(0.78, 0.77, 0.72) / 3.14159 * dif;
        gl_FragColor = vec4(sdlFog(col, vW), a);
      }`,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const lint = new THREE.InstancedMesh(lg, lintelMat, lintels.length);
  lintels.forEach((m, i) => lint.setMatrixAt(i, m));
  lint.frustumCulled = false;
  g.add(lint);
  const rails = new THREE.Mesh(mergeGeometries(railParts)!, railMaterial(env));
  rails.frustumCulled = false;
  g.add(rails);
  return g;
}

// ---------------------------------------------------------------- the banners
const BANNER = {
  /** the balcony (band 2's fascia): hung over the rail, down the fascia's face */
  fascia: { w: 6.4, h: 2.5, top: F.y1 + 0.95, d: F.d - 0.05 },
  /** the lower tier's front wall: hung over its rail */
  front: { w: 4.2, h: 1.7, top: BOWL.frontWall.y + 0.95, d: -0.05 },
};
/** the nations' painted banners: one per balcony section (band 2) and one per front-wall section (band 0) */
export function buildBanners(): THREE.Mesh {
  // the atlas: 12 nations, 512 × 256 each, painted with sd-seals
  const cols = 4;
  const rows = 3;
  const TW = 512;
  const TH = 256;
  const cv = document.createElement('canvas');
  cv.width = cols * TW;
  cv.height = rows * TH;
  const c = cv.getContext('2d')!;
  NATIONS.forEach((_, n) => drawBanner(c, n, (n % cols) * TW, Math.floor(n / cols) * TH, TW, TH, { seed: n * 3.7, wear: 0.7 }));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const NX = 10;
  const NY = 4;
  const hang = (sec: number, spec: typeof BANNER.fascia) => {
    const S = SECTIONS[sec];
    const n = nationOfSection(sec);
    const tile = new THREE.Vector2(n % cols, Math.floor(n / cols));
    const mid = pathPoint(S.uMid, spec.d);
    const len = perimeter(spec.d);
    const du = spec.w / len;
    const base = pos.length / 3;
    const seed = Math.sin(sec * 12.9898) * 43758.5453;
    const rnd = seed - Math.floor(seed);
    for (let j = 0; j <= NY; j++)
      for (let i = 0; i <= NX; i++) {
        const fx = i / NX;
        const fy = j / NY;
        const u = S.uMid + (fx - 0.5) * du;
        // the cloth sags between its two ties at the top corners and bellies out a little
        const sag = Math.sin(fx * Math.PI) * 0.12 * (1 - fy * 0.6);
        const belly = Math.sin(fx * Math.PI) * Math.sin(fy * Math.PI) * 0.07 + Math.sin(fx * 9 + rnd * 6) * 0.015;
        const pp = pathPoint(u, spec.d - belly);
        pos.push(pp.x, spec.top - sag - fy * spec.h, pp.z);
        nor.push(-mid.nx, 0, -mid.nz);
        uv.push((tile.x + fx) / cols, 1 - (tile.y + fy) / rows);
      }
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const a = base + j * (NX + 1) + i;
        idx.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2);
      }
  };
  for (let sec = 62; sec <= 100; sec++) hang(sec, BANNER.fascia);
  for (let sec = 1; sec <= 27; sec++) hang(sec, BANNER.front);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...SDL_U, uMap: { value: tex } },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vW; varying vec3 vN; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${NOISE}
      ${SDL_GLSL}
      uniform sampler2D uMap; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      void main(){
        vec3 alb = texture2D(uMap, vUv).rgb;
        alb = pow(alb, vec3(2.2)) * (0.86 + 0.14 * vnoise(vW * 1.5));
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        vec3 dif, spec; sdlShade(vW, n, v, 4.0, dif, spec);
        vec3 col = alb / 3.14159 * dif + spec * 0.01;
        gl_FragColor = vec4(sdlFog(col, vW), 1.0);
      }`,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------- the facade and the pylons' ladders
/** the outside: concrete ribs up the outer wall, ledges at the concourse levels, lit gates at the foot */
export function buildFacade(): THREE.Group {
  const g = new THREE.Group();
  const d = BOWL.rim.d + 0.6;
  const P = perimeter(d);
  const n = Math.round(P / 7.2);
  const mats: THREE.Matrix4[] = [];
  const vis: number[] = [];
  const gates: THREE.Matrix4[] = [];
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const pp = pathPoint(u, d + 0.5);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-pp.nx, -pp.nz));
    mats.push(new THREE.Matrix4().compose(new THREE.Vector3(pp.x, BOWL.rim.y / 2, pp.z), q, new THREE.Vector3(0.9, BOWL.rim.y + 0.6, 1.0)));
    vis.push(1, 1, 1, 1);
    if (i % 6 === 3) {
      const gp = pathPoint(u + 0.5 / n, d + 0.02);
      const gq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(gp.nx, gp.nz));
      gates.push(new THREE.Matrix4().compose(new THREE.Vector3(gp.x, 2.2, gp.z), gq, new THREE.Vector3(4.2, 4.4, 1)));
    }
  }
  // ledges (the concourse floors) as ribs lying round
  for (const y of [BOWL.promenade.y, F.y0 - 0.5]) {
    const m = Math.round(P / 3);
    for (let i = 0; i < m; i++) {
      const u = (i + 0.5) / m;
      const pp = pathPoint(u, d + 0.35);
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-pp.nx, -pp.nz));
      mats.push(new THREE.Matrix4().compose(new THREE.Vector3(pp.x, y, pp.z), q, new THREE.Vector3(3.2, 0.5, 0.7)));
      vis.push(1, 1, 1, 1);
    }
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  box.setAttribute('aVis', new THREE.InstancedBufferAttribute(new Float32Array(vis), 4));
  box.setAttribute('aNose', new THREE.InstancedBufferAttribute(new Float32Array(mats.length).fill(2), 1));
  const ribs = new THREE.InstancedMesh(box, partsConcrete(), mats.length);
  mats.forEach((m, i) => ribs.setMatrixAt(i, m));
  ribs.frustumCulled = false;
  g.add(ribs);
  const gateMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `varying vec2 vUv; void main(){ float l = 0.25 + 0.75 * smoothstep(1.0, 0.2, vUv.y); vec2 e = abs(vUv - 0.5) * 2.0; float frame = step(0.92, max(e.x, e.y)); vec3 col = vec3(1.0, 0.66, 0.34) * 0.9 * l; gl_FragColor = vec4(mix(col, vec3(0.002), frame), 1.0); }`,
  });
  const gate = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), gateMat, gates.length);
  gates.forEach((m, i) => gate.setMatrixAt(i, m));
  gate.frustumCulled = false;
  g.add(gate);
  return g;
}

/** a caged ladder up each pylon's field-side leg */
export function buildLadders(env: THREE.Texture): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  for (const P of PYLONS) {
    const inward = new THREE.Vector3(-P.base.x, 0, -P.base.z).normalize();
    const side = new THREE.Vector3(-inward.z, 0, inward.x);
    const top = P.head.y - PYLON.headH / 2 - 0.5;
    // the ladder rises up the middle of the tower's field face (the face tapers 7 m → 2.6 m)
    const face = (y: number) => P.base.clone().addScaledVector(inward, THREE.MathUtils.lerp(3.5, 1.3, y / top) + 0.35).setY(y);
    for (const s of [-0.22, 0.22]) {
      for (let k = 0; k < 12; k++) {
        const y0 = (top * k) / 12;
        const y1 = (top * (k + 1)) / 12;
        parts.push(tube(face(y0).addScaledVector(side, s), face(y1).addScaledVector(side, s), 0.03, 5));
      }
    }
    for (let y = 0.3; y < top; y += 0.3) parts.push(tube(face(y).addScaledVector(side, -0.22), face(y).addScaledVector(side, 0.22), 0.016, 4));
    // the safety cage: hoops every 1.2 m from 2.5 m up, and its five long bars
    for (let y = 2.5; y < top; y += 1.2) {
      const c = face(y).addScaledVector(inward, 0.38);
      let prev: THREE.Vector3 | undefined;
      for (let a = 0; a <= 8; a++) {
        const th = Math.PI * (a / 8);
        const p = c.clone().addScaledVector(side, Math.cos(th) * 0.36).addScaledVector(inward, Math.sin(th) * 0.36 - 0.05);
        if (prev) parts.push(tube(prev, p, 0.012, 4));
        prev = p;
      }
    }
    for (const th of [0.15, 0.5, 0.85].map((x) => x * Math.PI)) {
      const a = face(2.5).addScaledVector(inward, 0.33 + Math.sin(th) * 0.36).addScaledVector(side, Math.cos(th) * 0.36);
      const b = face(top).addScaledVector(inward, 0.33 + Math.sin(th) * 0.36).addScaledVector(side, Math.cos(th) * 0.36);
      parts.push(tube(a, b, 0.014, 4));
    }
  }
  const m = new THREE.Mesh(mergeGeometries(parts)!, railMaterial(env));
  m.frustumCulled = false;
  return m;
}

/** a 1D mask per band: 1 where u falls in an aisle (for the terrace shader's nosings and wet stair treads) */
export function aisleMaskTexture(): THREE.DataTexture {
  const W = 8192;
  const data = new Uint8Array(W * 4);
  for (let x = 0; x < W; x++) {
    const u = (x + 0.5) / W;
    for (let b = 0; b < 3; b++) {
      let inSeats = false;
      const first = BOWL.bands[b].first;
      for (let k = 0; k < BOWL.bands[b].sections && !inSeats; k++) {
        const S = SECTIONS[first + k];
        if (u >= S.u0 && u <= S.u1) inSeats = true;
      }
      data[x * 4 + b] = inSeats ? 0 : 255;
    }
    data[x * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, W, 1, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- the gates
/** a flight of steps down the front wall's face at the foot of every band-0 aisle (D's march onto the apron) */
export function buildGates(env: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const mats: THREE.Matrix4[] = [];
  const vis: number[] = [];
  const nose: number[] = [];
  const railParts: THREE.BufferGeometry[] = [];
  const h = BOWL.frontWall.y / GATE.steps;
  for (const G of GATES) {
    const yaw = Math.atan2(G.facing.x, G.facing.z);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const side = new THREE.Vector3(-G.facing.z, 0, G.facing.x);
    for (let s = 0; s < GATE.steps; s++) {
      // step s: its top at (steps − s) · h, running out from the wall's face
      const top = BOWL.frontWall.y - (s + 1) * h;
      const pp = pathPoint(G.u, -(s + 0.5) * GATE.run);
      mats.push(new THREE.Matrix4().compose(new THREE.Vector3(pp.x, top / 2, pp.z), q, new THREE.Vector3(G.width, Math.max(0.05, top), GATE.run)));
      vis.push(1, 1, 1, 1);
      nose.push(1);
    }
    // handrails down both sides of the flight
    for (const sgn of [-1, 1]) {
      const a = G.top.clone().addScaledVector(side, (sgn * G.width) / 2).add(new THREE.Vector3(0, 0.95, 0));
      const b = G.foot.clone().addScaledVector(side, (sgn * G.width) / 2).add(new THREE.Vector3(0, 0.95, 0));
      railParts.push(tube(a, b, 0.03));
      railParts.push(tube(b, b.clone().setY(0), 0.03));
      railParts.push(tube(a, a.clone().setY(BOWL.frontWall.y), 0.03));
    }
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  box.setAttribute('aVis', new THREE.InstancedBufferAttribute(new Float32Array(vis), 4));
  box.setAttribute('aNose', new THREE.InstancedBufferAttribute(new Float32Array(nose), 1));
  const steps = new THREE.InstancedMesh(box, partsConcrete(), mats.length);
  mats.forEach((m, i) => steps.setMatrixAt(i, m));
  steps.frustumCulled = false;
  g.add(steps);
  const rails = new THREE.Mesh(mergeGeometries(railParts)!, railMaterial(env));
  rails.frustumCulled = false;
  g.add(rails);
  return g;
}
