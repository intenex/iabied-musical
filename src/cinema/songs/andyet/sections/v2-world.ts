import * as THREE from 'three';
import { engraveMaterial, withGlow } from '../../../kit/engrave.ts';

/**
 * VERSE 2's world: THE TEACHING BOARD. The gods' round table, lit bright and
 * turned into an engraved diagram: ivory paper printed with a planisphere
 * graticule and a fine blue-ink grid, a brass rim, the candlelit hall dark
 * beyond it. Every verse-2 set (balance, river, tiles, town, hand plate,
 * the domains) stands somewhere on this one table.
 *
 * Light: one warm key (soft shadows: the key wobbles over a small disc across
 * the sub-frames, so the accumulation averages a true penumbra), a sky/paper
 * hemisphere fill, a cool Cherenkov rim from behind. Materials: paper,
 * brass, ivory, engraved obsidian (the pieces), ink.
 */

export const TABLE_R = 7;
export const INK = new THREE.Color('#18140F');
export const PENCIL = new THREE.Color('#1F3F99');
export const CHER = new THREE.Color('#3D7BFF');
export const BONE = new THREE.Color('#ECE6D8');
/** key light direction (towards the light): upper left, a little in front */
export const KEY_DIR = new THREE.Vector3(-0.55, 0.95, 0.42).normalize();

export function brassMat(rough = 0.3, tint = 0xc99a4f) {
  return new THREE.MeshStandardMaterial({ color: tint, metalness: 1, roughness: rough, envMapIntensity: 0.55 });
}
export function ivoryMat(color = 0xebe2cc, rough = 0.42) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, envMapIntensity: 0.45 });
}
/** the pieces: engraved obsidian, contour lines across the form, key from the scene's key */
export function pieceMat(freq = 260, o: { glowAmt?: number; rimAmt?: number; line?: number; base?: number; mode?: 'contour' | 'axis' | 'hatch'; axis?: THREE.Vector3 } = {}) {
  return engraveMaterial({
    mode: o.mode ?? 'contour',
    freq,
    warp: 0.0,
    axis: o.axis,
    line: o.line ?? 0xf1e9d8,
    base: o.base ?? 0x07080b,
    keyDir: KEY_DIR,
    rim: 0x5b8fff,
    rimAmt: o.rimAmt ?? 0.55,
    glowAmt: o.glowAmt ?? 0,
    fogDensity: 0,
  });
}
export { withGlow };

/** paper with ink: MeshStandardMaterial + a procedural ink layer in world xz */
/** the lamp pool on the board: (centre x, centre z, radius, how dark the paper falls outside it 0..1), set per shot */
export const POOL_U = { value: new THREE.Vector4(0, 0, 100, 0) };
/** the paper's tooth (world height of its fibre relief): raking light shows it; 0 = flat */
export const TOOTH_U = { value: 0 };
function tableMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0, envMapIntensity: 0.18 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPool = POOL_U;
    sh.uniforms.uTooth = TOOTH_U;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vTW;
        uniform vec4 uPool;
        uniform float uTooth;
        float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
        float fb2(vec2 p){ float s = 0.0, a = 0.5; for(int i = 0; i < 5; i++){ s += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
        // an ink line of world width w at distance d, energy-conserving below a pixel
        float inkLine(float d, float w, float aa){ float ww = max(w, aa); return (1.0 - smoothstep(ww*0.5 - aa*0.5, ww*0.5 + aa*0.5, d)) * (w / ww); }
        float gridL(float c, float s, float w){ float aa = fwidth(c) * 1.2; float d = abs(fract(c / s - 0.5) - 0.5) * s; return inkLine(d, w, aa); }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        {
          vec2 p = vTW.xz;
          float r = length(p);
          // paper: warm ivory, fibres, faint foxing
          vec3 paper = vec3(0.88, 0.78, 0.6);
          float fib = fb2(p * vec2(38.0, 9.0)) - 0.5;
          float fox = smoothstep(0.55, 0.9, fb2(p * 0.9 + 3.0));
          paper *= 1.0 + fib * 0.05;
          paper = mix(paper, paper * vec3(0.93, 0.86, 0.74), fox * 0.35);
          // toward the brass rim the paper browns a little (handled, old)
          paper *= mix(1.0, 0.86, smoothstep(${(TABLE_R * 0.72).toFixed(2)}, ${TABLE_R.toFixed(2)}, r));
          vec3 ink = vec3(0.094, 0.078, 0.059);
          vec3 blue = vec3(0.16, 0.25, 0.55);
          float aaR = fwidth(r) * 1.2;
          // blue-ink graph grid (fine) and major lines
          float g1 = max(gridL(p.x, 0.1, 0.0026), gridL(p.y, 0.1, 0.0026));
          float g2 = max(gridL(p.x, 0.5, 0.006), gridL(p.y, 0.5, 0.006));
          // planisphere graticule: rings and spokes in sepia
          float ring = inkLine(abs(fract(r / 1.0 - 0.5) - 0.5) * 1.0, 0.012, aaR) + 0.5 * inkLine(abs(fract(r / 0.25 - 0.5) - 0.5) * 0.25, 0.004, aaR);
          float ang = atan(p.y, p.x);
          float sp = abs(fract(ang / 0.2618 - 0.5) - 0.5) * 0.2618 * r;
          float spoke = inkLine(sp, 0.007, fwidth(ang) * r * 1.2 + 1e-5) * smoothstep(0.3, 0.6, r);
          // an engraved relief map: contour lines of a smooth field, every tenth one heavier
          float hgt = fb2(p * 0.55 + 11.0) * 12.0;
          float aaH = fwidth(hgt) * 1.1;
          float cl = abs(fract(hgt - 0.5) - 0.5);
          float contour = (1.0 - smoothstep(0.06 - aaH, 0.06 + aaH, cl)) * clamp(0.12 / max(aaH, 1e-4), 0.0, 1.0);
          float cl5 = abs(fract(hgt / 5.0 - 0.5) - 0.5) * 5.0;
          contour = max(contour * 0.6, (1.0 - smoothstep(0.1 - aaH, 0.1 + aaH, cl5)) * clamp(0.2 / max(aaH, 1e-4), 0.0, 1.0));
          // a double rule near the rim
          float rule = inkLine(abs(r - ${(TABLE_R - 0.35).toFixed(2)}), 0.02, aaR) + inkLine(abs(r - ${(TABLE_R - 0.46).toFixed(2)}), 0.006, aaR);
          vec3 col = paper;
          col = mix(col, blue, clamp(g1 * 0.14 + g2 * 0.3, 0.0, 1.0));
          col = mix(col, vec3(0.42, 0.3, 0.18), clamp(contour * 0.32, 0.0, 1.0));
          col = mix(col, ink, clamp(ring * 0.5 + spoke * 0.3 + rule * 0.7, 0.0, 1.0));
          // the lamp pool: outside it the paper falls off toward the dark hall (a soft, wide penumbra)
          float pr = length(p - uPool.xy) / max(uPool.z, 1e-3);
          col *= mix(1.0, 1.0 - uPool.w, smoothstep(0.55, 1.35, pr));
          diffuseColor.rgb *= col;
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        if (uTooth > 0.0) {
          // the paper's tooth: a fibre relief bump-mapped from screen derivatives (fades out where it would alias)
          vec2 pt = vTW.xz;
          float fadeT = 1.0 - smoothstep(0.004, 0.016, length(fwidth(pt)));
          float hh = (fb2(pt * vec2(38.0, 9.0)) + 0.5 * fb2(pt * vec2(140.0, 36.0) + 5.0)) * uTooth * fadeT;
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2);
          normal = normalize(abs(det) * normal - grad);
        }`,
      );
  };
  return m;
}

export interface World {
  root: THREE.Group;
  table: THREE.Mesh;
  key: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  candles: THREE.Group;
  /** point the key's shadow box at a set (centre, half-size), wobbling the key over a disc for soft shadows;
   *  `dir` (towards the light) overrides KEY_DIR for this shot (KEY_DIR also steers the pieces' engraving: leave it) */
  aimKey(center: THREE.Vector3, half: number, k: number, n: number, soft?: number, dir?: THREE.Vector3): void;
  /** where the cool rim comes from, as an offset from the set (default 2.5, 3.2, -6: behind right, about 27° up);
   *  a lower rim grazes the silhouettes and leaves the flat paper alone */
  rimFrom: THREE.Vector3;
  /** the hall's warm haze: 0 = the old near-black walls, 1 = the candle glow low on them */
  hallGlow(amt: number): void;
}

export function buildWorld(renderer: THREE.WebGLRenderer, lens: Record<string, THREE.IUniform>): World {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const root = new THREE.Group();
  root.name = 'v2-world';
  const table = new THREE.Mesh(new THREE.CircleGeometry(TABLE_R, 256).rotateX(-Math.PI / 2), tableMaterial());
  table.receiveShadow = true;
  root.add(table);
  // brass rim and the dark wooden apron
  const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(TABLE_R + 0.02, 0.07, 24, 256).rotateX(Math.PI / 2), brassMat(0.32));
  rimMesh.position.y = 0.0;
  root.add(rimMesh);
  const apron = new THREE.Mesh(
    new THREE.CylinderGeometry(TABLE_R + 0.06, TABLE_R + 0.2, 0.9, 128, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x2a170c, roughness: 0.55, metalness: 0 }),
  );
  apron.position.y = -0.47;
  root.add(apron);
  // the hall: dark warm walls far away, candles that fall into bokeh
  const hallGeo = new THREE.CylinderGeometry(22, 22, 14, 64, 24, true);
  {
    // the walls glow faintly warm low down (the candles' light on old wood), black above
    const pa = hallGeo.getAttribute('position');
    const col = new Float32Array(pa.count * 3);
    for (let i = 0; i < pa.count; i++) {
      const y = pa.getY(i) + 4;
      const a = pa.getX(i) === 0 && pa.getZ(i) === 0 ? 0 : Math.atan2(pa.getZ(i), pa.getX(i));
      const band = Math.exp(-Math.pow((y - 0.9) / 2.4, 2)) * (0.75 + 0.25 * Math.sin(a * 5.0 + 1.3));
      col.set([0.0033 + 0.05 * band, 0.0024 + 0.024 * band, 0.0018 + 0.009 * band], i * 3);
    }
    hallGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const hallMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: THREE.BackSide });
  const hall = new THREE.Mesh(hallGeo, hallMat);
  hall.position.y = 4;
  root.add(hall);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(22, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x070504 }));
  floor.position.y = -1.6;
  root.add(floor);
  const candles = new THREE.Group();
  {
    const n = 48;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const h = (k: number) => {
        const x = Math.sin((i + 1) * 91.7 + k * 13.1) * 43758.5453;
        return x - Math.floor(x);
      };
      const a = (i / n) * Math.PI * 2 + h(1) * 0.12;
      const rr = 11 + h(2) * 6;
      pos.set([Math.cos(a) * rr, 0.1 + h(3) * 2.6, Math.sin(a) * rr], i * 3);
      seed[i] = h(4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { ...lens, uAmt: { value: 1 } },
      vertexShader: /* glsl */ `attribute float seed; uniform float uFocus, uCoC, uPxH; uniform mat4 uBaseView, uBaseProj; varying float vA; varying float vSoft;
        void main(){ vec4 mv = uBaseView * modelMatrix * vec4(position, 1.0); gl_Position = uBaseProj * mv; float z = max(0.2, -mv.z);
          float core = (0.6 + 0.8 * seed) * uPxH * 0.012 / z; float coc = uCoC * abs(1.0/z - 1.0/uFocus); float size = max(core, coc);
          gl_PointSize = clamp(size, 1.5, 260.0); vA = clamp((core*core)/(size*size), 0.01, 1.0); vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uAmt; varying float vA; varying float vSoft; void main(){ vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if(r > 1.0) discard;
          float f = mix(exp(-r*r*5.0), 0.82 + 0.18*smoothstep(0.65, 0.97, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
          gl_FragColor = vec4(vec3(1.0, 0.62, 0.3) * vA * f * 9.0 * uAmt, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    candles.add(pts);
  }
  root.add(candles);

  const key = new THREE.DirectionalLight(new THREE.Color(1.0, 0.95, 0.86), 1.9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.012;
  key.shadow.camera.near = 0.1;
  key.shadow.camera.far = 40;
  root.add(key);
  root.add(key.target);
  const rim = new THREE.DirectionalLight(new THREE.Color(0.45, 0.62, 1.0), 1.2);
  rim.position.set(2, 3, -6);
  root.add(rim);
  root.add(rim.target);
  const hemi = new THREE.HemisphereLight(new THREE.Color(0.92, 0.94, 1.0), new THREE.Color(0.55, 0.47, 0.37), 0.32);
  root.add(hemi);

  const GOLD = Math.PI * (3 - Math.sqrt(5));
  const rimFrom = new THREE.Vector3(2.5, 3.2, -6);
  const tmpR = new THREE.Vector3();
  const tmpU = new THREE.Vector3();
  const aimKey: World['aimKey'] = (center, half, k, n, soft = 0.035, dir = KEY_DIR) => {
    // soft shadows: wobble the key direction over a small disc, one point per sub-frame
    const rr = n > 1 ? Math.sqrt((k + 0.5) / n) * soft : 0;
    const th = k * GOLD + 0.7;
    tmpR.crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    tmpU.crossVectors(tmpR, dir).normalize();
    const d = dir.clone().addScaledVector(tmpR, Math.cos(th) * rr).addScaledVector(tmpU, Math.sin(th) * rr).normalize();
    key.target.position.copy(center);
    key.position.copy(center).addScaledVector(d, 12);
    const cam = key.shadow.camera;
    cam.left = -half;
    cam.right = half;
    cam.top = half;
    cam.bottom = -half;
    cam.updateProjectionMatrix();
    key.target.updateMatrixWorld();
    key.updateMatrixWorld();
    rim.target.position.copy(center);
    rim.position.copy(center).add(rimFrom);
    rim.target.updateMatrixWorld();
  };
  const hallGlow = (amt: number) => {
    // 0 reproduces the old flat walls (their base colour is in the vertex colours); 1 is the full haze
    hallMat.color.setScalar(1);
    const c = hallGeo.getAttribute('color') as THREE.BufferAttribute;
    if ((hallGeo.userData.amt ?? -1) === amt) return;
    hallGeo.userData.amt = amt;
    const base = hallGeo.userData.base ?? (hallGeo.userData.base = Float32Array.from(c.array as Float32Array));
    const arr = c.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] = 0.0033 + (base[i] - 0.0033) * amt;
      arr[i + 1] = 0.0024 + (base[i + 1] - 0.0024) * amt;
      arr[i + 2] = 0.0018 + (base[i + 2] - 0.0018) * amt;
    }
    c.needsUpdate = true;
  };
  hallGlow(0);
  return { root, table, key, rim, hemi, candles, aimKey, rimFrom, hallGlow };
}

/** a flat decal lying on the table (canvas texture), slightly lifted to avoid z-fighting */
export function decal(tex: THREE.Texture, w: number, h: number, o: { lift?: number; opacity?: number; rough?: number; emissive?: THREE.Texture; emissiveColor?: THREE.ColorRepresentation } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: o.rough ?? 0.85,
    metalness: 0,
    opacity: o.opacity ?? 1,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  if (o.emissive) {
    mat.emissiveMap = o.emissive;
    mat.emissive = new THREE.Color(o.emissiveColor ?? 0xffffff);
    mat.emissiveIntensity = 0;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), mat);
  m.position.y = o.lift ?? 0.0008;
  m.receiveShadow = true;
  return m;
}
