import * as THREE from 'three';
import { fitText, type FitResult } from '../../../kit/fit.ts';
import { mkCanvas, mkTexture, drawClipboardPaper } from '../../../heroes/pc-room.ts';
import { PC } from '../palette.ts';
import { SHARED, PC_INTRO } from '../copy.ts';

/**
 * Builder A's props and paper art for the intro: the tear-off wall calendar (S1–S2) and the operator's log typed
 * on the clipboard (S4). Pure functions of time: nothing is remembered between frames.
 */

// ---------------------------------------------------------------- tweakables
/** where the calendar hangs: on the far (left) end wall, right of the door (m; it faces +x) */
export const CAL_POS = new THREE.Vector3(-8.47, 1.56, 5.95);
/** seconds the torn page takes to flip up and fall away */
const TEAR_DUR = 0.9;
/** seconds per typed character on the log (a fast typist) */
export const TYPE_CPS = 0.016;

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

// ---------------------------------------------------------------- the calendar
function pageCanvas(day: string, weekday: string, seed: number) {
  const W = 512, H = 560;
  const [cv, c] = mkCanvas(W, H);
  // newsprint-white paper with a faint tooth
  c.fillStyle = '#F1ECDD';
  c.fillRect(0, 0, W, H);
  for (let k = 0; k < 2500; k++) {
    c.fillStyle = `rgba(90,80,60,${0.03 + 0.05 * h1(k + seed)})`;
    c.fillRect(h1(k * 3.1 + seed) * W, h1(k * 7.3 + seed) * H, 1, 1);
  }
  // the perforation at the top
  for (let x = 12; x < W; x += 16) {
    c.fillStyle = 'rgba(40,30,20,0.35)';
    c.beginPath();
    c.arc(x, 10, 3, 0, Math.PI * 2);
    c.fill();
  }
  const box = (y: number, h: number, txt: string, o: { size: number; weight: number; color: string; id: string; track?: number }) => {
    const r = fitText(c, txt, { x: 30, y, w: W - 60, h }, { id: o.id, family: 'Big Shoulders Display', weight: o.weight, maxSize: o.size, minSize: 12, upper: true, align: 'center', valign: 'middle', maxLines: 1, tracking: o.track ?? 0.04 });
    // letterpress: a slight ink spread and uneven density
    c.fillStyle = o.color;
    for (const l of r.lines) {
      c.font = r.font;
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${r.tracking}px`;
      c.globalAlpha = 0.92;
      c.fillText(l.text, l.x, l.y);
      c.globalAlpha = 0.25;
      c.fillText(l.text, l.x + 1, l.y + 1);
    }
    c.globalAlpha = 1;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
  };
  box(30, 70, PC_INTRO.calendar.month, { size: 64, weight: 800, color: PC.manualRed, id: 'pc/intro/cal-month', track: 0.2 });
  box(100, 330, day, { size: 330, weight: 900, color: '#16130F', id: 'pc/intro/cal-day' });
  box(430, 50, PC_INTRO.calendar.year, { size: 46, weight: 700, color: '#16130F', id: 'pc/intro/cal-year', track: 0.3 });
  box(484, 56, weekday, { size: 44, weight: 800, color: PC.manualRed, id: 'pc/intro/cal-weekday', track: 0.15 });
  return cv;
}

export class Calendar {
  readonly group = new THREE.Group();
  private torn: THREE.Group;
  private tornMesh: THREE.Mesh;
  constructor(envMap: THREE.Texture) {
    const G = this.group;
    G.position.copy(CAL_POS);
    G.rotation.y = Math.PI / 2;
    const env = { envMap, envMapIntensity: 0.15 };
    // the card backing with a printed red header band and a hanging cord
    const [bcv, bc] = mkCanvas(256, 384);
    bc.fillStyle = '#E4DCC6';
    bc.fillRect(0, 0, 256, 384);
    bc.fillStyle = PC.manualRed;
    bc.fillRect(0, 0, 256, 92);
    bc.fillStyle = '#1C1A17';
    bc.fillRect(0, 92, 256, 6);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.37, 0.004), new THREE.MeshStandardMaterial({ map: mkTexture(bcv), roughness: 0.9, ...env }));
    back.position.set(0, 0, 0.002);
    G.add(back);
    // the pad: many pages thick, today's page on top
    const top = new THREE.MeshStandardMaterial({ map: mkTexture(pageCanvas(PC_INTRO.calendar.day, PC_INTRO.calendar.weekday, 1)), roughness: 0.92, ...env });
    const edge = new THREE.MeshStandardMaterial({ color: '#DCD5C2', roughness: 0.95, ...env });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.23, 0.022), [edge, edge, edge, edge, top, edge]);
    pad.position.set(0, -0.055, 0.015);
    G.add(pad);
    // the metal binding strip across the top of the pad
    const bind = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.012, 0.026), new THREE.MeshStandardMaterial({ color: '#8f9294', metalness: 1, roughness: 0.35, ...env }));
    bind.position.set(0, 0.062, 0.016);
    G.add(bind);
    // yesterday's page, still attached until it's torn off (hinged at the binding)
    this.torn = new THREE.Group();
    this.torn.position.set(0, 0.06, 0.0265);
    G.add(this.torn);
    const geo = new THREE.PlaneGeometry(0.21, 0.23, 1, 12).translate(0, -0.115, 0);
    const tm = new THREE.MeshStandardMaterial({ map: mkTexture(pageCanvas(PC_INTRO.calendar.prevDay, PC_INTRO.calendar.prevWeekday, 2)), roughness: 0.92, side: THREE.DoubleSide, ...env });
    this.tornMesh = new THREE.Mesh(geo, tm);
    this.torn.add(this.tornMesh);
    this.baseZ = (geo.attributes.position as THREE.BufferAttribute).array.slice() as Float32Array;
  }
  private baseZ: Float32Array;

  /** the day page tears off at tTear: it curls up, lifts away from the binding and drops out of frame */
  update(t: number, tTear: number) {
    const u = (t - tTear) / TEAR_DUR;
    const T = this.torn;
    if (u <= 0) {
      T.visible = true;
      T.rotation.set(0, 0, 0);
      T.position.set(0, 0.06, 0.0265);
      this.curl(0);
      return;
    }
    if (u > 1.6) {
      T.visible = false;
      return;
    }
    T.visible = true;
    const lift = clamp01(u * 1.8);
    this.curl(Math.sin(Math.min(1, u) * Math.PI) * 0.9 + lift * 0.3);
    // flips up about the binding, then lets go and falls, turning
    const fall = Math.max(0, u - 0.45);
    T.rotation.set(-lift * 1.9 - fall * 2.2, fall * 1.1, (h1(3) - 0.5) * 0.4 * fall);
    T.position.set(fall * 0.08, 0.06 + lift * 0.02 - fall * fall * 1.6, 0.0265 + lift * 0.05 + fall * 0.35);
  }
  private curl(k: number) {
    const pos = this.tornMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = this.baseZ[i * 3 + 1];
      const d = -y / 0.23; // 0 at the binding … 1 at the bottom edge
      pos.setZ(i, k * 0.06 * d * d);
    }
    pos.needsUpdate = true;
  }
  /** the page's centre (world) for framing */
  centre() {
    return CAL_POS.clone().add(new THREE.Vector3(0.03, -0.055, 0));
  }
}

// ---------------------------------------------------------------- the operator's log (clipboard canvas)
interface Laid {
  who: FitResult;
  text: FitResult;
  t0: number;
}
let layout: { key: string; entries: Laid[]; head: FitResult; sub: FitResult } | null = null;

/**
 * Draw the operator's log at time t: the printed header, then the three entries typed on, one per spoken
 * word (`starts`: when each entry starts typing). Lines come from SHARED.room.wantedSafe.
 */
export function drawLog(c: CanvasRenderingContext2D, w: number, h: number, t: number, starts: number[]) {
  drawClipboardPaper(c, w, h);
  const key = `${w}x${h}|${starts.join(',')}`;
  if (!layout || layout.key !== key) {
    const head = fitText(c, PC_INTRO.log.header, { x: w * 0.18, y: h * 0.03, w: w * 0.76, h: h * 0.06 }, { id: 'pc/intro/log-head', family: 'Big Shoulders Display', weight: 800, maxSize: 90, minSize: 20, upper: true, align: 'left', valign: 'middle', maxLines: 1, tracking: 0.08 });
    const sub = fitText(c, PC_INTRO.log.unit, { x: w * 0.18, y: h * 0.09, w: w * 0.76, h: h * 0.035 }, { id: 'pc/intro/log-sub', family: 'Martian Mono', weight: 500, maxSize: 40, minSize: 14, upper: true, align: 'left', valign: 'middle', maxLines: 1 });
    const entries: Laid[] = [];
    for (let k = 0; k < 3; k++) {
      const y = h * (0.18 + k * 0.215);
      const who = fitText(c, PC_INTRO.log.who[k], { x: w * 0.18, y, w: w * 0.7, h: h * 0.045 }, { id: `pc/intro/log-who-${k}`, family: 'Martian Mono', weight: 600, maxSize: 40, minSize: 14, upper: true, align: 'left', valign: 'middle', maxLines: 1 });
      const text = fitText(c, SHARED.room.wantedSafe[k], { x: w * 0.18, y: y + h * 0.05, w: w * 0.78, h: h * 0.14 }, { id: `pc/intro/log-line-${k}`, family: 'Martian Mono', weight: 500, maxSize: 62, minSize: 18, upper: true, align: 'left', valign: 'top', maxLines: 2, lineHeight: 1.22 });
      entries.push({ who, text, t0: starts[k] });
    }
    layout = { key, entries, head, sub };
  }
  // printed header (offset litho, slightly faded)
  c.fillStyle = 'rgba(28,26,23,0.9)';
  c.font = layout.head.font;
  for (const l of layout.head.lines) c.fillText(l.text, l.x, l.y);
  c.fillStyle = 'rgba(28,26,23,0.75)';
  c.font = layout.sub.font;
  for (const l of layout.sub.lines) c.fillText(l.text, l.x, l.y);
  c.fillStyle = PC.manualRed;
  c.fillRect(w * 0.18, h * 0.135, w * 0.76, 4);
  // typed entries: ribbon ink with uneven strike, each glyph a touch off the line
  for (let k = 0; k < layout.entries.length; k++) {
    const e = layout.entries[k];
    if (t < e.t0) continue;
    typeRuns(c, e.who, t - e.t0, PC.manualRed, k * 100);
    const whoLen = e.who.lines.reduce((a, l) => a + l.text.length, 0);
    typeRuns(c, e.text, t - e.t0 - whoLen * TYPE_CPS * 0.5, '#1d1b19', k * 100 + 50);
  }
}

function typeRuns(c: CanvasRenderingContext2D, r: FitResult, dt: number, ink: string, seed: number) {
  let shown = Math.floor(dt / TYPE_CPS);
  if (shown <= 0) return;
  c.font = r.font;
  let n = 0;
  for (const l of r.lines) {
    let x = l.x;
    for (const ch of l.text) {
      if (shown <= 0) return;
      const adv = c.measureText(ch).width;
      const k = seed + n;
      // a fresh strike is darkest; every glyph sits a hair off the baseline
      c.globalAlpha = 0.72 + 0.28 * h1(k * 1.7);
      c.fillStyle = ink;
      c.fillText(ch, x + (h1(k * 2.3) - 0.5) * 1.2, l.y + (h1(k * 3.1) - 0.5) * 2.2);
      x += adv;
      shown--;
      n++;
    }
  }
  c.globalAlpha = 1;
}

// ---------------------------------------------------------------- dust in the beams (the intro's hall shot)
/** motes drifting in the hall; brightest in the cones under the fixtures (deterministic in t; defocus with the lens) */
export class HallDust {
  readonly points: THREE.Points;
  private u: Record<string, THREE.IUniform>;
  constructor(lens: Record<string, THREE.IUniform>, n = 1800) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = -7.2 + h1(i * 1.31 + 0.1) * 14.6;
      pos[i * 3 + 1] = 0.3 + h1(i * 2.17 + 0.2) * 2.8;
      pos[i * 3 + 2] = 0.4 + h1(i * 3.73 + 0.3) * 3.4;
      seed[i] = h1(i * 5.91 + 0.4);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.u = { ...lens, uTime: { value: 0 }, uAmt: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float uTime, uFocus, uCoC, uPxH;
        uniform mat4 uBaseView, uBaseProj;
        varying float vA; varying float vSoft;
        void main(){
          vec3 p = position;
          p.x += sin(uTime*0.13 + seed*40.0)*0.05 + uTime*0.006*(seed-0.5);
          p.y += sin(uTime*0.11 + seed*23.0)*0.04 - uTime*0.004*seed;
          p.z += cos(uTime*0.12 + seed*31.0)*0.05;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          // the cones under the fixtures (columns every 1.6 m from x = -7.2, centred on z = 1.75)
          float cx = wp.x + 7.2; float d = abs(cx - 1.6*floor(cx/1.6 + 0.5));
          float r = 0.25 + 0.35 * (3.2 - wp.y);
          float beam = exp(-(d*d)/(r*r*0.5)) * exp(-pow(wp.z - 1.8, 2.0)/(r*r*0.9));
          vec4 mv = uBaseView * wp;
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          float core = (0.6 + 1.4*seed) * uPxH * 0.0022 / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 80.0);
          float tw = 0.5 + 0.5*sin(uTime*(1.2 + seed*2.5) + seed*60.0);
          vA = (0.004 + beam) * tw * clamp((core*core)/(size*size), 0.02, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          if (z < 0.1) vA = 0.0;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uAmt; varying float vA; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c)*2.0; if (r > 1.0) discard;
          float fall = mix(1.0 - r*r, 0.85, vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
          gl_FragColor = vec4(vec3(0.95, 0.97, 1.0) * vA * uAmt * fall * 3.5, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
  }
  /** amt 0..1: how much of the hall is lit (the motes only show in light) */
  update(t: number, amt: number) {
    this.u.uTime.value = t;
    this.u.uAmt.value = amt;
    this.points.visible = amt > 0.001;
  }
}

// ---------------------------------------------------------------- the log's pencil
/**
 * A painted hexagonal pencil lying on the desk beside the operator's log (S4's desk life): six enamelled facets,
 * a sharpened cone of bare wood and a graphite point. Built in its own frame (x along the pencil, y up); place it
 * with `place(point, normal, angle)`.
 */
export class Pencil {
  readonly group = new THREE.Group();
  constructor(envMap: THREE.Texture) {
    const L = 0.165, r = 0.0037, cone = 0.022;
    const paint = new THREE.MeshPhysicalMaterial({ color: '#7A1E17', roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2, envMap, envMapIntensity: 0.6 });
    const wood = new THREE.MeshStandardMaterial({ color: '#D9B88A', roughness: 0.8, envMap, envMapIntensity: 0.2 });
    const lead = new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.35, metalness: 0.4, envMap, envMapIntensity: 0.5 });
    const end = new THREE.MeshStandardMaterial({ color: '#C9C2B4', roughness: 0.6, metalness: 0.7, envMap, envMapIntensity: 0.6 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 6), paint);
    body.rotation.z = Math.PI / 2;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0011, r * 0.98, cone, 6), wood);
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = L / 2 + cone / 2;
    const point = new THREE.Mesh(new THREE.ConeGeometry(0.0011, 0.004, 8), lead);
    point.rotation.z = -Math.PI / 2;
    point.position.x = L / 2 + cone + 0.0018;
    // the stamped name band and a worn end
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, 0.004, 6), end);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = -L / 2 + 0.002;
    for (const m of [body, tip, point, cap]) {
      // the hexagon lies on a flat facet, not an edge
      m.rotation.x = Math.PI / 6;
      this.group.add(m);
    }
  }
  /** lie on a surface at `p` (its normal `n`), turned `angle` rad about the normal */
  place(p: THREE.Vector3, n: THREE.Vector3, angle: number) {
    const r = 0.0037 * Math.cos(Math.PI / 6);
    this.group.position.copy(p).addScaledVector(n, r);
    this.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    this.group.rotateY(angle);
  }
}
