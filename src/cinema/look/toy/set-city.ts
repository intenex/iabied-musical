import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from './set-tex.ts';
import type { NightState } from './set-night.ts';

/**
 * THE CITY OUTSIDE THE WINDOW (the show's clock): soft toy blocks across the
 * street, towers behind them and a far skyline, under a sky dome with stars, a
 * big low moon and, at dawn, the sun. One shader paints every building: soft
 * moonlit/sunlit vinyl faces and a grid of windows drawn procedurally (crisp at
 * any distance), each window lit or dark by its own hash against the night's
 * lit fraction, so the city goes to sleep window by window and wakes again
 * before dawn. Rooftops carry water towers, AC units, a roof garden strung
 * with lights; the tallest towers blink red. Nothing here is lit by the
 * kitchen's lights (the city has its own light, from set-night.ts).
 *
 * The apartment is on the fourth floor (the street is three storeys below the floor); the near rooftops are
 * set by their own heights, just under eye level, so the sky fills the top of the window.
 */

/** the street below Felix's kitchen (m): the kitchen is on the fourth floor (three storeys of 3.2 m above the street) */
export const STREET_Y = -3 * 3.2;

const SHARED = {
  uTop: { value: new THREE.Color() },
  uHor: { value: new THREE.Color() },
  uGlow: { value: new THREE.Color() },
  uHaze: { value: new THREE.Color() },
  uKeyDir: { value: new THREE.Vector3(0, 1, 0) },
  uKeyCol: { value: new THREE.Color() },
  uKeyI: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 0, -1) },
  uSun: { value: 0 },
  uMoonDir: { value: new THREE.Vector3(0, 0, -1) },
  uMoon: { value: 1 },
  uMoonSize: { value: 0.026 },
  uStars: { value: 1 },
  uLit: { value: 0.4 },
  uDay: { value: 0 },
  uTime: { value: 0 },
  // (r3:set2: the lens, for the facades' windows: the blur circle in 1080p pixels per 1/m off focus, and the focus distance)
  uLensK: { value: 0 },
  uApD: { value: 0 },
  uFocus: { value: 10 },
};

const NOISE = /* glsl */ `
float hh(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
`;

// ---------------------------------------------------------------- the sky dome
function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: SHARED,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uHor, uGlow; uniform vec3 uSunDir, uMoonDir; uniform float uSun, uMoon, uMoonSize, uStars, uDay;
      varying vec3 vDir;
      ${NOISE}
      void main(){
        vec3 d = normalize(vDir);
        float el = d.y;
        // zenith → horizon, with a glow band low on the horizon (city light at night, the sun at dawn)
        float t = pow(clamp(el * mix(2.2, 3.4, uSun) + 0.08, 0.0, 1.0), mix(0.65, 0.5, uSun));
        vec3 col = mix(uHor, uTop, t);
        float band = exp(-max(el + 0.01, 0.0) * 22.0) * 0.55;
        // at dawn the glow gathers toward the sun's side of the sky
        float sunSide = mix(1.0, 0.35 + 0.9 * pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0), 3.0), uSun);
        col = mix(col, uGlow, clamp(band * sunSide, 0.0, 1.0));
        // stars: a sparse grid on the sphere, never twinkling (frames render out of order)
        if (uStars > 0.01 && el > 0.02) {
          vec3 g = d * 220.0;
          vec3 c = floor(g);
          float r = h3(c);
          if (r > 0.9965) {
            vec3 sp = c + 0.5 + (vec3(h3(c + 1.7), h3(c + 3.1), h3(c + 5.3)) - 0.5) * 0.6;
            float dd = length(g - sp);
            float b = smoothstep(0.32, 0.0, dd) * (0.5 + 2.0 * fract(r * 977.0));
            col += vec3(0.85, 0.9, 1.0) * b * uStars * smoothstep(0.02, 0.15, el);
          }
          // one bright star over the city (scene 06: "One star over the city")
          vec3 sd = normalize(vec3(-0.06, 0.155, -1.0));
          float s1 = smoothstep(0.0022, 0.0, length(d - sd));
          col += vec3(1.0, 0.95, 0.85) * (s1 * 9.0 + exp(-length(d - sd) * 420.0) * 0.8) * uStars;
        }
        // the moon: a crisp disc with soft maria and a halo
        float md = length(d - uMoonDir);
        if (uMoon > 0.001) {
          float disc = smoothstep(uMoonSize, uMoonSize * 0.93, md);
          vec3 mc = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0)));
          vec3 mu = cross(mc, uMoonDir);
          vec2 mp = vec2(dot(d - uMoonDir, mc), dot(d - uMoonDir, mu)) / uMoonSize;
          float maria = smoothstep(0.42, 0.2, length(mp - vec2(0.25, 0.15))) * 0.5 + smoothstep(0.3, 0.12, length(mp - vec2(-0.3, -0.25))) * 0.35 + smoothstep(0.22, 0.08, length(mp - vec2(-0.1, 0.4))) * 0.3;
          float limb = 1.0 - 0.25 * dot(mp, mp);
          vec3 moonC = vec3(1.0, 0.97, 0.88) * (1.0 - 0.28 * maria) * limb * 2.4;
          col = mix(col, moonC, disc * uMoon);
          col += vec3(0.6, 0.7, 1.0) * exp(-md * 26.0) * 0.32 * uMoon;
          col += vec3(0.6, 0.7, 1.0) * exp(-md * 8.0) * 0.08 * uMoon;
        }
        // the sun at dawn (bright HDR disc and a wide warm bloom)
        if (uSun > 0.001) {
          float sd2 = length(d - uSunDir);
          col += vec3(1.0, 0.82, 0.55) * smoothstep(0.03, 0.026, sd2) * 40.0 * uSun;
          col += vec3(1.0, 0.7, 0.4) * exp(-sd2 * 9.0) * 1.2 * uSun;
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

// ---------------------------------------------------------------- the building shader
interface BuildingOpts {
  color: THREE.Color;
  /** window grid: cell width, storey height, window size (fraction of the cell), lit bias */
  cell?: [number, number];
  win?: [number, number];
  /** no windows (rooftop props) */
  plain?: boolean;
  seed: number;
  /** box half-size (for keeping windows off the corners and the roof) */
  half: THREE.Vector3;
}

function buildingMaterial(o: BuildingOpts) {
  const uniforms = {
    ...SHARED,
    uColor: { value: o.color },
    uCell: { value: new THREE.Vector2(...(o.cell ?? [3.4, 3.1])) },
    uWin: { value: new THREE.Vector2(...(o.win ?? [0.52, 0.55])) },
    uPlain: { value: o.plain ? 1 : 0 },
    uSeed: { value: o.seed },
    uHalf: { value: o.half },
  };
  return new THREE.ShaderMaterial({
    uniforms,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main(){
        vL = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor, uHaze, uTop, uHor, uKeyDir, uKeyCol, uGlow; uniform float uKeyI, uLit, uDay, uPlain, uSeed, uSun, uTime;
      uniform vec2 uCell, uWin; uniform vec3 uHalf; uniform float uLensK, uFocus, uApD;
      varying vec3 vN; varying vec3 vW; varying vec3 vL;
      ${NOISE}
      void main(){
        vec3 n = normalize(vN);
        // soft vinyl faces: sky from above, the key (moon / sun) wrapped, a cool ambient
        float wrapK = clamp((dot(n, uKeyDir) + 0.35) / 1.35, 0.0, 1.0);
        vec3 amb = mix(mix(uHor, uTop, 0.5 + 0.5 * n.y), uTop, 0.5 * uSun) * (0.32 + 0.12 * uDay);
        vec3 col = uColor * (amb + uKeyCol * wrapK * uKeyI * 0.16 + uGlow * 0.06 * max(-n.z, 0.0) * 0.0);
        // the street's warm glow climbing the lower floors
        float street = exp(-(vW.y - ${STREET_Y.toFixed(1)}) / 9.0) * (1.0 - uDay);
        col += vec3(1.0, 0.62, 0.32) * street * 0.12 * max(0.3, 1.0 - abs(n.y));
        // windows on the walls
        if (uPlain < 0.5 && abs(n.y) < 0.5) {
          bool fz = abs(n.z) > abs(n.x);
          float u = fz ? vL.x : vL.z;
          float halfU = fz ? uHalf.x : uHalf.z;
          vec2 g = vec2(u + halfU, vL.y + uHalf.y) / uCell;
          vec2 id = floor(g);
          vec2 f = fract(g) - 0.5;
          float side = fz ? sign(n.z) : 2.0 + sign(n.x);
          float r = h3(vec3(id, uSeed * 13.1 + side));
          float r2 = h3(vec3(id + 17.0, uSeed * 7.7 + side));
          // the window's soft rounded rectangle (anti-aliased by its screen size)
          vec2 q = abs(f) - uWin * 0.5 + 0.06;
          float sdf = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.06;
          float px = max(fwidth(g.x), fwidth(g.y));
          float m = 1.0 - smoothstep(-px * 0.7, px * 0.7, sdf);
          // (r3:set2, FACADE_BOKEH: behind a face the lens is open and the city is far out of focus. A lit window is a
          // rounded square with a bright top and, on some, curtains: a few lens views of that gave a soft cup. So as the
          // blur circle grows the lit window becomes what a lens makes of a small bright source: a flat round disc)
          float dcam = -(viewMatrix * vec4(vW, 1.0)).z;
          float cocPx = uLensK * abs(1.0 / max(dcam, 0.1) - 1.0 / max(uFocus, 0.05));
          float blurT = smoothstep(${FACADE_BOKEH.from.toFixed(1)}, ${FACADE_BOKEH.full.toFixed(1)}, cocPx) * (1.0 - uDay);
          vec2 fm = f * uCell;
          // (each lens view draws its own disc, as the city's points do: at least the pane's size, and CITY_POINTS.bokeh of the blur
          // circle here once that is the wider, so the views' discs overlap into one round one; never past its own cell)
          float cocM = uApD * abs(1.0 - dcam / max(uFocus, 0.05));
          float rad = max(0.5 * min(uWin.x * uCell.x, uWin.y * uCell.y) * ${FACADE_BOKEH.size.toFixed(2)}, 0.5 * ${CITY_POINTS.bokeh.toFixed(2)} * cocM) * (0.85 + 0.3 * r2);
          rad = min(rad, 0.47 * min(uCell.x, uCell.y));
          float dsc = length(fm) - rad;
          float pm = max(px * uCell.x, rad * ${FACADE_BOKEH.rim.toFixed(2)});
          float mDisc = 1.0 - smoothstep(-pm, pm, dsc);
          // keep off the corners, the ground floors and the roof parapet
          float inside = step(abs(u), halfU - uCell.x * 0.45) * step(vL.y, uHalf.y - uCell.y * 0.55) * step(-uHalf.y + uCell.y * 1.2, vL.y);
          m *= inside;
          // lit tonight? (the night's fraction); early risers come on late in the night
          float lit = step(r, uLit);
          // (a disc is whole or not there: the parapet and the corners cut panes flat, and a cut disc is the cup again)
          vec2 cc = (id + 0.5) * uCell - vec2(halfU, uHalf.y);
          float insideC = step(abs(cc.x) + rad, halfU - 0.2) * step(cc.y + rad, uHalf.y - 0.2) * step(-uHalf.y + uCell.y * 1.2, cc.y);
          m = mix(m, mDisc * insideC, blurT * lit);
          vec3 warm = mix(vec3(1.0, 0.72, 0.38), vec3(1.0, 0.83, 0.55), r2);
          vec3 cool = vec3(0.62, 0.78, 1.0);
          vec3 lc = r2 > 0.82 ? cool : warm;
          // a TV's flicker in a few cool windows
          if (r2 > 0.93) lc *= 0.75 + 0.35 * hh(floor(uTime * 6.0) + r * 91.0);
          // inside: brighter under the ceiling, curtains on some, blinds on others
          float inner = 0.75 + 0.45 * smoothstep(-0.3, 0.35, f.y);
          float cur = r2 < 0.3 ? 1.0 - 0.75 * smoothstep(0.08, 0.2, abs(f.x)) : 1.0;
          float bl = (r2 > 0.6 && r2 < 0.7) ? 0.6 + 0.4 * step(0.5, fract(f.y * 7.0)) : 1.0;
          vec3 litC = lc * (2.2 + 1.6 * r2) * inner * cur * bl;
          litC = mix(litC, mix(lc, vec3(1.0, 0.7, 0.36), ${FACADE_BOKEH.warm.toFixed(2)}) * ${FACADE_BOKEH.level.toFixed(2)} * (0.6 + 0.8 * fract(r * 57.0)), blurT);
          // dark glass reflects the sky (warm at dawn)
          vec3 glass = mix(uColor * 0.35, mix(uHor, uGlow, 0.3 + 0.4 * uSun), 0.35 + 0.45 * uDay) * (0.45 + 0.4 * (f.y + 0.5));
          vec3 wcol = mix(glass, litC * (1.0 - 0.75 * uDay), lit);
          // tiny far windows: blend toward their average so they don't shimmer
          float far = smoothstep(0.18, 0.5, px);
          vec3 avg = mix(glass, lc * 2.6 * (1.0 - 0.75 * uDay), uLit) * uWin.x * uWin.y;
          col = mix(mix(col, wcol, m), mix(col, avg, inside), far);
        }
        // haze with distance (aerial perspective); lit windows burn through it
        float d = length(vW - cameraPosition);
        float hz = clamp((1.0 - exp(-d / 320.0)) * 1.1, 0.0, 0.85);
        float glowK = clamp(max(col.r, max(col.g, col.b)) - 0.6, 0.0, 1.0);
        col = mix(col, uHaze, hz * (1.0 - 0.55 * glowK));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/**
 * THE CITY'S SMALL LIGHTS (r3:set): a few hundred bright points beyond the near roofs (windows of buildings too far to
 * model, in little grids; a line of sodium lamps along a far avenue), so the night through the window is strewn with
 * points that a shallow depth of field turns into warm round bokeh, as in the reference's closes. Each is a soft round
 * dot, additive and HDR (× `gain`), at least `minPx` pixels wide at 1080p so none shimmers; the city's lit fraction puts
 * them out through the night and the day puts out the rest. `&toycitypts=0` turns them off, `&toycitypts=K` scales `gain`.
 */
export const CITY_POINTS = { clusters: 46, gain: 3.2, minPx: 2.6, size: [0.3, 0.55] as [number, number], avenue: 34, bokeh: 0.85, level: 1.2 };
/**
 * r3:light2: the lens as the look last set it (look.ts writes it every frame; aperture 0: no lens). Out of focus, a point
 * draws its own disc: `bokeh` of the lens's blur circle wide at the point's distance (the lens is a few pinhole views,
 * each standing for that share of the aperture; the lens fill softens their sum into one disc), at `level` of scene
 * light. As 2.6-pixel dots the lens fill could not resolve them: its 28 taps turned each dot, four views of it, into a
 * square cluster of specks (01 at 41, 46, 60, the window at the top right). `&toycitybokeh=0` draws the dots as before.
 */
export const CITY_LENS = { aperture: 0, focus: 10 };
/**
 * r3:set2: THE FACADES' LIT WINDOWS AS BOKEH. Sharp (wides, the window in focus) a lit window is the rounded pane it
 * was. As the lens's blur circle at the facade passes `from` … `full` (1080p pixels: only the open lens of a close or a
 * single gets there) the pane turns into a flat round disc `size` of the pane's short side across (each a little
 * different), with a soft `rim` (a share of its radius), one flat colour pulled `warm` toward lamp-warm, at `level` of
 * scene light. Dark panes stay as they are; by day nothing changes. `&toyfacadebokeh=0` is the look before.
 */
export const FACADE_BOKEH = { from: 2.5, full: 6.0, size: 1.1, rim: 0.4, warm: 0.8, level: 1.15 };
const FACADE_BOKEH_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('toyfacadebokeh') === '0';
const CITY_BOKEH_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('toycitybokeh') === '0';
const CITY_PTS_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toycitypts') : null;
function cityPoints(r: () => number) {
  const pos: number[] = [], col: number[] = [], size: number[] = [], seed: number[] = [];
  const C = CITY_POINTS;
  const push = (x: number, y: number, z: number, c: [number, number, number], sz: number, sd: number) => {
    pos.push(x, y, z);
    col.push(c[0], c[1], c[2]);
    size.push(sz);
    seed.push(sd);
  };
  for (let k = 0; k < C.clusters; k++) {
    // two depths: among the towers, and out on the far skyline
    const far = r() < 0.4;
    const z = far ? -215 - r() * 30 : -86 - r() * 20;
    const spread = far ? 190 : 105;
    const cx = (r() - 0.45) * 2 * spread - 20;
    // (kept under the skyline, lower still on the moon's side where the towers are low: a light above the roofs reads as
    // a star or as snow)
    const az = Math.atan2(cx, -z) * 57.3;
    const low = az > -26 && az < 4;
    const cy = (far ? -8 : -7) + r() * r() * (low ? 4 : far ? 12 : 10);
    const cols = 2 + Math.floor(r() * 5), rows = 2 + Math.floor(r() * (low ? 2 : 3));
    const dx = 3.4 + r() * 0.6, dy = 3.2;
    const fill = 0.3 + 0.35 * r();
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        if (r() > fill) continue;
        const t = r();
        const c: [number, number, number] = t < 0.62 ? [1.0, 0.76, 0.46] : t < 0.84 ? [1.0, 0.86, 0.62] : t < 0.94 ? [0.72, 0.84, 1.0] : [1.0, 0.56, 0.22];
        const b = 0.6 + 0.8 * r();
        push(cx + i * dx, cy + j * dy, z, [c[0] * b, c[1] * b, c[2] * b], (far ? C.size[1] : C.size[0]) * (0.8 + 0.5 * r()), r());
      }
  }
  // the avenue's sodium lamps: a sagging line across the distance (always lit at night: seed 0)
  for (let i = 0; i < C.avenue; i++) {
    const u = i / (C.avenue - 1);
    push(-150 + u * 250, -6.5 + 3.5 * u + 0.6 * Math.sin(u * 9), -128 - 30 * u, [1.0, 0.6, 0.26], 0.42, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  const U = { uGain: { value: 0 }, uLitK: { value: 1 }, uScale: { value: 540 }, uMinPx: { value: C.minPx }, uAp: { value: 0 }, uFocus: { value: 10 }, uBokeh: { value: C.bokeh }, uLevel: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    vertexShader: /* glsl */ `
      attribute float aSize; attribute float aSeed; attribute vec3 color;
      uniform float uScale, uMinPx, uLitK, uGain, uAp, uFocus, uBokeh, uLevel; varying vec3 vCol; varying float vT;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float px = aSize * uScale * projectionMatrix[1][1] / max(-mv.z, 0.1);
        float mn = uMinPx * uScale / 540.0;
        float base = max(px, mn);
        // (r3:light2: the lens's blur circle here, in pixels: the point's own disc once it is wider than the dot)
        float coc = 2.0 * uAp * uScale * projectionMatrix[1][1] * abs(1.0 / max(-mv.z, 0.1) - 1.0 / max(uFocus, 0.05)) * uBokeh;
        vT = clamp((coc / base - 1.0) / 2.0, 0.0, 1.0);
        // (a point smaller than the minimum is drawn at the minimum and dimmed by the area it gained)
        vCol = color * step(aSeed, uLitK) * mix(uGain * min(1.0, (px * px) / (mn * mn) + 0.35), uLevel, vT);
        gl_PointSize = max(base, coc);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vCol; varying float vT;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0;
        // (a dot's soft falloff; a lens disc is flat with a soft rim)
        float a = 1.0 - smoothstep(mix(0.45, 0.78, vT), 1.0, d);
        gl_FragColor = vec4(vCol * a, 1.0);
      }`,
  });
  const pts = new THREE.Points(g, m);
  pts.name = 'city-points';
  pts.frustumCulled = false;
  pts.renderOrder = -5;
  pts.onBeforeRender = (renderer) => {
    U.uScale.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y / 2;
    U.uAp.value = CITY_BOKEH_OFF ? 0 : CITY_LENS.aperture;
    U.uFocus.value = CITY_LENS.focus;
  };
  const k = CITY_PTS_Q === null ? 1 : Number(CITY_PTS_Q) || 0;
  pts.visible = k > 0;
  return {
    pts,
    update(n: NightState) {
      U.uGain.value = C.gain * k * (1 - n.day);
      U.uLevel.value = C.level * k * (1 - n.day);
      // (the night's lit fraction runs about 0.1 … 0.5: the points go out with the windows, a third stay on)
      U.uLitK.value = 0.33 + 1.4 * n.lit;
    },
  };
}

export interface City {
  root: THREE.Group;
  /** red aircraft lights on the tallest towers (blink in update) */
  beacons: THREE.Mesh[];
  /** the roof garden's string lights */
  stringLights: THREE.MeshBasicMaterial;
  /** dawn birds (scene 18) */
  birds: THREE.Group[];
  update(n: NightState, t: number): void;
}

export function buildCity(): City {
  const root = new THREE.Group();
  root.name = 'city';
  // the sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(340, 64, 32), skyMaterial());
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  // (r3:set2: the sky draws first: it hands this view's lens to the facades' shader)
  sky.onBeforeRender = (_r, _s, camera) => {
    SHARED.uLensK.value = FACADE_BOKEH_OFF ? 0 : 2 * CITY_LENS.aperture * 540 * camera.projectionMatrix.elements[5];
    SHARED.uApD.value = 2 * CITY_LENS.aperture;
    SHARED.uFocus.value = CITY_LENS.focus;
  };
  root.add(sky);

  const r = rng(2024);
  const beacons: THREE.Mesh[] = [];
  const palNight = [0x1d2848, 0x222c50, 0x2a2f52, 0x1a2440, 0x2b3558, 0x262a46];
  const block = (x: number, zFront: number, w: number, d: number, top: number, seed: number, o: Partial<BuildingOpts> = {}, round = 0.5) => {
    const h = top - STREET_Y;
    const half = new THREE.Vector3(w / 2, h / 2, d / 2);
    const col = new THREE.Color(palNight[Math.floor(r() * palNight.length)]).multiplyScalar(1.6 + r() * 0.6);
    const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(round, w / 4, d / 4));
    const m = new THREE.Mesh(g, buildingMaterial({ color: col, seed, half, ...o }));
    m.position.set(x, STREET_Y + h / 2, zFront - d / 2);
    m.frustumCulled = true;
    root.add(m);
    return m;
  };
  const plain = (geo: THREE.BufferGeometry, col: number, pos: [number, number, number], scale = 1) => {
    const m = new THREE.Mesh(geo, buildingMaterial({ color: new THREE.Color(col), seed: 0, half: new THREE.Vector3(1, 1, 1), plain: true }));
    m.position.set(...pos);
    m.scale.setScalar(scale);
    root.add(m);
    return m;
  };

  // ---- across the street: rooftops just below eye level
  const near: { x: number; w: number; top: number; z: number }[] = [];
  {
    let x = -30;
    let i = 0;
    while (x < 22) {
      const w = 7 + r() * 9;
      const top = -9 + r() * 6;
      const z = -15 - r() * 3;
      block(x + w / 2, z, w, 12, top, 100 + i, { cell: [3.2, 3.0], win: [0.5, 0.55] }, 0.6);
      near.push({ x: x + w / 2, w, top, z });
      // a parapet lip and roof furniture
      if (r() < 0.7) plain(new RoundedBoxGeometry(w - 0.4, 0.5, 11.6, 2, 0.2), 0x2a3150, [x + w / 2, top + 0.2, z - 6]);
      x += w + 1 + r() * 2.5;
      i++;
    }
  }
  // water towers (the city's toy silhouette) on two near roofs, AC boxes, a stair bulkhead
  const tankM = 0x5a4a3e;
  for (const k of [1, 4]) {
    const b = near[k % near.length];
    const tx = b.x + (r() - 0.5) * b.w * 0.4, tz = b.z - 4, ty = b.top + 0.5;
    plain(new THREE.CylinderGeometry(1.25, 1.25, 2.6, 24), tankM, [tx, ty + 2.9, tz]);
    plain(new THREE.ConeGeometry(1.45, 1.1, 24), 0x3a3030, [tx, ty + 4.75, tz]);
    for (const [lx, lz] of [
      [-0.9, -0.9],
      [0.9, -0.9],
      [-0.9, 0.9],
      [0.9, 0.9],
    ])
      plain(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 8), 0x2a2a30, [tx + lx, ty + 0.8, tz + lz]);
  }
  for (let i = 0; i < near.length; i++) {
    const b = near[i];
    if (r() < 0.6) plain(new RoundedBoxGeometry(1.6, 1.0, 1.2, 2, 0.2), 0x3a4060, [b.x + (r() - 0.5) * b.w * 0.6, b.top + 0.5, b.z - 3 - r() * 4]);
    if (r() < 0.4) plain(new RoundedBoxGeometry(2.4, 2.2, 2.4, 2, 0.3), 0x2c3354, [b.x + (r() - 0.5) * b.w * 0.5, b.top + 1.1, b.z - 7]);
  }
  // the roof garden with string lights on the nearest low roof
  const garden = near.reduce((a, b) => (Math.abs(b.x + 4) < Math.abs(a.x + 4) ? b : a));
  const stringLights = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.4, 1.6) });
  {
    const gy = garden.top + 0.5;
    for (let i = 0; i < 4; i++) plain(new RoundedBoxGeometry(1.6, 0.6, 0.8, 2, 0.2), 0x4a3a30, [garden.x - 3 + i * 2, gy + 0.3, garden.z - 1.2]);
    for (let i = 0; i < 4; i++) plain(new THREE.SphereGeometry(0.55, 12, 10), 0x2f4a36, [garden.x - 3 + i * 2, gy + 0.9, garden.z - 1.2]);
    const bulb = new THREE.SphereGeometry(0.07, 8, 6);
    for (let s = 0; s < 3; s++) {
      const x0 = garden.x - 4.5, x1 = garden.x + 4.5;
      for (let i = 0; i <= 16; i++) {
        const u = i / 16;
        const y = gy + 2.4 - Math.sin(u * Math.PI) * 0.6 - s * 0.05;
        const b = new THREE.Mesh(bulb, stringLights);
        b.position.set(x0 + (x1 - x0) * u, y, garden.z - 0.5 - s * 2.2);
        root.add(b);
      }
    }
    for (const px of [garden.x - 4.5, garden.x + 4.5]) plain(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8), 0x2a2a30, [px, gy + 1.2, garden.z - 2.7]);
  }
  // ---- a second row: only its rooftops peek over the sill from the table
  {
    let x = -70;
    let i = 0;
    while (x < 50) {
      const w = 12 + r() * 14;
      const top = -9 + r() * 8;
      block(x + w / 2, -42 - r() * 14, w, 16, top, 200 + i, { cell: [3.3, 3.1], win: [0.5, 0.56] }, 0.9);
      x += w + 3 + r() * 5;
      i++;
    }
  }
  // ---- towers behind (kept low around the moon's side of the sky so it stays clear)
  {
    let x = -170;
    let i = 0;
    while (x < 120) {
      const w = 16 + r() * 22;
      const z = -110 - r() * 60;
      const az = Math.atan2(x + w / 2, -z) * 57.3;
      const nearMoon = az > -24 && az < 2;
      const top = nearMoon ? -2 + r() * 8 : 2 + r() * 28;
      const m = block(x + w / 2, z, w, 20, top, 300 + i, { cell: [3.6, 3.3], win: [0.55, 0.58] }, 1.6);
      // setbacks on some
      if (r() < 0.45) block(x + w / 2, z - 3, w * 0.6, 12, top + 4 + r() * 8, 350 + i, { cell: [3.6, 3.3], win: [0.55, 0.58] }, 1.2);
      if (top > 22) {
        const bc = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.4, 0.3) }));
        bc.position.set(m.position.x, top + 1.0, z - 10);
        bc.userData.phase = r();
        root.add(bc);
        beacons.push(bc);
      }
      x += w + 6 + r() * 12;
      i++;
    }
  }
  // ---- the far skyline
  {
    let a = -80;
    let i = 0;
    while (a < 60) {
      const w = 18 + r() * 30;
      const dist = 250 + r() * 70;
      const ang = THREE.MathUtils.degToRad(a);
      const nearMoon = a > -22 && a < 0;
      const top = nearMoon ? -14 + r() * 14 : -8 + r() * 42;
      const m = block(Math.sin(ang) * dist, -Math.cos(ang) * dist + 10, w, 24, top, 400 + i, { cell: [3.8, 3.4], win: [0.55, 0.6] }, 2.4);
      m.rotation.y = -ang * 0.3;
      a += (w / dist) * 57 + 0.5 + r() * 2.5;
      i++;
    }
  }
  // ---- the small lights beyond the near roofs (CITY_POINTS)
  const points = cityPoints(rng(4127));
  root.add(points.pts);
  // ---- dawn birds (a few, crossing the window during the grey hour)
  const birds: THREE.Group[] = [];
  {
    const birdM = new THREE.MeshBasicMaterial({ color: 0x1a1e28 });
    const wing = new THREE.PlaneGeometry(0.22, 0.07);
    wing.translate(0.11, 0, 0);
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), birdM);
      body.scale.set(1.6, 0.8, 0.8);
      b.add(body);
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(wing, birdM);
        w.scale.x = s;
        w.material = birdM;
        (w.material as THREE.Material).side = THREE.DoubleSide;
        w.name = s < 0 ? 'wL' : 'wR';
        b.add(w);
      }
      b.visible = false;
      root.add(b);
      birds.push(b);
    }
  }

  return {
    root,
    beacons,
    stringLights,
    birds,
    update(n: NightState, t: number) {
      const U = SHARED;
      U.uTop.value.copy(n.top);
      U.uHor.value.copy(n.hor);
      U.uGlow.value.copy(n.glow);
      U.uHaze.value.copy(n.haze);
      U.uKeyDir.value.copy(n.keyDir);
      U.uKeyCol.value.copy(n.keyCol);
      U.uKeyI.value = n.moon * (1 - n.dawn) * 1.6 + n.dawn * 6;
      U.uSunDir.value.copy(n.sunDir);
      U.uSun.value = n.sun;
      U.uMoonDir.value.copy(n.moonDir);
      U.uMoon.value = n.moon;
      U.uStars.value = n.stars;
      U.uLit.value = n.lit;
      U.uDay.value = n.day;
      U.uTime.value = t;
      for (const b of beacons) {
        const on = ((t / 1.7 + (b.userData.phase as number)) % 1) < 0.22 ? 1 : 0.05;
        (b.material as THREE.MeshBasicMaterial).color.setRGB(6 * on, 0.4 * on, 0.3 * on);
        b.visible = n.day < 0.9;
      }
      stringLights.color.setRGB(5, 3.4, 1.6).multiplyScalar(1 - n.day);
      points.update(n);
      // birds: a loose flock crossing right to left, 6:00 → 6:30
      const flying = n.clock > 5.95 && n.clock < 6.55;
      birds.forEach((b, i) => {
        b.visible = flying;
        if (!flying) return;
        const period = 9 + i * 0.7;
        const u = ((t + i * 2.3) % period) / period;
        b.position.set(14 - u * 30 + i * 0.6, 1.6 + Math.sin(u * 6 + i) * 0.4 + i * 0.25, -10 - i * 0.8);
        b.rotation.y = Math.PI;
        const flap = Math.sin(t * 14 + i * 1.7) * 0.7;
        for (const w of b.children) {
          if (w.name === 'wL') w.rotation.z = Math.PI - flap;
          if (w.name === 'wR') w.rotation.z = flap;
        }
      });
    },
  };
}
