import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * THE LOTTERY (No. 01 "Easy Call", Plate II). Units: centimetres.
 *
 *   Ticket   glossy thermal paper with a canvas-drawn design (JACKPOT, six
 *            numbers, PLAYER: YOU, the odds in fine print). It feeds UP out of
 *            the terminal's top slot and curls toward the camera (so it reads
 *            upright as it prints), or lies flat on the table. Its shader does
 *            the gloss, the light-pen circles around five numbers, a sheen
 *            sweep (the wish), and the red WILL NOT WIN stamp with spatter.
 *   Terminal an engraved obsidian ticket printer with a glowing print head.
 *   Drum     a clear glass sphere with 69 glossy balls, each printed "?",
 *            tumbling in deterministic air-mix hops (pure function of time).
 *   Stamp    a rubber stamp: engraved knob, block, red rubber die.
 */

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const TICKET = { w: 5.6, l: 15, px: 768, py: 2048 };
export const NUMS = ['07', '19', '23', '41', '58'];
export const PB = '11';
/**
 * The words printed on the ticket. No. 01 passes its own from
 * src/cinema/songs/easy/copy.ts (V1.ticket); these defaults are only a fallback.
 * rows: the six row labels (the 6th is the bonus ball).
 */
export interface TicketText {
  header: string;
  draw: string;
  play: string;
  rows: string[];
  numbers: string[];
  bonus: string;
  player: string;
  oddsLabel: string;
  odds: string;
  serial: string;
  fine: string;
  luck: string;
}
export const TICKET_TEXT: TicketText = {
  header: 'JACKPOT',
  draw: '★  MEGA DRAW  ★',
  play: 'DRAW #2,271 · 1 PLAY · $2.00',
  rows: ['A', 'B', 'C', 'D', 'E', 'PB'],
  numbers: NUMS,
  bonus: PB,
  player: 'PLAYER: YOU',
  oddsLabel: 'ODDS OF WINNING JACKPOT:',
  odds: '1 IN 292,201,338',
  serial: '0428 1179 3301 7742 0096',
  fine: 'NO REFUNDS · PLAY RESPONSIBLY',
  luck: 'GOOD LUCK!',
};
/** the stamp's die and the mark on every ball (fallbacks; No. 01 passes its own) */
export const STAMP_TEXT = 'WILL NOT WIN';
export const BALL_MARK = '?';
/** texture rows (px from the leading edge) */
export const ROWS = { head: 330, num0: 372, numH: 158, player: 1352, playerEnd: 1450, fine: 1500, end: 2048 };
/** centre of number row k (0..5) in texture px */
export const rowY = (k: number) => ROWS.num0 + ROWS.numH * (k + 0.5);

/* ------------------------------------------------------------------ studio GLSL (shared) */
export const STUDIO_GLSL = /* glsl */ `
uniform vec3 uKeyDir, uKeyCol, uRimDir, uRimCol;
vec3 studioK(vec3 d, float k){
  vec3 c = mix(vec3(0.0012, 0.0015, 0.002), vec3(0.003, 0.0038, 0.006), smoothstep(-0.3, 0.9, d.y));
  float kd = dot(d, uKeyDir);
  if(kd > 0.0){
    vec3 kx = normalize(cross(uKeyDir, vec3(0.0, 1.0, 0.0)));
    vec3 ky = cross(kx, uKeyDir);
    vec2 uv = vec2(dot(d, kx), dot(d, ky)) / kd * k;
    float bx = smoothstep(0.56, 0.5, abs(uv.x)) * smoothstep(0.37, 0.32, abs(uv.y));
    c += uKeyCol * bx * (0.8 + 0.35*smoothstep(0.5, 0.0, length(uv)));
    c += uKeyCol * 0.012 * pow(kd, 5.0);
  }
  float rd = dot(d, uRimDir);
  if(rd > 0.0){
    vec3 rx = normalize(cross(uRimDir, vec3(0.0, 1.0, 0.0)));
    vec3 ry = cross(rx, uRimDir);
    vec2 uv = vec2(dot(d, rx), dot(d, ry)) / rd;
    c += uRimCol * smoothstep(0.075, 0.04, abs(uv.x)) * smoothstep(1.3, 0.9, abs(uv.y));
    c += uRimCol * 0.02 * pow(rd, 4.0);
  }
  c += vec3(0.3, 0.29, 0.27) * smoothstep(0.985, 0.995, dot(d, normalize(vec3(0.1, 0.99, 0.1))));
  return c;
}
vec3 studio(vec3 d){ return studioK(d, 1.0); }
`;

export interface StudioLights {
  keyDir: THREE.Vector3;
  keyCol: THREE.Color;
  rimDir: THREE.Vector3;
  rimCol: THREE.Color;
}
export const defaultLights = (): StudioLights => ({
  keyDir: V3(-0.5, 0.75, 0.45).normalize(),
  keyCol: new THREE.Color(5.0, 4.75, 4.35),
  rimDir: V3(0.6, 0.25, -0.76).normalize(),
  rimCol: new THREE.Color(1.1, 1.8, 3.4),
});
function lightUniforms(L = defaultLights()) {
  return {
    uKeyDir: { value: L.keyDir.clone() },
    uKeyCol: { value: new THREE.Vector3(L.keyCol.r, L.keyCol.g, L.keyCol.b) },
    uRimDir: { value: L.rimDir.clone() },
    uRimCol: { value: new THREE.Vector3(L.rimCol.r, L.rimCol.g, L.rimCol.b) },
  };
}

/* ------------------------------------------------------------------ ticket artwork */
function drawTicket(tx: TicketText = TICKET_TEXT): HTMLCanvasElement {
  const { px: W, py: H } = TICKET;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  // white = paper, black = ink (the shader reads luminance as ink coverage, inverted)
  c.fillStyle = '#fff';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#000';
  c.strokeStyle = '#000';
  const mx = 54;
  // header
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.font = '900 168px "Big Shoulders Display"';
  c.fillText(tx.header, W / 2, 205);
  c.font = '500 28px "Martian Mono"';
  c.fillText(tx.draw, W / 2, 252);
  c.font = '400 24px "Martian Mono"';
  c.fillText(tx.play, W / 2, 300);
  const dash = (y: number) => {
    c.save();
    c.setLineDash([10, 8]);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(mx, y);
    c.lineTo(W - mx, y);
    c.stroke();
    c.restore();
  };
  dash(ROWS.head + 12);
  // the six numbers, one per row
  for (let k = 0; k < 6; k++) {
    const y = rowY(k);
    c.textAlign = 'left';
    c.font = '500 30px "Martian Mono"';
    c.fillText(tx.rows[k], mx + 6, y + 12);
    if (k < 5) {
      c.textAlign = 'center';
      c.font = '300 118px "Martian Mono"';
      c.fillText(tx.numbers[k], W / 2 + 30, y + 42);
    } else {
      // the bonus ball: a filled box, the number knocked out
      c.fillRect(W / 2 - 110, y - 62, 280, 124);
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.font = '400 112px "Martian Mono"';
      c.fillText(tx.bonus, W / 2 + 30, y + 40);
      c.fillStyle = '#000';
    }
  }
  dash(ROWS.player - 18);
  c.textAlign = 'center';
  c.font = '700 60px "Martian Mono"';
  c.fillText(tx.player, W / 2, ROWS.player + 62);
  dash(ROWS.playerEnd + 6);
  // fine print
  c.font = '400 22px "Martian Mono"';
  c.fillText(tx.oddsLabel, W / 2, ROWS.fine + 36);
  c.font = '500 26px "Martian Mono"';
  c.fillText(tx.odds, W / 2, ROWS.fine + 72);
  // barcode
  let x = mx + 20;
  let k = 0;
  while (x < W - mx - 20) {
    const w = 3 + Math.floor(h1(k * 3.1) * 4) * 3;
    if (h1(k * 7.7) > 0.35) c.fillRect(x, ROWS.fine + 110, w, 150);
    x += w + 3 + Math.floor(h1(k * 5.3) * 3) * 3;
    k++;
  }
  c.font = '400 22px "Martian Mono"';
  c.fillText(tx.serial, W / 2, ROWS.fine + 296);
  c.fillText(tx.fine, W / 2, ROWS.fine + 336);
  c.fillText(tx.luck, W / 2, ROWS.fine + 376);
  return cv;
}

function drawStamp(text = STAMP_TEXT): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 384;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, 1024, 384);
  c.strokeStyle = '#fff';
  c.fillStyle = '#fff';
  c.lineWidth = 18;
  c.strokeRect(24, 24, 976, 336);
  c.lineWidth = 6;
  c.strokeRect(50, 50, 924, 284);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 210px "Big Shoulders Display"';
  c.fillText(text, 512, 200, 860);
  return cv;
}

const tex = (cv: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
};

/* ------------------------------------------------------------------ the ticket */
export interface TicketParams {
  /** emerged length (cm) out of the slot; mode 'flat' ignores it */
  feed: number;
  /** curl radius (cm) of the rising paper */
  curl: number;
  /** slot position and the paper's rise direction / face normal */
  mode: 'feed' | 'flat';
  /** five light-pen circles: progress 0..1 each */
  circles: number[];
  circAmt: number;
  /** sheen sweep position (0..1 along the length, <0 off) and strength */
  sheen: number;
  sheenAmt: number;
  /** stamp: 0 none, 1 inked; transform in texture uv (centre, rotation) */
  stamp: number;
  stampUV: THREE.Vector2;
  stampRot: number;
  /** a downward jolt of the paper (flat mode), cm */
  jolt: number;
  time: number;
  /** print head glow */
  head: number;
}

export class Ticket {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly slot = V3(0, 0, 0);
  /** text: the printed words and the stamp's die (optional; defaults above) */
  constructor(L?: StudioLights, text: { ticket?: TicketText; stamp?: string } = {}) {
    const g = new THREE.PlaneGeometry(TICKET.w, TICKET.l, 24, 160);
    // uv: x across, y along (1 = leading edge at the top of the art)
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        ...lightUniforms(L),
        uArt: { value: tex(drawTicket(text.ticket)) },
        uStampTex: { value: tex(drawStamp(text.stamp)) },
        uFeed: { value: 0 },
        uCurl: { value: 12 },
        uFlat: { value: 0 },
        uSlot: { value: this.slot },
        uCirc: { value: [0, 0, 0, 0, 0] },
        uCircAmt: { value: 1 },
        uSheen: { value: -1 },
        uSheenAmt: { value: 0 },
        uStamp: { value: 0 },
        uStampUV: { value: new THREE.Vector2(0.5, 0.5) },
        uStampRot: { value: 0 },
        uJolt: { value: 0 },
        uTime: { value: 0 },
        uHead: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform float uFeed, uCurl, uFlat, uJolt, uTime;
        uniform vec3 uSlot;
        varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying float vOut;
        void main(){
          vUv = uv;
          float L = ${TICKET.l.toFixed(2)};
          float x = position.x;
          // distance from the leading edge along the ticket
          float w = (1.0 - uv.y) * L;
          vec3 p; vec3 n;
          if(uFlat > 0.5){
            // lying on the table: art top away from camera (-z), face up
            p = vec3(x, 0.0, (uv.y - 0.5) * -L);
            // the paper isn't perfectly flat: a soft lift at the ends, a crease
            p.y += 0.06*pow(abs(uv.y - 0.5)*2.0, 3.0) + 0.02*sin(x*0.8 + 1.0) + uJolt * 0.9 * pow(abs(uv.y - 0.57)*2.0, 2.0);
            n = vec3(0.0, 1.0, 0.0);
            vOut = 1.0;
          } else {
            float s = uFeed - w;       // distance from the slot along the paper
            vOut = step(0.0, s);
            float th = max(s, 0.0) / uCurl;
            // rise out of the top slot, curling toward the camera; a slight twist with height
            p = vec3(x, uCurl * sin(th), uCurl * (1.0 - cos(th)));
            if(s < 0.0) p = vec3(x, s, 0.0);
            float tw = 0.04 * max(s, 0.0) / L * sin(uTime*0.7);
            p.x += p.z * tw;
            vec3 tang = vec3(0.0, cos(th), sin(th));
            n = normalize(cross(vec3(1.0, 0.0, 0.0), tang));
            // a gentle flutter as it feeds
            p += n * 0.03 * sin(uTime*3.0 + w*0.9) * smoothstep(0.0, 4.0, s);
          }
          vec4 wp = modelMatrix * vec4(p + uSlot, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * n);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uArt, uStampTex;
        uniform float uCirc[5];
        uniform float uSheen, uSheenAmt, uStamp, uStampRot, uTime, uHead, uFlat, uCircAmt;
        uniform vec2 uStampUV;
        varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying float vOut;
        ${NOISE}
        ${STUDIO_GLSL}
        float ringD(vec2 p, vec2 c, vec2 r, float k){
          vec2 q = (p - c) / r;
          float a = atan(q.y, q.x);
          float wob = 1.0 + 0.04*sin(a*3.0 + k*2.1) + 0.025*sin(a*5.0 + k);
          return (length(q) - wob) * min(r.x, r.y);
        }
        void main(){
          if(vOut < 0.5) discard;
          vec3 n = normalize(vN);
          vec3 v = normalize(cameraPosition - vW);
          bool back = dot(n, v) < 0.0;
          if(back) n = -n;
          vec2 tp = vec2(vUv.x, 1.0 - vUv.y);   // texture: y down from the leading edge
          float ink = back ? 0.0 : 1.0 - texture2D(uArt, vec2(tp.x, 1.0 - tp.y)).r;
          // paper: thermal stock, faint fibres, a cool tint
          float fib = vnoise(vec3(tp*vec2(60.0, 160.0), 1.0))*0.04 + vnoise(vec3(tp*vec2(400.0, 900.0), 2.0))*0.03;
          vec3 paper = vec3(0.86, 0.85, 0.82) * (0.97 - fib);
          vec3 inkC = vec3(0.025, 0.028, 0.04);
          vec3 alb = mix(paper, inkC, ink);
          float dif = clamp(dot(n, uKeyDir), 0.0, 1.0);
          float wrap = clamp(dot(n, uKeyDir)*0.6 + 0.4, 0.0, 1.0);
          vec3 col = alb * (uKeyCol * 0.16 * (0.25 + 0.75*wrap*wrap) + vec3(0.012));
          // gloss: a broad sheen of the studio, sharper on the ink (thermal coating)
          float F = 0.04 + 0.96*pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
          vec3 R = reflect(-v, n);
          vec3 jn = normalize(n + 0.05*(vec3(vnoise(vW*3.0), vnoise(vW*3.0 + 7.0), vnoise(vW*3.0 + 3.0)) - 0.5));
          col += studio(reflect(-v, jn)) * F * (0.6 + 0.6*ink);
          col += uRimCol * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0) * 0.08;
          // the wish: a sheen sweeping along the gloss
          if(uSheen > -0.5){
            float sw = exp(-pow((tp.y - uSheen) * 9.0 + (tp.x - 0.5) * 2.0, 2.0));
            col += vec3(1.0, 0.98, 0.94) * sw * uSheenAmt * (0.6 + 0.4*(1.0 - ink));
          }
          // light-pen circles around five numbers
          for(int k = 0; k < 5; k++){
            float pr = uCirc[k];
            if(pr <= 0.0) continue;
            float yc = (${ROWS.num0.toFixed(1)} + ${ROWS.numH.toFixed(1)} * (float(k) + 0.5)) / ${TICKET.py.toFixed(1)};
            vec2 c = vec2(0.539, yc - 0.002);
            vec2 q = vec2((tp.x - c.x) * ${(TICKET.w).toFixed(2)}, (tp.y - c.y) * ${(TICKET.l).toFixed(2)});
            vec2 rr = vec2(1.35, 0.5);
            float d = ringD(q, vec2(0.0), rr, float(k));
            float a = atan(q.y / rr.y, -q.x / rr.x) / 6.2831 + 0.5;
            float drawn = step(a, pr * 1.08);
            float line = smoothstep(0.035, 0.0, abs(d)) * drawn;
            float glow = exp(-abs(d) * 14.0) * drawn;
            col += vec3(0.4, 0.75, 2.4) * (line * 1.5 + glow * 0.3) * smoothstep(0.0, 0.1, pr) * uCircAmt;
          }
          // the stamp: red ink, rough coverage, spatter
          if(uStamp > 0.0 && !back){
            vec2 sq = vec2((tp.x - uStampUV.x) * ${TICKET.w.toFixed(2)}, (tp.y - uStampUV.y) * ${TICKET.l.toFixed(2)});
            float cs = cos(uStampRot), sn = sin(uStampRot);
            sq = mat2(cs, -sn, sn, cs) * sq;
            vec2 suv = sq / vec2(4.7, 1.76) + 0.5;
            float m = 0.0;
            if(suv.x > 0.0 && suv.x < 1.0 && suv.y > 0.0 && suv.y < 1.0) m = texture2D(uStampTex, vec2(suv.x, 1.0 - suv.y)).r;
            // ink texture: pressure falloff and rubber grain
            float grain = 0.55 + 0.45*smoothstep(0.0, 0.3, vnoise(vec3(sq*9.0, 3.0)) * 0.7 + vnoise(vec3(sq*40.0, 5.0)) * 0.45 + 0.02);
            float press = 0.88 + 0.12*smoothstep(3.2, 0.5, length(sq*vec2(0.8, 1.6)));
            m *= grain * press;
            // spatter flung off the die
            float sp = 0.0;
            vec2 cell = floor(sq * 3.0);
            for(int j = 0; j < 4; j++){
              vec2 cc = cell + vec2(float(j - (j/2)*2), float(j/2));
              float hh = hash12(cc + 11.0);
              vec2 cp = (cc + vec2(hash12(cc + 3.0), hash12(cc + 7.0))) / 3.0;
              float r0 = 0.02 + 0.06*hh*hh;
              float far = smoothstep(2.0, 3.6, length(cp * vec2(0.85, 2.2)));
              sp += smoothstep(r0, r0*0.6, length(sq - cp)) * step(0.55, hh) * far * smoothstep(5.0, 3.0, length(cp));
            }
            float inkR = clamp(m + sp, 0.0, 1.0) * uStamp;
            vec3 red = vec3(0.78, 0.035, 0.025);
            col = mix(col, red * (uKeyCol * 0.2 * (0.4 + 0.6*wrap) + vec3(0.03)) + studio(R) * F * 0.6, inkR);
          }
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
  update(p: Partial<TicketParams>) {
    const u = this.mat.uniforms;
    if (p.feed !== undefined) u.uFeed.value = p.feed;
    if (p.curl !== undefined) u.uCurl.value = p.curl;
    if (p.mode !== undefined) u.uFlat.value = p.mode === 'flat' ? 1 : 0;
    if (p.circles) for (let i = 0; i < 5; i++) u.uCirc.value[i] = p.circles[i] ?? 0;
    if (p.circAmt !== undefined) u.uCircAmt.value = p.circAmt;
    if (p.sheen !== undefined) u.uSheen.value = p.sheen;
    if (p.sheenAmt !== undefined) u.uSheenAmt.value = p.sheenAmt;
    if (p.stamp !== undefined) u.uStamp.value = p.stamp;
    if (p.stampUV) u.uStampUV.value.copy(p.stampUV);
    if (p.stampRot !== undefined) u.uStampRot.value = p.stampRot;
    if (p.jolt !== undefined) u.uJolt.value = p.jolt;
    if (p.time !== undefined) u.uTime.value = p.time;
    if (p.head !== undefined) u.uHead.value = p.head;
  }
  /** world point of a texture position (tp.x 0..1 across, tp.y 0..1 down from the leading edge) in feed mode */
  feedPoint(tx: number, ty: number, feed: number, curl: number) {
    const s = feed - ty * TICKET.l;
    const th = Math.max(s, 0) / curl;
    const p = V3((tx - 0.5) * TICKET.w, curl * Math.sin(th), curl * (1 - Math.cos(th)));
    return p.add(this.slot).applyMatrix4(this.mesh.matrixWorld);
  }
  flatPoint(tx: number, ty: number) {
    return V3((tx - 0.5) * TICKET.w, 0, (ty - 0.5) * TICKET.l).add(this.slot).applyMatrix4(this.mesh.matrixWorld);
  }
}

/* ------------------------------------------------------------------ engraved obsidian props */
const PROP_VERT = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec3 vO;
void main(){
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = M * instanceMatrix;
  #endif
  vec4 w = M * vec4(position, 1.0);
  vW = w.xyz; vO = position; vN = normalize(mat3(M) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export function propMaterial(o: { freq?: number; metal?: number; base?: THREE.ColorRepresentation; emissive?: THREE.ColorRepresentation; emit?: number; axis?: THREE.Vector3; warp?: number } = {}, L?: StudioLights) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...lightUniforms(L),
      uFreq: { value: o.freq ?? 30 },
      uMetal: { value: o.metal ?? 0 },
      uBase: { value: new THREE.Color(o.base ?? 0x0a0c10) },
      uEmit: { value: new THREE.Color(o.emissive ?? 0x000000).multiplyScalar(o.emit ?? 0) },
      uAxis: { value: (o.axis ?? V3(0, 1, 0)).clone().normalize() },
      uWarp: { value: o.warp ?? 0.3 },
    },
    vertexShader: PROP_VERT,
    fragmentShader: /* glsl */ `
      uniform float uFreq, uMetal, uWarp; uniform vec3 uBase, uEmit, uAxis;
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      ${NOISE}
      ${STUDIO_GLSL}
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        float dif = clamp(dot(n, uKeyDir), 0.0, 1.0);
        // engraving along an axis, thick in the light, gone in shadow
        float f = dot(vO, uAxis) * uFreq + uWarp*vnoise(vO*4.0);
        float w = mix(0.03, 0.5, dif*dif);
        float L = 1.0 - smoothstep(w*0.5 - fwidth(f)*1.2, w*0.5 + fwidth(f)*1.2, abs(fract(f) - 0.5));
        vec3 bone = vec3(0.93, 0.89, 0.82);
        vec3 col = mix(uBase, bone * (0.02 + 0.28*dif) * uKeyCol.r * 0.25, L * (1.0 - uMetal*0.5));
        float F = mix(0.04, 0.6, uMetal) + (1.0 - mix(0.04, 0.6, uMetal)) * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
        col += studio(reflect(-v, n)) * F * mix(0.5, 0.9, uMetal);
        col += uRimCol * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0) * 0.15 * (0.4 + L);
        col += uEmit;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

export class Terminal {
  readonly group = new THREE.Group();
  readonly head: THREE.Mesh;
  /** the slot (local): paper rises from here */
  readonly slot = V3(0, 3.0, 0.4);
  constructor(L?: StudioLights) {
    const body = new THREE.Mesh(new RoundedBoxGeometry(9.6, 6, 8.5, 6, 0.9), propMaterial({ freq: 16, axis: V3(0, 1, 0), warp: 0 }, L));
    body.position.set(0, 0, -0.6);
    this.group.add(body);
    // top deck plate and the slot lips
    const deck = new THREE.Mesh(new RoundedBoxGeometry(8.6, 0.35, 7.4, 3, 0.15), propMaterial({ freq: 22, metal: 0.8, base: 0x15171c, axis: V3(1, 0, 0) }, L));
    deck.position.set(0, 3.05, -0.6);
    this.group.add(deck);
    for (const s of [-1, 1]) {
      const lip = new THREE.Mesh(new RoundedBoxGeometry(6.6, 0.5, 0.45, 3, 0.18), propMaterial({ metal: 1, base: 0x202228, freq: 40, axis: V3(1, 0, 0) }, L));
      lip.position.set(0, 3.3, 0.4 + s * 0.36);
      this.group.add(lip);
    }
    // the print head glows in the slot
    this.head = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.06, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 0.8, 2.6) }));
    this.head.position.set(0, 3.35, 0.4);
    this.group.add(this.head);
    // a status lamp and a front window
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.0, 3.0) }));
    lamp.position.set(3.6, 1.8, 3.7);
    this.group.add(lamp);
    const win = new THREE.Mesh(new RoundedBoxGeometry(5.5, 1.6, 0.2, 3, 0.1), propMaterial({ metal: 0.9, base: 0x050608, freq: 0 }, L));
    win.position.set(-0.6, 0.6, 3.7);
    this.group.add(win);
  }
  setHead(a: number) {
    (this.head.material as THREE.MeshBasicMaterial).color.setRGB(0.4, 0.8, 2.6).multiplyScalar(0.15 + a);
  }
}

/* ------------------------------------------------------------------ the drum */
export const DRUM_R = 10;
export const BALL_R = 0.95;
export const N_BALLS = 69;
/** the clear gap the balls keep from each other, and how many relaxation passes keep it (Drum.pose) */
const BALL_GAP = 0.03;
const BALL_RELAX = 8;

function questionAtlas(mark = BALL_MARK) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, 256, 256);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 236px "Big Shoulders Display"';
  c.fillText(mark, 128, 138);
  return tex(cv);
}

export class Drum {
  readonly group = new THREE.Group();
  readonly balls: THREE.InstancedMesh;
  readonly glass: THREE.Mesh;
  readonly glassMat: THREE.ShaderMaterial;
  readonly ballMat: THREE.ShaderMaterial;
  /** mark: printed on every ball (optional) */
  constructor(L?: StudioLights, mark = BALL_MARK) {
    this.ballMat = new THREE.ShaderMaterial({
      uniforms: { ...lightUniforms(L), uQ: { value: questionAtlas(mark) }, uFlash: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec3 vW; varying vec3 vN; varying vec3 vL;
        void main(){
          mat4 M = modelMatrix * instanceMatrix;
          vec4 w = M * vec4(position, 1.0);
          vW = w.xyz; vL = position; vN = normalize(mat3(M) * normal);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uQ; uniform float uFlash;
        varying vec3 vW; varying vec3 vN; varying vec3 vL;
        ${STUDIO_GLSL}
        void main(){
          vec3 n = normalize(vN);
          vec3 v = normalize(cameraPosition - vW);
          vec3 l = normalize(vL);
          // two printed discs (front and back), each with a "?"
          float side = l.z > 0.0 ? 1.0 : -1.0;
          vec2 q = vec2(l.x * side, l.y) / 0.8;
          float rq = length(q);
          float disc = smoothstep(1.0, 0.97, rq);
          float ring = smoothstep(0.045, 0.0, abs(rq - 0.93)) * step(0.0, l.z * side);
          float glyph = texture2D(uQ, q*0.5 + 0.5).r * step(rq, 1.0);
          float ink = max(glyph * disc, ring);
          vec3 bone = vec3(0.92, 0.9, 0.86);
          float dif = clamp(dot(n, uKeyDir), 0.0, 1.0);
          float wrap = clamp(dot(n, uKeyDir)*0.5 + 0.5, 0.0, 1.0);
          vec3 alb = mix(bone, vec3(0.02, 0.025, 0.04), ink);
          vec3 col = alb * (uKeyCol * 0.2 * (0.15 + 0.85*wrap*wrap) + vec3(0.012));
          // engraved latitude lines in the shadowed side (house style)
          float f = l.y * 26.0;
          float Lw = (1.0 - smoothstep(0.08, 0.14, abs(fract(f) - 0.5))) * (1.0 - smoothstep(0.15, 0.4, fwidth(f))) * (1.0 - disc);
          col += bone * 0.02 * Lw * (1.0 - wrap);
          float F = 0.06 + 0.94*pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
          col += studio(reflect(-v, n)) * F * 1.6 * (1.0 - 0.6*ink);
          col += uRimCol * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0) * 0.25;
          col += bone * uFlash;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.balls = new THREE.InstancedMesh(new THREE.SphereGeometry(BALL_R, 32, 20), this.ballMat, N_BALLS);
    this.balls.frustumCulled = false;
    this.group.add(this.balls);
    // the glass: thin, additive reflections + a darkening edge
    this.glassMat = new THREE.ShaderMaterial({
      uniforms: lightUniforms(L),
      vertexShader: PROP_VERT,
      fragmentShader: /* glsl */ `
        varying vec3 vW; varying vec3 vN; varying vec3 vO;
        ${STUDIO_GLSL}
        void main(){
          vec3 n = normalize(vN);
          vec3 v = normalize(cameraPosition - vW);
          float c = abs(dot(n, v));
          float bf = gl_FrontFacing ? 1.0 : 0.06;
          if(!gl_FrontFacing) n = -n;
          float F = 0.04 + 0.96*pow(1.0 - c, 5.0);
          vec3 R = reflect(-v, n);
          // a faint window plus a small round hot spot (a big flat softbox square reads as a stray card)
          vec3 col = (studioK(R, 2.6) * 0.3 + uKeyCol * pow(max(dot(R, uKeyDir), 0.0), 600.0) * 3.0 + uRimCol * pow(max(dot(R, uRimDir), 0.0), 40.0) * 0.4) * F * 2.2 * bf;
          // the glass edge: a bright rim where it turns away
          col += vec3(0.5, 0.6, 0.8) * pow(1.0 - c, 6.0) * 0.12;
          gl_FragColor = vec4(col, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.glass = new THREE.Mesh(new THREE.SphereGeometry(DRUM_R, 96, 64), this.glassMat);
    this.group.add(this.glass);
    // chrome bands, the stand and the exit tube
    const chrome = propMaterial({ metal: 1, base: 0x1a1c22, freq: 50, axis: V3(0, 1, 0) }, L);
    const band = new THREE.Mesh(new THREE.TorusGeometry(DRUM_R + 0.15, 0.32, 16, 160), chrome);
    band.rotation.x = Math.PI / 2;
    this.group.add(band);
    const band2 = new THREE.Mesh(new THREE.TorusGeometry(DRUM_R + 0.12, 0.22, 16, 160), chrome);
    this.group.add(band2);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 4.5, 6, 64, 1), propMaterial({ freq: 6 }, L));
    stand.position.y = -DRUM_R - 2.6;
    this.group.add(stand);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 5, 48, 1, true), this.glassMat);
    tube.position.y = DRUM_R + 2.2;
    this.group.add(tube);
    const cap = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.18, 12, 48), chrome);
    cap.rotation.x = Math.PI / 2;
    cap.position.y = DRUM_R + 0.1;
    this.group.add(cap);
  }

  /**
   * pose every ball at time t (deterministic air-mix hops inside the sphere).
   * `speed` is a constant for the shot (it scales the phase, which is t-proportional);
   * `energy` may vary over time: it only scales the lift of each hop, never the phase.
   */
  pose(t: number, energy = 1, speed = 0.5, camLocal?: THREE.Vector3) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const Rin = DRUM_R - BALL_R - 0.05;
    const ps: THREE.Vector3[] = [];
    const fs: number[] = [];
    const ks: number[] = [];
    for (let i = 0; i < N_BALLS; i++) {
      const low = i % 3 === 0; // a third bounce low in the bowl, the rest fly
      const dur = (low ? 0.22 + 0.2 * h1(i + 4.1) : 0.38 + 0.35 * h1(i + 2.7)) / speed;
      const tt = t / dur + h1(i + 9.3) * 7;
      const k = Math.floor(tt);
      const f = tt - k;
      const pt = (kk: number) => {
        const a = h1(i * 13.1 + kk * 1.7) * Math.PI * 2;
        const yy = low ? -0.55 - 0.45 * h1(i * 7.3 + kk * 2.9) : (h1(i * 7.3 + kk * 2.9) * 2 - 1) * 0.92;
        const rr = Math.sqrt(1 - yy * yy);
        return V3(Math.cos(a) * rr, yy, Math.sin(a) * rr).multiplyScalar(Rin);
      };
      const A = pt(k);
      const B = pt(k + 1);
      const p = A.clone().lerp(B, f);
      // gravity sags each hop; air lifts the flyers
      p.y += (low ? 2.2 : 3.5 * energy) * 4 * f * (1 - f);
      if (p.length() > Rin) p.setLength(Rin);
      ps.push(p);
      fs.push(f);
      ks.push(k);
    }
    // the balls knock each other aside: each hop is its own path, and they used to fly through one another. A few
    // relaxation passes on this instant's positions (no state: any frame poses the same; a push grows from zero, so the
    // motion stays continuous)
    const D = 2 * BALL_R + BALL_GAP;
    for (let it = 0; it < BALL_RELAX; it++) {
      for (let a = 0; a < N_BALLS; a++) {
        const pa = ps[a];
        for (let b = a + 1; b < N_BALLS; b++) {
          const pb = ps[b];
          const dx = pb.x - pa.x;
          const dy = pb.y - pa.y;
          const dz = pb.z - pa.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= D * D || d2 < 1e-8) continue;
          const d = Math.sqrt(d2);
          const push = (0.5 * (D - d)) / d;
          pa.x -= dx * push;
          pa.y -= dy * push;
          pa.z -= dz * push;
          pb.x += dx * push;
          pb.y += dy * push;
          pb.z += dz * push;
        }
      }
      for (const p of ps) if (p.length() > Rin) p.setLength(Rin);
    }
    for (let i = 0; i < N_BALLS; i++) {
      const p = ps[i];
      const f = fs[i];
      const k = ks[i];
      if (camLocal) {
        // every ball turns its "?" toward you (with a tumble wobble): 69 balls, all saying "?"
        const look = camLocal.clone().sub(p).normalize();
        q.setFromUnitVectors(V3(0, 0, 1), look);
        const ax = V3(h1(i + 31) - 0.5, h1(i + 37) - 0.5, h1(i + 41) - 0.5).normalize();
        const wob = 0.5 * Math.sin(t * (1.3 + h1(i + 5)) + i) + 0.35 * (f - 0.5) * (h1(i + 7) > 0.5 ? 1 : -1);
        q.multiply(new THREE.Quaternion().setFromAxisAngle(ax, wob));
      } else q.setFromEuler(new THREE.Euler(f * 1.6 * (h1(i + 1) - 0.5) + k * 1.3, f * 1.2 * (h1(i + 2) - 0.5) + k * 2.1, k * 0.7 + h1(i) * 6));
      m.compose(p, q, V3(1, 1, 1));
      this.balls.setMatrixAt(i, m);
    }
    this.balls.instanceMatrix.needsUpdate = true;
  }
}

/* ------------------------------------------------------------------ the stamp */
/** smooth lacquer / bakelite / rubber: diffuse key, clear-coat studio reflections, no engraving */
export function lacquerMaterial(o: { base: THREE.ColorRepresentation; gloss?: number; grain?: number; sheen?: number }, L?: StudioLights) {
  return new THREE.ShaderMaterial({
    uniforms: { ...lightUniforms(L), uBase: { value: new THREE.Color(o.base) }, uGloss: { value: o.gloss ?? 1 }, uGrain: { value: o.grain ?? 0 }, uSheen: { value: o.sheen ?? 0.15 } },
    vertexShader: PROP_VERT,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase; uniform float uGloss, uGrain, uSheen;
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      ${NOISE}
      ${STUDIO_GLSL}
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        float ndv = clamp(dot(n, v), 0.0, 1.0);
        float dif = clamp(dot(n, uKeyDir), 0.0, 1.0);
        float wrap = clamp(dot(n, uKeyDir)*0.5 + 0.5, 0.0, 1.0);
        // wood grain as a soft streaked tone (never lines, so it can't alias)
        float gr = vnoise(vO*vec3(0.5, 7.0, 0.5) + vnoise(vO*1.3)*1.5);
        vec3 base = uBase * mix(1.0, 0.7 + 0.6*gr, uGrain);
        vec3 col = base * (uKeyCol * 0.17 * (0.12 + 0.88*dif) + vec3(0.012)) + base * 0.04 * wrap;
        float F = 0.04 + 0.96*pow(1.0 - ndv, 5.0);
        col += studio(reflect(-v, n)) * F * uGloss;
        vec3 h = normalize(uKeyDir + v);
        col += uKeyCol * pow(clamp(dot(n, h), 0.0, 1.0), 140.0) * 0.5 * uGloss;
        col += uKeyCol * pow(clamp(dot(n, h), 0.0, 1.0), 12.0) * 0.015 * uSheen;
        col += uRimCol * pow(1.0 - ndv, 4.0) * 0.07;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

export class Stamp {
  readonly group = new THREE.Group();
  /** text: the die's words, also printed on the block's label (optional) */
  constructor(L?: StudioLights, text = STAMP_TEXT) {
    // a turned black bakelite knob: ball top, slim neck, flared foot (a smooth spline profile)
    const ctrl: [number, number][] = [
      [0.0, 9.0], [0.85, 8.9], [1.45, 8.47], [1.7, 7.82], [1.52, 7.08], [0.98, 6.4], [0.62, 5.7], [0.56, 4.9],
      [0.72, 4.2], [1.1, 3.6], [1.36, 3.2], [1.42, 3.02], [1.2, 2.98],
    ];
    const curve = new THREE.CatmullRomCurve3(ctrl.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
    // lathe profiles must run bottom -> top for outward normals (top -> bottom renders inside-out)
    const pts = curve.getPoints(110).map((p) => new THREE.Vector2(Math.max(0.0001, p.x), p.y)).reverse();
    pts[pts.length - 1].x = 0.0001;
    const knob = new THREE.Mesh(new THREE.LatheGeometry(pts, 128), lacquerMaterial({ base: 0x060607, gloss: 0.8 }, L));
    this.group.add(knob);
    // a brass ferrule where the knob meets the block
    const brass = lacquerMaterial({ base: 0x6b4a1e, gloss: 1.4, sheen: 0.6 }, L);
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.58, 0.26, 96, 1), brass);
    ferrule.position.y = 3.06;
    this.group.add(ferrule);
    // the block: dark lacquered wood
    const block = new THREE.Mesh(new RoundedBoxGeometry(6.2, 2.0, 2.9, 6, 0.28), lacquerMaterial({ base: 0x2a160b, gloss: 0.45, grain: 1 }, L));
    block.position.y = 2.0;
    this.group.add(block);
    // grey foam mount and the red rubber die (visible proud of the block)
    const mount = new THREE.Mesh(new RoundedBoxGeometry(5.9, 0.3, 2.6, 2, 0.08), lacquerMaterial({ base: 0x1a1a1c, gloss: 0.15 }, L));
    mount.position.y = 0.88;
    this.group.add(mount);
    const rubber = new THREE.Mesh(new RoundedBoxGeometry(5.7, 0.7, 2.45, 3, 0.1), lacquerMaterial({ base: 0xa8120c, gloss: 0.35, sheen: 1 }, L));
    rubber.position.y = 0.38;
    this.group.add(rubber);
    // the label on top: what this stamp says (in red, like the ink)
    const lab = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 1.72),
      new THREE.MeshBasicMaterial({ map: tex(drawStamp(text)), color: new THREE.Color(0.55, 0.06, 0.04), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    // on the block's front face, so we can read what it's about to say
    lab.position.set(0, 2.0, 1.455);
    lab.scale.set(1.15, 0.95, 1);
    this.group.add(lab);
  }
}
