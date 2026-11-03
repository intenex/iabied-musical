import * as THREE from 'three';
import { fitText, drawFitted, type FitResult } from '../../../kit/fit.ts';
import { mkCanvas, mkTexture, drawClipboardPaper, contactShadowMat } from '../../../heroes/pc-room.ts';
import { PC } from '../palette.ts';
import { SHARED, PC_INTRO } from '../copy.ts';

/**
 * Builder A's props and paper art: the tear-off wall calendar (intro S1–S2), the operator's log typed on the
 * clipboard and the pencil beside it (intro S4), the hall's dust (intro S1) and the stopwatch by the CRT (v1 S5a).
 * Pure functions of time: nothing is remembered between frames.
 */

// ---------------------------------------------------------------- tweakables
/** where the calendar hangs: on the far (left) end wall, right of the door (m; it faces +x) */
export const CAL_POS = new THREE.Vector3(-8.47, 1.56, 5.95);
/** the torn page (s, scaled by TEAR_DUR): its foot is pulled out TEAR_PULL rad about the binding over the first TEAR_GRAB
 *  of TEAR_DUR, then it tears free and falls away under TEAR_G m/s², fluttering (mv-14: it flipped up over the top of
 *  the pad, and its back read as a dark green sheet) */
const TEAR_DUR = 0.9;
const TEAR_GRAB = 0.3;
const TEAR_PULL = 0.65;
const TEAR_G = 4.0;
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
    const face = pageCanvas(PC_INTRO.calendar.prevDay, PC_INTRO.calendar.prevWeekday, 2);
    const tm = new THREE.MeshStandardMaterial({ map: mkTexture(face), roughness: 0.92, side: THREE.FrontSide, ...env });
    this.tornMesh = new THREE.Mesh(geo, tm);
    this.torn.add(this.tornMesh);
    // its back: the same paper, the print showing through faintly (mirrored)
    const [bk, bkc] = mkCanvas(face.width, face.height);
    bkc.fillStyle = '#ECE6D6';
    bkc.fillRect(0, 0, face.width, face.height);
    bkc.globalAlpha = 0.12;
    bkc.translate(face.width, 0);
    bkc.scale(-1, 1);
    bkc.drawImage(face, 0, 0);
    const backMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: mkTexture(bk), roughness: 0.95, side: THREE.BackSide, ...env }));
    this.torn.add(backMesh);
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
    if (u > 1.8) {
      T.visible = false;
      return;
    }
    T.visible = true;
    // pulled out at its foot (it swings toward the camera about the binding, curling), then torn free: it drops,
    // drifting forward once its top edge is clear of the binding (never through the pad or the bar), and flutters
    const g = clamp01(u / TEAR_GRAB);
    const grab = g * g * g * (10 + g * (-15 + 6 * g));
    const fs = Math.max(0, u - TEAR_GRAB) * TEAR_DUR;
    const y = 0.06 - 0.5 * TEAR_G * fs * fs;
    const z = 0.0265 + 0.35 * Math.max(0, 0.052 - y);
    const flutter = Math.min(1, fs * 4);
    this.curl(0.5 * grab + 0.35 * Math.min(1, fs * 2));
    T.rotation.set(-(TEAR_PULL * grab + 0.9 * fs + 0.18 * Math.sin(fs * 11) * flutter), (h1(3) - 0.5) * 0.6 * fs, 0.25 * Math.sin(fs * 7) * flutter);
    T.position.set(0.04 * fs, y, z);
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
/** the pencil's contact shadow (sweep 7): the shot's lamp (intro SHOT_LIGHT.log) casts real shadows, but it shines
 *  almost along the pencil and the tubes' even fill swamps it, so the pencil floated. This is the soft occlusion
 *  under it: a dark core where the flat facet touches (`core` m wide, `coreDark`), a soft penumbra round it (`soft` m
 *  of blur, `softDark`), fading along the sharpened cone whose point stands clear of the desk; the decal is `w` m
 *  wide and sits `off` m to the pencil's side away from the lamp (down the desk's slope), `lift` m over the facet it
 *  lies on (the desk's painted skin is 0.6 mm over the point the pencil is placed on) */
const PENCIL_SHADOW = { w: 0.03, core: 0.0035, coreDark: 0.8, soft: 0.0035, softDark: 0.68, off: 0.0035, lift: 0.0009 };
function pencilShadowTex(L: number, cone: number) {
  const S = PENCIL_SHADOW;
  const PPM = 3000, len = L + cone + 0.03, W = Math.round(len * PPM), H = Math.round(S.w * PPM);
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  const x0 = 0.015 * PPM, xb = x0 + L * PPM, xt = xb + cone * PPM, y = H / 2;
  // the penumbra: a capsule the pencil's width, its far end tapering along the cone
  c.filter = `blur(${(S.soft * PPM).toFixed(1)}px)`;
  c.fillStyle = `rgba(255,255,255,${S.softDark})`;
  const hw = 0.0042 * PPM;
  c.beginPath();
  c.moveTo(x0, y - hw);
  c.lineTo(xb, y - hw);
  c.lineTo(xt, y - hw * 0.25);
  c.lineTo(xt, y + hw * 0.25);
  c.lineTo(xb, y + hw);
  c.lineTo(x0, y + hw);
  c.closePath();
  c.fill();
  // the contact core along the body, thinning out into the cone (whose point is lifted off the desk)
  c.filter = `blur(${(0.0006 * PPM).toFixed(1)}px)`;
  const g = c.createLinearGradient(xb, 0, xb + cone * 0.7 * PPM, 0);
  g.addColorStop(0, `rgba(255,255,255,${S.coreDark})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = `rgba(255,255,255,${S.coreDark})`;
  const hc = (S.core / 2) * PPM;
  c.fillRect(x0 + 0.001 * PPM, y - hc, L * PPM - 0.001 * PPM, hc * 2);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(xb, y - hc);
  c.lineTo(xb + cone * 0.7 * PPM, y);
  c.lineTo(xb, y + hc);
  c.closePath();
  c.fill();
  c.filter = 'none';
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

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
    // its contact shadow on the surface it lies on (a decal a hair above it; PENCIL_SHADOW says why)
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(L + cone + 0.03, PENCIL_SHADOW.w), contactShadowMat(pencilShadowTex(L, cone)));
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(cone / 2, -r * Math.cos(Math.PI / 6) + PENCIL_SHADOW.lift, PENCIL_SHADOW.off);
    sh.renderOrder = 1;
    this.group.add(sh);
  }
  /** lie on a surface at `p` (its normal `n`), turned `angle` rad about the normal */
  place(p: THREE.Vector3, n: THREE.Vector3, angle: number) {
    const r = 0.0037 * Math.cos(Math.PI / 6);
    this.group.position.copy(p).addScaledVector(n, r);
    this.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    this.group.rotateY(angle);
  }
}

// ---------------------------------------------------------------- the stopwatch
/**
 * A mechanical stopwatch hanging by its ring from a hook on the panel beside the CRT (v1 S5a, "They hang back for
 * SECONDS"): a chrome case, a domed crystal, a white enamel dial with fifth-second ticks and 5…60 numerals, a red
 * sweep hand that jumps in fifths of a second. Built in metres facing +z; `hang(hook)` puts its ring on the hook.
 * `update(t, tStart)` sets the sweep: 0 until tStart, then the seconds since.
 */
export class Stopwatch {
  readonly group = new THREE.Group();
  /** the dial's centre (world, after hang) */
  readonly centre = new THREE.Vector3();
  private hand = new THREE.Group();
  private static R = 0.029;
  constructor(envMap: THREE.Texture) {
    const R = Stopwatch.R, T = 0.013;
    const chrome = new THREE.MeshStandardMaterial({ color: '#D8D8D4', roughness: 0.18, metalness: 1, envMap, envMapIntensity: 1 });
    const brass = new THREE.MeshStandardMaterial({ color: PC.brass, roughness: 0.35, metalness: 1, envMap, envMapIntensity: 0.8 });
    // the case: a drum with a rolled bezel
    const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.97, T, 48), chrome);
    body.rotation.x = Math.PI / 2;
    this.group.add(body);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(R * 0.97, 0.0022, 10, 48), chrome);
    bezel.position.z = T / 2;
    this.group.add(bezel);
    // the dial
    const dial = new THREE.Mesh(new THREE.CircleGeometry(R * 0.94, 64), new THREE.MeshStandardMaterial({ map: mkTexture(dialCanvas()), roughness: 0.4, envMap, envMapIntensity: 0.3 }));
    dial.position.z = T / 2 + 0.0004;
    this.group.add(dial);
    // the sweep hand (red, with a counterweight tail) and the centre cap
    const red = new THREE.MeshStandardMaterial({ color: '#C0281F', roughness: 0.45, envMap, envMapIntensity: 0.3 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.0009, R * 0.86, 0.0004), red);
    blade.position.y = R * 0.32;
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.0005, 16), red);
    tail.rotation.x = Math.PI / 2;
    tail.position.y = -R * 0.16;
    this.hand.add(blade, tail);
    this.hand.position.z = T / 2 + 0.0016;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.0012, 16), chrome);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = T / 2 + 0.0022;
    this.group.add(this.hand, cap);
    // the crystal: a shallow dome of glass
    const crystal = new THREE.Mesh(
      new THREE.SphereGeometry(R * 2.4, 48, 8, 0, Math.PI * 2, 0, Math.asin(0.94 / 2.4)),
      new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.08, envMap, envMapIntensity: 1.2, depthWrite: false }),
    );
    crystal.rotation.x = Math.PI / 2;
    crystal.position.z = T / 2 - R * 2.4 * Math.cos(Math.asin(0.94 / 2.4)) + 0.0026;
    this.group.add(crystal);
    // the stem, the knurled crown (the start button) and the ring it hangs by
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.007, 16), chrome);
    stem.position.y = R + 0.003;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.006, 24), chrome);
    crown.position.y = R + 0.009;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0016, 10, 32), chrome);
    ring.position.y = R + 0.0205;
    // the side pusher (the reset)
    const push = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.005, 12), chrome);
    push.position.set(Math.sin(0.75) * (R + 0.002), Math.cos(0.75) * (R + 0.002), 0);
    push.rotation.z = -0.75;
    this.group.add(stem, crown, ring, push);
    // the hook it hangs from: a brass screw-hook in the panel
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.0045, 0.0013, 8, 16, Math.PI * 1.3), brass);
    hook.position.set(0, R + 0.026, -T / 2 + 0.003);
    hook.rotation.z = Math.PI * 0.85;
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 0.009, 8), brass);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(0, R + 0.0305, -T / 2 - 0.0005);
    this.group.add(hook, screw);
  }
  /** hang on the panel: `hook` is where the hook enters the face (z = the face) */
  hang(hook: THREE.Vector3) {
    const R = Stopwatch.R, T = 0.013;
    this.group.position.set(hook.x, hook.y - (R + 0.0305), hook.z + T / 2 + 0.0015);
    // hanging free, it turns a few degrees off true
    this.group.rotation.set(0, 0, 0.05);
    this.group.updateMatrixWorld(true);
    this.centre.set(0, 0, T / 2).applyMatrix4(this.group.matrixWorld);
  }
  update(t: number, tStart: number) {
    const s = Math.max(0, t - tStart);
    const fifth = Math.floor(s * 5) / 5;
    this.hand.rotation.z = -(fifth / 60) * Math.PI * 2;
  }
}

function dialCanvas() {
  const P = 1024, cx = P / 2, R = P / 2;
  const [cv, c] = mkCanvas(P, P);
  // white enamel with a faint warm age
  const g = c.createRadialGradient(cx, cx, 0, cx, cx, R);
  g.addColorStop(0, '#F4F1E8');
  g.addColorStop(1, '#E6E0D0');
  c.fillStyle = g;
  c.fillRect(0, 0, P, P);
  // the fifth-second track, second ticks, five-second bars
  c.strokeStyle = '#1a1714';
  for (let k = 0; k < 300; k++) {
    const a = (k / 300) * Math.PI * 2;
    const major = k % 25 === 0, sec = k % 5 === 0;
    const r1 = R * 0.95, r0 = R * (major ? 0.8 : sec ? 0.86 : 0.905);
    c.lineWidth = major ? 7 : sec ? 3.2 : 1.6;
    c.beginPath();
    c.moveTo(cx + Math.sin(a) * r0, cx - Math.cos(a) * r0);
    c.lineTo(cx + Math.sin(a) * r1, cx - Math.cos(a) * r1);
    c.stroke();
  }
  // 5 … 60, each in its own little box on a ring
  for (let n = 1; n <= 12; n++) {
    const a = (n / 12) * Math.PI * 2;
    const rr = R * 0.66;
    const bx = cx + Math.sin(a) * rr, by = cx - Math.cos(a) * rr;
    const r = fitText(c, String(n * 5), { x: bx - 62, y: by - 44, w: 124, h: 88 }, { id: `pc/v1/stopwatch-${n}`, family: 'Big Shoulders Display', weight: 800, maxSize: 84, minSize: 20, align: 'center', valign: 'middle', maxLines: 1 });
    c.fillStyle = n === 12 ? '#B4231B' : '#1a1714';
    drawFitted(c, r);
  }
  // the minute register at the bottom (30 minutes) and its own small hand at rest
  const sx = cx, sy = cx + R * 0.32, sr = R * 0.17;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(sx, sy, sr, 0, Math.PI * 2);
  c.stroke();
  for (let k = 0; k < 30; k++) {
    const a = (k / 30) * Math.PI * 2;
    c.lineWidth = k % 5 === 0 ? 3 : 1.4;
    c.beginPath();
    c.moveTo(sx + Math.sin(a) * sr * (k % 5 === 0 ? 0.7 : 0.82), sy - Math.cos(a) * sr * (k % 5 === 0 ? 0.7 : 0.82));
    c.lineTo(sx + Math.sin(a) * sr * 0.95, sy - Math.cos(a) * sr * 0.95);
    c.stroke();
  }
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(sx, sy);
  c.lineTo(sx, sy - sr * 0.8);
  c.stroke();
  return cv;
}
