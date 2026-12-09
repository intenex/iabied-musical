import * as THREE from 'three';
import { SHARED } from '../copy.ts';
import { LD } from '../palette.ts';
import { NeonSign, neonFrame, ldSurface, strike, unstrike, sputter, flicker, LD_U, LD_GLSL } from '../../../heroes/ld-neon.ts';
import { WorkLamp, lampOn } from '../../../heroes/ld-signs.ts';

/**
 * THE VERDICT BOARD (builder E; the outro, 179.64–190.72): No. 01's sort, in neon, hung on an outrigger off the world
 * tower beside the TOP RUNG? column, so its `WHEN?` sputters right next to the `??`s it rhymes with.
 *   row 1: an EASY CALL chip (a white tube round white block caps, steady: certain) and the statement
 *          IF WE KEEP CLIMBING, WE DON'T MAKE IT., each word striking as the narrator says it;
 *   row 2: a HARD CALL chip (its border a DASHED tube, blacked out between dashes: No. 01's fogged, dashed frame, and
 *          one letter that won't hold still) and WHEN? in danger red, which strikes and then only sputters, forever,
 *          exactly like the `??`.
 * Words: SHARED.verdict. Two layouts built at setup (16:9 rows, 9:16 stacked); show one with `layout()`.
 *
 *   const v = new Verdict(id)                v.group: origin at the board's centre, face +z (metres)
 *   v.layout(portrait)                       which board shows
 *   v.update(cin, ft, { easy, words[], hard, when, swell?, off?, master? })   all times in song seconds (frame time)
 *   v.size(portrait) → { w, h }
 */

export interface VerdictTimes {
  /** EASY CALL strikes */
  easy: number;
  /** each statement word strikes (IF, WE, KEEP, CLIMBING, WE, DON'T, MAKE, IT.) */
  words: number[];
  /** HARD CALL strikes */
  hard: number;
  /** WHEN? strikes, then sputters */
  when: number;
  /** the swell's hit: every lit tube surges */
  swell?: number;
  /** "Climb down.": everything goes out */
  off?: number;
  master?: number;
}

/** board sizes (m) and the row layout */
export const BOARD = {
  land: { w: 8.6, h: 3.3, chipW: 2.5, chipH: 1.0, stmtW: 5.2, stmtH: 1.35, rowY: 0.8, chipX: -2.75, stmtX: 1.45 },
  port: { w: 4.7, h: 5.4, chipW: 2.6, chipH: 0.9, stmtW: 4.2, stmtH: 1.35 },
  /** the halo's spread and the white tubes' brightness (white phosphor blooms into a smear when the letters sit close) */
  halo: 0.55,
  /** the light the rows throw on the steel and the rain (NIGHT.gain scales it) */
  light: 0.22,
  white: 0.5,
  /** the swell's surge (×) and decay (s) */
  surge: 0.45,
  surgeTau: 0.45,
  /** the HARD CALL letter that won't hold still (index into its glyphs) and how badly */
  wobbly: 5,
  wobble: 0.18,
};

/**
 * THE BOARD'S LAMPS (sweep 7: for the ~11 s of O2-O4 the board was a flat black rectangle round its tubes): caged
 * work lamps (ld-signs WorkLamp, the plates' kind) over its top edge, each on a short post on the outrigger's rail
 * with its arm reaching out over the face, lighting the painted can from above: a warm pool along the top falling
 * off down the face, the wet paint's sheen, the rain in front of it. On from the board's first frame (it hangs there
 * waiting, lit, its tubes dark: no click), out with everything on "Climb down." (`off`). Pinned in the night's light
 * set (a lamp ranked near the cut-off strobes as the neon round it changes: the bridge's plate, sweep 7 #4).
 *   x      along the top edge (m from the board's centre; on the rail, clear of the outrigger's arms)
 *   scale  the lamp's size (WorkLamp; its arm is 0.32 × scale long, so it reaches that far out over the face)
 *   up     the shade's mouth over the board's top edge (m)
 *   power  × the lamp's own power (2 × scale²)
 */
export const LAMPS = { land: [-2.7, 0, 2.7], port: [-1.2, 1.2], scale: 1.6, up: 0.28, power: 2.4 };

/**
 * THE LAMPS' POOLS (sweep 10 round 6; critic 4's fourth gap: "three lamps glow and cast nothing"). Each lamp is a
 * point light on the night's model, 1.2 m out from the face at the world ladder's scale, so the three of them were
 * one even faint wash: no shape under any lamp, and at five times the power only a milky board. A shaded lamp
 * throws a cone: so each lamp now draws its own pool on the painted face (an additive sheet 2 mm over it, through
 * the face's own paint, so the seams, the rivets, the rust and the pinstripe are what is lit): brightest a
 * forearm under the top edge, falling off down the face, cut off by the shade's rim to the sides, three scallops
 * with the dark between them. It follows the lamps' level (out on "Climb down."). `?lamppool=0` = none.
 *   gain   the pool's brightness (the dial)
 *   tilt   how far the shade leans in toward the face (0 = straight down; the cone's axis is (0, -1, -tilt))
 *   inner  inside this angle off the axis (degrees) the pool is full
 *   outer  past this angle the shade cuts it off (a soft rim between the two)
 */
export const LAMP_POOL = { gain: 4, tilt: 0.3, inner: 26, outer: 52 };
const lampPoolOn = () => !(typeof location !== 'undefined' && location.search.includes('lamppool=0'));
const rad = (d: number) => (d * Math.PI) / 180;
function lampPoolMat(map: THREE.Texture, bulbs: THREE.Vector3[]) {
  const at = [0, 1, 2].map((i) => (bulbs[i] ?? new THREE.Vector3(0, 1e4, 1)).clone());
  return new THREE.ShaderMaterial({
    uniforms: {
      ...LD_U,
      uMap: { value: map },
      uLamp: { value: at },
      uAxis: { value: new THREE.Vector3(0, -1, -LAMP_POOL.tilt).normalize() },
      uCol: { value: new THREE.Color(LD.workLamp) },
      uPool: { value: new THREE.Vector3(LAMP_POOL.gain, Math.cos(rad(LAMP_POOL.inner)), Math.cos(rad(LAMP_POOL.outer))) },
      uLevel: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vL; varying vec3 vW;
      void main(){
        vUv = uv; vL = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${LD_GLSL}
      uniform sampler2D uMap; uniform vec3 uLamp[3]; uniform vec3 uAxis, uCol, uPool; uniform float uLevel;
      varying vec2 vUv; varying vec3 vL; varying vec3 vW;
      void main(){
        float e = 0.0;
        for(int i = 0; i < 3; i++){
          vec3 v = vec3(vL.xy, 0.0) - uLamp[i];
          float d2 = dot(v, v); float d = sqrt(d2);
          // the shade's cone, then a point light's cosine and inverse square on the face
          e += smoothstep(uPool.z, uPool.y, dot(v / d, uAxis)) * (uLamp[i].z / d) / d2;
        }
        vec3 col = uCol * texture2D(uMap, vUv).rgb * (e * uPool.x * uLevel);
        gl_FragColor = vec4(col * ldTrans(vW), 1.0);
      }`,
  });
}

/**
 * THE BOARD'S FACE (sweep 7): the sign can's painted steel, so the lamps have something to light: graphite-blue
 * paint (`paint`) over riveted sheet panels (`panels` across), a faded sign-writer's pinstripe inset from the edge
 * (`stripe`), rain runs and rust from the top edge and the rivets, the grime darker toward the bottom. Drawn once
 * per layout (seeded, so it never changes frame to frame).
 */
export const FACE = { paint: '#3a3f4b', panels: { land: 6, port: 3 }, stripe: 0.13, stripeCol: 'rgba(205,192,166,0.42)', runs: 46, rust: 0.35, grime: 0.3, rough: 0.5, wet: 0.5 };

function paintFace(w: number, h: number, panels: number, seed: number) {
  const ppm = 220;
  const W = Math.round(w * ppm), H = Math.round(h * ppm);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  let k = 0;
  const R = () => {
    const x = Math.sin(seed * 91.7 + (k++) * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };
  c.fillStyle = FACE.paint;
  c.fillRect(0, 0, W, H);
  // the paint's mottle (soft, low contrast)
  for (let i = 0; i < 70; i++) {
    const x = R() * W, y = R() * H, r = (0.3 + R() * 0.9) * ppm;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const lite = R() > 0.5;
    g.addColorStop(0, lite ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // the grime: darker toward the bottom
  const gr = c.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(0.35, 'rgba(0,0,0,0.05)');
  gr.addColorStop(1, `rgba(0,0,0,${FACE.grime})`);
  c.fillStyle = gr;
  c.fillRect(0, 0, W, H);
  const rivet = (x: number, y: number) => {
    c.fillStyle = 'rgba(0,0,0,0.5)';
    c.beginPath();
    c.arc(x + 1.5, y + 1.5, 4.2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(170,176,190,0.35)';
    c.beginPath();
    c.arc(x, y, 3.6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.25)';
    c.beginPath();
    c.arc(x - 1.2, y - 1.2, 1.4, 0, Math.PI * 2);
    c.fill();
  };
  const runAt = (x: number, y: number, len: number, rust: boolean) => {
    const g = c.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, rust ? 'rgba(118,66,36,0.30)' : 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - 1.5, y, 2 + R() * 3, len);
  };
  // the sheet panels: a seam (a dark line with a lit edge) and a line of rivets
  const step = 0.26 * ppm;
  for (let i = 1; i < panels; i++) {
    const x = (i / panels) * W;
    c.fillStyle = 'rgba(0,0,0,0.55)';
    c.fillRect(x - 2, 0, 4, H);
    c.fillStyle = 'rgba(255,255,255,0.07)';
    c.fillRect(x + 2, 0, 2, H);
    for (let y = step * 0.6; y < H - step * 0.3; y += step) {
      rivet(x - 12, y);
      if (R() < FACE.rust * 0.5) runAt(x - 12, y + 5, (0.15 + R() * 0.5) * ppm, true);
    }
  }
  // rivets round the edge
  const m = 0.05 * ppm;
  for (let x = m; x < W - m * 0.5; x += step) {
    rivet(x, m);
    rivet(x, H - m);
    if (R() < FACE.rust) runAt(x, m + 5, (0.2 + R() * 0.9) * ppm, true);
  }
  for (let y = m + step; y < H - m - step * 0.5; y += step) {
    rivet(m, y);
    rivet(W - m, y);
  }
  // rain runs from the top edge
  for (let i = 0; i < FACE.runs; i++) runAt(R() * W, 0, (0.3 + R() * R() * 2.2) * ppm, false);
  // the sign-writer's pinstripe, faded, with rounded corners
  const sI = FACE.stripe * ppm, r = 0.12 * ppm;
  c.strokeStyle = FACE.stripeCol;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(sI + r, sI);
  c.arcTo(W - sI, sI, W - sI, H - sI, r);
  c.arcTo(W - sI, H - sI, sI, H - sI, r);
  c.arcTo(sI, H - sI, sI, sI, r);
  c.arcTo(sI, sI, W - sI, sI, r);
  c.closePath();
  c.stroke();
  // the stripe wears through in places (the paint's own scratches)
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26; i++) {
    c.fillStyle = `rgba(0,0,0,${0.3 + R() * 0.5})`;
    const x = R() * W, y = R() < 0.5 ? sI : H - sI;
    c.fillRect(x, y - 4, 6 + R() * 40, 8);
  }
  c.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

interface Board {
  lamps: WorkLamp[];
  pool?: THREE.ShaderMaterial;
  sign: NeonSign;
  group: THREE.Group;
  easyChip: number[];
  stmtWords: number[][];
  hardChip: number[];
  hardGlyphs: number[][];
  when: number[];
  all: number[];
}

/** a rounded rectangle as 2D points (frame-local), optional dashes */
function roundRect(w: number, h: number, r: number, n = 6) {
  const pts: [number, number][] = [];
  const c = [
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, Math.PI / 2],
    [-w / 2 + r, -h / 2 + r, Math.PI],
    [w / 2 - r, -h / 2 + r, (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, a0] of c) for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * (Math.PI / 2);
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}
/** subdivide a closed polyline into ~equal steps of `step` m (so a dash pattern can black out alternate segments) */
function resample(p: [number, number][], step: number) {
  const out: [number, number][] = [];
  const n = p.length;
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = Math.max(1, Math.round(L / step));
    for (let j = 0; j < k; j++) out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
  }
  return out;
}

function build(portrait: boolean, idp: string): Board {
  const s = new NeonSign({ halo: BOARD.halo });
  const V = SHARED.verdict;
  const B = portrait ? BOARD.port : BOARD.land;
  const f = (x: number, y: number) => neonFrame({ x, y, z: 0.12 });
  // the painted steel can behind it all, and a thin inner border
  s.backer({ frame: neonFrame({ x: 0, y: 0, z: 0 }), w: B.w, h: B.h, depth: 0.14, color: '#121318' });
  const chip = (cx: number, cy: number, w: number, h: number, word: string, dashed: boolean, id: string) => {
    const border = dashed ? resample(roundRect(w, h, 0.14), 0.13) : roundRect(w, h, 0.14);
    const paint = dashed ? border.map((_, i) => (i % 2 ? 1 : 0)) : undefined;
    const b = s.tube2(f(cx, cy), border, { gas: 'white', closed: true, radius: 0.011, paint, mount: 0.06, standoffs: 0.4, seed: dashed ? 31 : 21, gain: BOARD.white });
    const t = s.text(word, { id, frame: f(cx, cy), box: { w: w - 0.26, h: h - 0.22 }, style: 'block', gas: 'white', maxCap: 0.5, tracking: 0.1, maxLines: 1, radius: 0.012, seed: dashed ? 41 : 51, gain: BOARD.white });
    return { border: b, text: t };
  };
  let ec, st, hc, wh;
  if (!portrait) {
    const L = BOARD.land;
    ec = chip(L.chipX, L.rowY, L.chipW, L.chipH, V.easy, false, `${idp}/easy`);
    st = s.text(V.easyLine, { id: `${idp}/easy-line`, frame: f(L.stmtX, L.rowY), box: { w: L.stmtW, h: L.stmtH }, style: 'block', gas: 'white', maxCap: 0.46, maxLines: 2, align: 'left', radius: 0.011, seed: 61, gain: BOARD.white, lineHeight: 1.45 });
    hc = chip(L.chipX, -L.rowY, L.chipW, L.chipH, V.hard, true, `${idp}/hard`);
    wh = s.text(V.hardLine, { id: `${idp}/when`, frame: f(L.stmtX, -L.rowY), box: { w: L.stmtW, h: L.stmtH }, style: 'block', gas: 'danger', maxCap: 0.62, maxLines: 1, align: 'left', seed: 71 });
  } else {
    const P = BOARD.port;
    ec = chip(0, 1.95, P.chipW, P.chipH, V.easy, false, `${idp}/easy`);
    st = s.text(V.easyLine, { id: `${idp}/easy-line`, frame: f(0, 0.7), box: { w: P.stmtW, h: P.stmtH }, style: 'block', gas: 'white', maxCap: 0.36, maxLines: 3, align: 'center', seed: 61, gain: BOARD.white, lineHeight: 1.45 });
    hc = chip(0, -0.75, P.chipW, P.chipH, V.hard, true, `${idp}/hard`);
    wh = s.text(V.hardLine, { id: `${idp}/when`, frame: f(0, -1.95), box: { w: P.stmtW, h: 0.95 }, style: 'block', gas: 'danger', maxCap: 0.62, maxLines: 1, align: 'center', seed: 71 });
  }
  const easyChip = [ec.border, ...ec.text.tubes];
  const hardChip = [hc.border, ...hc.text.tubes];
  const all = [...easyChip, ...st.tubes, ...hardChip, ...wh.tubes];
  // the light each row throws on the steel, the rain and the haze
  const B2 = portrait ? BOARD.port : BOARD.land;
  s.light([...easyChip, ...st.tubes], { p0: { x: -B2.w / 2 + 0.4, y: portrait ? 1.3 : BOARD.land.rowY, z: 0.14 }, p1: { x: B2.w / 2 - 0.4, y: portrait ? 1.3 : BOARD.land.rowY, z: 0.14 }, color: LD.climber, power: BOARD.light });
  s.light(hardChip, { p0: { x: -B2.w / 2 + 0.4, y: portrait ? -0.75 : -0.68, z: 0.5 }, p1: { x: portrait ? B2.w / 2 - 0.4 : -0.5, y: portrait ? -0.75 : -0.68, z: 0.5 }, color: LD.climber, power: BOARD.light * 0.5 });
  s.light(wh.tubes, { p0: { x: portrait ? -1 : 0.3, y: portrait ? -1.95 : -0.68, z: 0.5 }, p1: { x: portrait ? 1 : 2.6, y: portrait ? -1.95 : -0.68, z: 0.5 }, color: LD.danger, power: BOARD.light * 0.6 });
  s.build();
  const group = new THREE.Group();
  group.add(s.group);
  // the outrigger it hangs from: two steel arms back to the tower and a top rail
  const steel = ldSurface({ color: '#15171a', rough: 0.42, wet: 0.6, metal: 0.4 });
  for (const sx of [-0.35, 0.35]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.6), steel);
    arm.position.set(sx * B2.w, B2.h / 2 + 0.12, -1.25);
    group.add(arm);
    const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), steel);
    hanger.position.set(sx * B2.w, B2.h / 2 + 0.0, -0.02);
    group.add(hanger);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(B2.w * 0.85, 0.08, 0.08), steel);
  rail.position.set(0, B2.h / 2 + 0.12, -0.05);
  group.add(rail);
  // the painted face (FACE) over the can's front
  const paint = paintFace(B2.w, B2.h, portrait ? FACE.panels.port : FACE.panels.land, portrait ? 23 : 17);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(B2.w, B2.h), ldSurface({ color: '#ffffff', map: paint, rough: FACE.rough, wet: FACE.wet }));
  face.position.z = 0.002;
  group.add(face);
  // the lamps over the face (LAMPS): the arm's wall plate lands on a post standing on the rail (z −0.05)
  const lamps: WorkLamp[] = [];
  const k = LAMPS.scale;
  for (const x of portrait ? LAMPS.port : LAMPS.land) {
    const lp = new WorkLamp({ scale: k, power: 2 * k * k * LAMPS.power });
    lp.pin = true;
    lp.group.position.set(x, B2.h / 2 + LAMPS.up, 0.32 * k - 0.05);
    group.add(lp.group);
    const top = B2.h / 2 + LAMPS.up + 0.13 * k + 0.045 * k;
    const bot = B2.h / 2 + 0.16;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.011 * k, 0.014 * k, top - bot, 8), steel);
    post.position.set(x, (top + bot) / 2, -0.05);
    group.add(post);
    lamps.push(lp);
  }
  // each lamp's pool on the face (LAMP_POOL)
  let pool: THREE.ShaderMaterial | undefined;
  if (lampPoolOn() && LAMP_POOL.gain > 0) {
    pool = lampPoolMat(paint, lamps.map((lp) => lp.group.position.clone().add(lp.bulbAt)));
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(B2.w, B2.h), pool);
    sheet.position.z = 0.004;
    sheet.renderOrder = 1;
    group.add(sheet);
  }
  return { lamps, pool, sign: s, group, easyChip, stmtWords: st.words, hardChip, hardGlyphs: hc.text.glyphs, when: wh.tubes, all };
}

export class Verdict {
  readonly group = new THREE.Group();
  private boards: { land: Board; port: Board };
  private portrait = false;

  constructor(idp = 'ladder/outro/verdict') {
    this.boards = { land: build(false, `${idp}-land`), port: build(true, `${idp}-port`) };
    this.group.add(this.boards.land.group, this.boards.port.group);
    this.layout(false);
  }

  layout(portrait: boolean) {
    this.portrait = portrait;
    this.boards.land.group.visible = !portrait;
    this.boards.port.group.visible = portrait;
  }

  size(portrait: boolean) {
    const B = portrait ? BOARD.port : BOARD.land;
    return { w: B.w, h: B.h };
  }

  /** the statement's and WHEN?'s centres (board-local) for framing */
  anchors(portrait: boolean) {
    if (!portrait) return { easy: new THREE.Vector3(BOARD.land.chipX, BOARD.land.rowY, 0), stmt: new THREE.Vector3(BOARD.land.stmtX, BOARD.land.rowY, 0), hard: new THREE.Vector3(BOARD.land.chipX, -BOARD.land.rowY, 0), when: new THREE.Vector3(BOARD.land.stmtX, -BOARD.land.rowY, 0) };
    return { easy: new THREE.Vector3(0, 1.95, 0), stmt: new THREE.Vector3(0, 0.7, 0), hard: new THREE.Vector3(0, -0.75, 0), when: new THREE.Vector3(0, -1.95, 0) };
  }

  update(cin: { pxH: number }, ft: number, o: VerdictTimes) {
    const b = this.portrait ? this.boards.port : this.boards.land;
    const s = b.sign;
    const off = o.off ?? Infinity;
    const surge = o.swell !== undefined && ft >= o.swell ? 1 + BOARD.surge * Math.exp(-(ft - o.swell) / BOARD.surgeTau) : 1;
    const out = (seed: number) => unstrike(ft, off, seed);
    // EASY CALL: certain, steady
    b.easyChip.forEach((id, i) => s.set(id, strike(ft, o.easy + (i === 0 ? 0 : 0.06), 3 + i) * out(3 + i) * surge));
    // the statement, word by word as it's said
    b.stmtWords.forEach((ids, k) => {
      const t0 = o.words[Math.min(k, o.words.length - 1)] ?? Infinity;
      for (const id of ids) s.set(id, strike(ft, t0, 20 + k) * out(20 + k) * surge);
    });
    // HARD CALL: its dashed border, and one letter that won't hold still
    const wob = new Set(b.hardGlyphs[BOARD.wobbly] ?? []);
    b.hardChip.forEach((id, i) => {
      const w = wob.has(id) ? flicker(ft, 7.7, BOARD.wobble) : 1;
      s.set(id, strike(ft, o.hard + (i === 0 ? 0 : 0.07), 40 + i) * w * out(40 + i) * surge);
    });
    // WHEN?: it strikes (tries to) and then only sputters, forever, like the `??`
    for (const id of b.when) {
      const lv = ft < o.when ? 0 : ft < o.when + 0.35 ? strike(ft, o.when, 77) * 0.6 : sputter(ft, 9.3 + id * 0.1, 0.55);
      s.set(id, lv * out(80) * (1 + (surge - 1) * 0.3));
    }
    s.update(cin, { master: o.master ?? 1 });
    // the lamps: lit from the board's first frame, out on "Climb down."
    const lamp = lampOn(ft, -1e9, off) * (o.master ?? 1);
    for (const lp of b.lamps) lp.setLevel(lamp);
    if (b.pool) b.pool.uniforms.uLevel.value = lamp;
    const other = this.portrait ? this.boards.land : this.boards.port;
    for (const lp of other.lamps) lp.setLevel(0);
  }
}
