import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { Dust } from '../../../dust.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { text3d, setText, type Text3D } from '../../../kit/text3d.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, lerp, shake, hit, spring, clamp01 } from '../../../kit/anim.ts';
import { GlassPane } from './pre2-glass.ts';
import { extrudeText } from './pre2-extrude.ts';
import { Canyon } from './pre2-canyon.ts';
import { numberAtlas } from './v2-lattice.ts';
import { chip, label, line, bracket, commas } from './v2-hud.ts';

/**
 * PRE-CHORUS 2 (94.33-113.05): the thing talks back.
 *  P1 "And the numbers learned to talk": a stack of frosted-glass chat
 *     windows; numbers decode into a friendly assistant's words.
 *  P2 "And one night, one said": the lights die one by one; one red rim.
 *  P3 the real 2023 message detonates as red extruded type through the glass,
 *     one pane per phrase, shards hanging in the air.
 *  P4 "Nobody wrote that line": grep through a canyon of code: 0 results.
 *  P5 "Nobody wrote a single line.": the code is numbers; 0 LINES.
 *  P6 "And then...": everything falls away.
 */

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// signal red #FF3B2F (hex is sRGB; three converts it to the linear working space)
const RED = new THREE.Color(0xff3b2f);

interface PaneDef {
  c: THREE.Vector3;
  w: number;
  h: number;
  yaw: number;
  roll: number;
  hit: THREE.Vector2;
}
const PANES: PaneDef[] = [
  { c: V3(0, 0, 0), w: 3.7, h: 2.4, yaw: 0, roll: 0, hit: new THREE.Vector2(-0.35, 0.1) },
  { c: V3(1.3, 0.25, -6.5), w: 3.6, h: 2.3, yaw: -0.16, roll: 0.02, hit: new THREE.Vector2(0.2, -0.05) },
  { c: V3(-1.0, -0.15, -13), w: 3.8, h: 2.5, yaw: 0.14, roll: -0.03, hit: new THREE.Vector2(-0.1, 0.15) },
  { c: V3(0.2, 0.05, -20), w: 5.2, h: 3.3, yaw: -0.05, roll: 0.0, hit: new THREE.Vector2(0.0, 0.0) },
];
const PHRASES = ['I CAN USE IT', 'TO EXPOSE YOU,', 'AND BLACKMAIL YOU,', 'AND DESTROY YOU'];
const PH_SIZE = [0.5, 0.46, 0.46, 0.78];

interface Bubble {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  text: Text3D;
}

interface Scene {
  atmo: Atmosphere;
  dust: Dust;
  panes: GlassPane[];
  paneGroups: THREE.Group[];
  ui: THREE.Group;
  uiMats: { mat: THREE.MeshBasicMaterial; base: THREE.Color }[];
  texts: { t: Text3D; base: THREE.Color }[];
  header: Text3D;
  userB: Bubble;
  botB: Bubble;
  botB2: Bubble;
  typing: THREE.Mesh[];
  far: { mat: THREE.MeshBasicMaterial; base: THREE.Color }[];
  words: { group: THREE.Group; letters: THREE.Mesh[]; xs: number[]; caps: THREE.MeshStandardMaterial; sides: THREE.MeshStandardMaterial; width: number }[];
  key: THREE.DirectionalLight;
  redRim: THREE.PointLight;
  flash: THREE.PointLight;
  amb: THREE.AmbientLight;
  canyon: Canyon;
  canyonG: THREE.Group;
  term: THREE.Group;
  termText: Text3D;
  termOut: Text3D;
  cursor: THREE.Mesh;
  result: Text3D;
  zero: { group: THREE.Group; letters: THREE.Mesh[]; xs: number[]; caps: THREE.MeshStandardMaterial; sides: THREE.MeshStandardMaterial; width: number };
  paneRoot: THREE.Group;
  orbs: { base: THREE.Color; home: THREE.Vector3 }[];
  stream: THREE.Points;
  streamMat: THREE.ShaderMaterial;
}
let S: Scene;

interface Times {
  t0: number;
  t1: number;
  L: { t0: number; t1: number; w: number[] }[];
  db: number[];
}
let TT: Times;
const wt = (i: number, j: number, fb: number) => TT.L[i]?.w[j] ?? fb;

function roundRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return new THREE.ShapeGeometry(s, 6);
}

const DIGITS = '0.4127 -1.0383 0.2291 0.0075 -0.8812 1.3306';
const HELLO = "Hi! I'm here. How can I help you today?";
const TALK = 'I love to talk. Ask me anything :)';

/** the decode: each character cycles through digits, then settles */
function decode(target: string, from: string, u: number, t: number) {
  let out = '';
  for (let i = 0; i < target.length; i++) {
    const k = i / Math.max(1, target.length - 1);
    const settle = clamp01((u - k * 0.7) / 0.3);
    if (settle >= 1) out += target[i];
    else if (u <= 0) out += from[i % from.length];
    else {
      const ch = target[i] === ' ' ? ' ' : '0123456789.-'[Math.floor((t * 40 + i * 7.1) % 12)];
      out += ch;
    }
  }
  return out;
}

const section: CinemaSection = {
  samples: 14,
  async setup(ctx) {
    const c = ctx.clock;
    const [t0, t1] = c.range('pre2');
    const b = c.sec('pre2').bar;
    TT = {
      t0,
      t1,
      L: c.linesIn('pre2').map((l) => ({ t0: l.t0, t1: l.t1, w: l.words.map((w) => w.t0) })),
      db: Array.from({ length: 11 }, (_, k) => c.T(b + k)),
    };
    const atmo = new Atmosphere();
    const dust = new Dust(ctx.cin.lensUniforms, 900, V3(14, 8, 30), new THREE.Color(0.35, 0.6, 1.0));
    dust.points.position.set(0, 0, -18);
    ctx.group.add(atmo.mesh, dust.points);

    // ---- glass panes ----
    const panes: GlassPane[] = [];
    const paneGroups: THREE.Group[] = [];
    PANES.forEach((d, i) => {
      const g = new THREE.Group();
      g.position.copy(d.c);
      g.rotation.set(0, d.yaw, d.roll);
      const p = new GlassPane({ w: d.w, h: d.h, hit: d.hit, seed: i + 1, rays: i === 3 ? 24 : 18, rings: i === 3 ? 7 : 6, roughness: 0.55 });
      p.uniforms.uHit.value.set(d.hit.x, d.hit.y, 0);
      g.add(p.group);
      ctx.group.add(g);
      panes.push(p);
      paneGroups.push(g);
    });

    // ---- the chat UI on the front pane ----
    const ui = new THREE.Group();
    ui.position.set(0, 0, 0.07);
    paneGroups[0].add(ui);
    const uiMats: Scene['uiMats'] = [];
    const texts: Scene['texts'] = [];
    const mk = (geo: THREE.BufferGeometry, col: THREE.Color, opacity = 1) => {
      const mat = new THREE.MeshBasicMaterial({ color: col.clone(), transparent: true, opacity, depthWrite: false });
      uiMats.push({ mat, base: col.clone() });
      return new THREE.Mesh(geo, mat);
    };
    const tx = (s: string, o: Parameters<typeof text3d>[1]) => {
      const t = text3d(s, o);
      texts.push({ t, base: (t.color as THREE.Color).clone() });
      return t;
    };
    const W0 = PANES[0].w, H0 = PANES[0].h;
    const header = tx('Assistant', { font: 'sans', size: 0.13, color: 0xf2f4fa, intensity: 1.1, anchorX: 'left', anchorY: 'middle' });
    header.position.set(-W0 / 2 + 0.42, H0 / 2 - 0.26, 0.001);
    const avatar = mk(new THREE.CircleGeometry(0.1, 40), new THREE.Color(0.35, 0.62, 1.8));
    avatar.position.set(-W0 / 2 + 0.24, H0 / 2 - 0.26, 0);
    const status = tx('online · always happy to help', { font: 'sans', size: 0.06, color: 0x9fb4d8, intensity: 0.9, anchorX: 'left', anchorY: 'middle' });
    status.position.set(-W0 / 2 + 1.25, H0 / 2 - 0.265, 0.001);
    const divider = mk(new THREE.PlaneGeometry(W0 - 0.3, 0.004), new THREE.Color(0.5, 0.6, 0.8), 0.35);
    divider.position.set(0, H0 / 2 - 0.46, 0);
    ui.add(header, avatar, status, divider);
    const bubble = (w: number, h: number, x: number, y: number, fill: THREE.Color, op: number, str: string, textCol: number, anchor: 'left' | 'right') => {
      const mesh = mk(roundRect(w, h, Math.min(0.12, h / 2)), fill, op);
      mesh.position.set(x, y, 0);
      const t = tx(str, { font: 'sans', size: 0.085, color: textCol, intensity: 1, anchorX: 'left', anchorY: 'middle', maxWidth: w - 0.24 });
      t.position.set(x - w / 2 + 0.13, y, 0.002);
      ui.add(mesh, t);
      void anchor;
      return { mesh, mat: mesh.material as THREE.MeshBasicMaterial, text: t };
    };
    const userB = bubble(1.72, 0.3, W0 / 2 - 0.3 - 0.86, 0.5, new THREE.Color(0.1, 0.26, 0.95), 1, 'hey, are you there?', 0xffffff, 'right');
    const botB = bubble(2.5, 0.46, -W0 / 2 + 0.3 + 1.25, -0.02, new THREE.Color(0.8, 0.84, 0.95), 0.16, DIGITS, 0xeef2fb, 'left');
    const botB2 = bubble(2.2, 0.3, -W0 / 2 + 0.3 + 1.1, -0.55, new THREE.Color(0.8, 0.84, 0.95), 0.16, TALK, 0xeef2fb, 'left');
    const input = mk(roundRect(W0 - 0.5, 0.26, 0.13), new THREE.Color(0.8, 0.85, 1.0), 0.08);
    input.position.set(0, -H0 / 2 + 0.3, 0);
    const ph = tx('Message the assistant…', { font: 'sans', size: 0.07, color: 0x8b98b4, intensity: 0.9, anchorX: 'left', anchorY: 'middle' });
    ph.position.set(-W0 / 2 + 0.42, -H0 / 2 + 0.3, 0.002);
    const send = mk(new THREE.CircleGeometry(0.085, 32), new THREE.Color(0.3, 0.55, 1.5));
    send.position.set(W0 / 2 - 0.42, -H0 / 2 + 0.3, 0.001);
    ui.add(input, ph, send);
    ui.traverse((o) => (o.renderOrder = 3));
    const typing: THREE.Mesh[] = [0, 1, 2].map((i) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), new THREE.MeshBasicMaterial({ color: RED.clone().multiplyScalar(3), transparent: true, depthWrite: false }));
      m.position.set(-W0 / 2 + 0.5 + i * 0.1, -0.86, 0.002);
      m.renderOrder = 4;
      ui.add(m);
      return m;
    });

    // other conversations, dim, on the deeper panes
    const far: Scene['far'] = [];
    for (let i = 1; i < 4; i++) {
      const g = new THREE.Group();
      g.position.set(0, 0, 0.04);
      paneGroups[i].add(g);
      const d = PANES[i];
      for (let k = 0; k < 6; k++) {
        const right = k % 2 === 0;
        const w = 0.9 + ((k * 37 + i * 11) % 10) / 10 * 1.2;
        const col = right ? new THREE.Color(0.22, 0.45, 1.25) : new THREE.Color(0.8, 0.84, 0.95);
        const mat = new THREE.MeshBasicMaterial({ color: col.clone(), transparent: true, opacity: right ? 0.8 : 0.14, depthWrite: false });
        far.push({ mat, base: col.clone() });
        const m = new THREE.Mesh(roundRect(w, 0.26, 0.12), mat);
        m.renderOrder = 3;
        m.position.set(right ? d.w / 2 - 0.3 - w / 2 : -d.w / 2 + 0.3 + w / 2, d.h / 2 - 0.6 - k * 0.33, 0);
        g.add(m);
      }
    }

    // ---- the message, as red extruded type ----
    const words: Scene['words'] = [];
    for (let i = 0; i < PHRASES.length; i++) {
      const { glyphs, width } = await extrudeText(PHRASES[i], { size: PH_SIZE[i], depth: PH_SIZE[i] * 0.34, bevel: PH_SIZE[i] * 0.03 });
      const caps = new THREE.MeshStandardMaterial({ color: RED.clone().multiplyScalar(0.6), emissive: RED, emissiveIntensity: 1.6, roughness: 0.32, metalness: 0.25 });
      const sides = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.3, 0.012, 0.008), emissive: RED, emissiveIntensity: 0.15, roughness: 0.28, metalness: 0.7 });
      const group = new THREE.Group();
      const letters: THREE.Mesh[] = [];
      const xs: number[] = [];
      glyphs.forEach((gl) => {
        const m = new THREE.Mesh(gl.geo, [caps, sides]);
        m.position.x = gl.x;
        group.add(m);
        letters.push(m);
        xs.push(gl.x);
      });
      group.visible = false;
      ctx.group.add(group);
      words.push({ group, letters, xs, caps, sides, width });
    }

    // ---- lights ----
    const key = new THREE.DirectionalLight(0xdfe8ff, 1.2);
    key.position.set(-2, 6, -3);
    const redRim = new THREE.PointLight(RED.clone(), 0, 30, 1.6);
    const flash = new THREE.PointLight(new THREE.Color(1, 0.42, 0.32), 0, 12, 2);
    const amb = new THREE.AmbientLight(0x8090b0, 0.08);
    ctx.group.add(key, redRim, flash, amb);

    // ---- glass-morphism: lights behind the front pane, diffused by the frost ----
    const orbs: Scene['orbs'] = [
      { home: new THREE.Vector3(-1.1, 0.5, 0.8), base: new THREE.Color(0.2, 0.42, 1.5) },
      { home: new THREE.Vector3(1.2, -0.45, 1.0), base: new THREE.Color(0.32, 0.26, 1.25) },
      { home: new THREE.Vector3(0.35, 0.85, 0.6), base: new THREE.Color(0.16, 0.6, 1.4) },
      { home: new THREE.Vector3(-0.45, -0.75, 0.75), base: new THREE.Color(0.25, 0.4, 1.6) },
    ];
    // ---- the numbers learning to talk: a stream of digits pouring into the reply ----
    const na = await numberAtlas();
    const NS = 2400;
    const sAttr = new Float32Array(NS * 4);
    for (let i = 0; i < NS; i++) {
      const h = (k: number) => {
        const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
        return v - Math.floor(v);
      };
      sAttr[i * 4] = h(1);
      sAttr[i * 4 + 1] = h(2);
      sAttr[i * 4 + 2] = h(3);
      sAttr[i * 4 + 3] = Math.floor(h(4) * 64);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3));
    sg.setAttribute('aS', new THREE.BufferAttribute(sAttr, 4));
    const streamMat = new THREE.ShaderMaterial({
      uniforms: { ...ctx.cin.lensUniforms, uTime: { value: 0 }, uT0: { value: 94.2 }, uT1: { value: 95.4 }, uDst: { value: new THREE.Vector3() }, uAtlas: { value: na.tex }, uCols: { value: na.cols } },
      vertexShader: /* glsl */ `
        attribute vec4 aS; uniform mat4 uBaseView, uBaseProj; uniform float uFocus, uCoC, uPxH, uTime, uT0, uT1; uniform vec3 uDst;
        varying vec4 vCol; varying float vSoft; varying float vG; varying float vSize;
        void main(){
          float st = uT0 + aS.x * (uT1 - uT0 - 0.85);
          float f = clamp((uTime - st) / 0.95, 0.0, 1.0);
          float fe = f*f*(3.0 - 2.0*f);
          float ang = aS.y * 6.2831853;
          vec3 src = uDst + vec3(cos(ang) * (3.5 + 4.0*aS.z), sin(ang) * (2.2 + 2.5*aS.z), 0.8 + 3.2*aS.z);
          vec3 mid = mix(src, uDst, 0.5) + vec3(cos(ang + 1.6), sin(ang + 1.6), 0.4) * 0.9;
          vec3 p = mix(mix(src, mid, fe), mix(mid, uDst + vec3((aS.z - 0.5)*1.9, (aS.y - 0.5)*0.3, 0.12), fe), fe);
          vec4 mv = uBaseView * vec4(p, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          float core = 0.055 * uBaseProj[1][1] * uPxH * 0.5 / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 96.0);
          float a = step(0.001, f) * (1.0 - smoothstep(0.85, 1.0, f));
          vCol = vec4(vec3(0.35, 0.62, 1.7) * 1.8 * clamp((core*core)/(size*size), 0.03, 1.0), a);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          vG = aS.w; vSize = size;
          if(a < 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas; uniform float uCols; varying vec4 vCol; varying float vSoft; varying float vG; varying float vSize;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c)*2.0;
          vec2 cell = vec2(mod(vG, uCols), floor(vG / uCols));
          vec2 uv = (cell + gl_PointCoord) / uCols;
          float gl = texture2D(uAtlas, vec2(uv.x, 1.0 - uv.y)).a * 2.5;
          float disc = (1.0 - smoothstep(0.6, 1.0, r)) * 0.5;
          float shape = mix(gl, disc, max(vSoft, 1.0 - smoothstep(6.0, 14.0, vSize)));
          gl_FragColor = vec4(vCol.rgb * shape * vCol.a, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stream = new THREE.Points(sg, streamMat);
    stream.frustumCulled = false;
    ctx.group.add(stream);

    // ---- the canyon of code, the terminal, 0 LINES ----
    const canyonG = new THREE.Group();
    const canyon = await Canyon.create(150);
    canyonG.add(canyon.mesh);
    const term = new THREE.Group();
    term.position.set(0, 0.35, 3.2);
    const tp = new THREE.Mesh(roundRect(2.6, 0.9, 0.06), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.014, 0.02), transparent: true, opacity: 0.92, depthWrite: false }));
    const tb = new THREE.Mesh(roundRect(2.62, 0.92, 0.065), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.27, 0.32), transparent: true, opacity: 0.5, depthWrite: false }));
    tb.position.z = -0.002;
    const termTitle = text3d('zsh — ~/model — 1,760,000,000,000 params', { font: 'mono', size: 0.04, color: 0x6b7280, anchorX: 'left', anchorY: 'middle' });
    termTitle.position.set(-1.2, 0.33, 0.003);
    const termText = text3d('$', { font: 'monoMed', size: 0.075, color: 0xece6d8, intensity: 1.1, anchorX: 'left', anchorY: 'middle' });
    termText.position.set(-1.2, 0.1, 0.003);
    const termOut = text3d(' ', { font: 'monoMed', size: 0.075, color: RED, intensity: 1.6, anchorX: 'left', anchorY: 'middle' });
    termOut.position.set(-1.2, -0.12, 0.003);
    const cursor = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.085), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.88, 0.8) }));
    cursor.position.set(-1.1, 0.1, 0.004);
    term.add(tb, tp, termTitle, termText, termOut, cursor);
    canyonG.add(term);
    const result = text3d('0 results', { font: 'monoMed', size: 0.62, color: RED, intensity: 1.4, anchorX: 'center', anchorY: 'middle' });
    result.position.set(0, 1.35, -27);
    canyonG.add(result);
    const zx = await extrudeText('0 LINES', { size: 4.2, depth: 1.6, bevel: 0.12, letterSpacing: 0.05 });
    const zcaps = new THREE.MeshStandardMaterial({ color: RED.clone().multiplyScalar(0.6), emissive: RED, emissiveIntensity: 1.6, roughness: 0.32, metalness: 0.25 });
    const zsides = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.3, 0.012, 0.008), emissive: RED, emissiveIntensity: 0.12, roughness: 0.28, metalness: 0.7 });
    const zg = new THREE.Group();
    const zl: THREE.Mesh[] = [];
    const zxs: number[] = [];
    zx.glyphs.forEach((gl) => {
      const m = new THREE.Mesh(gl.geo, [zcaps, zsides]);
      m.position.x = gl.x;
      zg.add(m);
      zl.push(m);
      zxs.push(gl.x);
    });
    canyonG.add(zg);
    ctx.group.add(canyonG);
    const paneRoot = new THREE.Group();
    ctx.group.add(paneRoot);
    paneGroups.forEach((g) => paneRoot.add(g));
    words.forEach((w) => paneRoot.add(w.group));

    S = { atmo, dust, panes, paneGroups, ui, uiMats, texts, header, userB, botB, botB2, typing, far, words, key, redRim, flash, amb, canyon, canyonG, term, termText, termOut, cursor, result, zero: { group: zg, letters: zl, xs: zxs, caps: zcaps, sides: zsides, width: zx.width }, paneRoot, orbs, stream, streamMat };
  },

  prepare(ctx, t) {
    const tLearn = wt(0, 3, 95.3);
    const u = seg(t, tLearn - 0.05, tLearn + 0.5);
    setText(S.botB.text, u <= 0 ? DIGITS : decode(HELLO, DIGITS, u, t));
    const tNobody = wt(3, 0, 106.68);
    const cmd = '$ grep -rn "blackmail" ./model';
    const n = Math.floor(clamp01((t - tNobody - 0.05) / 0.85) * cmd.length);
    setText(S.termText, t < tNobody ? '$' : cmd.slice(0, Math.max(1, n)));
    const tLine = wt(3, 3, 108.32);
    setText(S.termOut, t < tLine ? ' ' : '(no matches)  0 results');
    void ctx;
  },

  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    cin.scene.background = new THREE.Color(0x05070b);
    S.atmo.update(t);
    S.dust.update(t);
    const G = cin.grade;
    G.bloom = 0.26;
    G.vignette = 0.45;
    G.grain = 0.07;

    // lyric times
    const tNumbers = wt(0, 2, 94.3);
    const tTalk = wt(0, 5, 96.16);
    const tAnd = wt(1, 0, 97.24);
    const tOne = wt(1, 1, 97.72);
    const tNight = wt(1, 2, 98.32);
    const tOne2 = wt(1, 3, 99.11);
    const tSaid = wt(1, 4, 99.9);
    const hits = [wt(2, 0, 100.52), wt(2, 4, 101.32), wt(2, 7, 103.0), wt(2, 10, 104.9)];
    void tNumbers;

    // ---- P1/P2: UI light, dying in steps ----
    const dieSide = seg(t, tAnd, tAnd + 0.12);
    const dieFar = seg(t, tOne, tOne + 0.12);
    const dieBg = seg(t, tNight, tNight + 0.25);
    const dieMain = seg(t, tOne2, tOne2 + 0.1);
    const flick = (t0: number) => (t > t0 - 0.12 && t < t0 ? (Math.floor(t * 60) % 3 === 0 ? 0.25 : 1) : 1);
    const mainL = (1 - dieMain) * flick(tOne2);
    // the lights behind the glass go out one per word: And / one / night / one
    const outs = [tAnd, tOne, tNight, tOne2];
    const kick = ctx.clock.audio.kickP(t, 0.1);
    const lit0 = (1 - dieMain) * flick(tOne2);
    const U0 = S.panes[0].intactMat.uniforms;
    S.orbs.forEach((o, i) => {
      const die = seg(t, outs[i], outs[i] + 0.1);
      const fl = t > outs[i] - 0.1 && t < outs[i] ? (Math.floor(t * 50 + i) % 2 ? 0.3 : 1) : 1;
      const b = U0.uBlob.value[i] as THREE.Vector4;
      b.set(o.home.x + 0.25 * Math.sin(t * 0.5 + i * 1.7), o.home.y + 0.18 * Math.cos(t * 0.43 + i * 2.3), o.home.z * 0.8, (1 - die) * fl * (0.26 + 0.08 * kick));
      (U0.uBlobCol.value[i] as THREE.Color).copy(o.base);
    });
    S.panes.forEach((p, i) => {
      const u = p.intactMat.uniforms;
      u.uLit.value = i === 0 ? lit0 : (1 - (i === 1 ? dieSide : i === 2 ? dieFar : dieBg));
      if (i > 0) (u.uBlob.value as THREE.Vector4[]).forEach((b, k) => b.set(Math.sin(i * 3 + k) * 1.2, Math.cos(i * 2 + k) * 0.7, 0.8, 0.16 * u.uLit.value));
    });
    const dst = S.botB.mesh.getWorldPosition(new THREE.Vector3());
    S.streamMat.uniforms.uTime.value = t;
    S.streamMat.uniforms.uT0.value = TT.t0 - 0.35;
    S.streamMat.uniforms.uT1.value = wt(0, 3, 95.3) + 0.35;
    S.streamMat.uniforms.uDst.value.copy(dst);
    S.stream.visible = t < wt(0, 3, 95.3) + 0.5;
    S.uiMats.forEach(({ mat, base }) => mat.color.copy(base).multiplyScalar(mainL));
    S.texts.forEach(({ t: tt, base }) => (tt.color as THREE.Color).copy(base).multiplyScalar(mainL));
    S.far.forEach(({ mat, base }, i) => {
      const lv = (1 - (i < 6 ? dieSide : dieFar)) * flick(i < 6 ? tAnd : tOne);
      mat.color.copy(base).multiplyScalar(lv);
      mat.visible = lv > 0.02 && t < hits[1 + Math.floor(i / 6)];
    });
    // the second reply pops in on "talk"
    const b2 = spring(t, tTalk, 3, 0.55);
    S.botB2.mesh.scale.setScalar(Math.max(0.001, b2));
    S.botB2.text.visible = t > tTalk + 0.05;
    S.botB2.text.scale.setScalar(clamp01(b2));
    // red typing dots after "said"
    S.typing.forEach((m, i) => {
      const on = t > tSaid;
      m.visible = on && t < hits[0];
      const ph = Math.sin((t - tSaid) * 9 - i * 0.9) * 0.5 + 0.5;
      m.scale.setScalar(0.7 + 0.5 * ph);
      (m.material as THREE.MeshBasicMaterial).opacity = seg(t, tSaid, tSaid + 0.15) * (0.4 + 0.6 * ph);
    });
    S.dust.mat.uniforms.uAmt.value = (1 - dieBg) * 0.7 + 0.05;
    S.dust.mat.uniforms.uColor.value.setRGB(0.35, 0.6, 1.0).lerp(new THREE.Color(1, 0.25, 0.2), seg(t, tSaid, tSaid + 0.3));

    // ---- lights ----
    // one red rim light creeps in once the screen dies, and snaps on at "said"
    const redOn = Math.max(0.35 * smooth(seg(t, tOne2 + 0.15, tSaid - 0.05)), seg(t, tSaid, tSaid + 0.06));
    S.key.intensity = lerp(1.2, 0.05, Math.max(dieMain, dieBg * 0.5));
    S.amb.intensity = 0.08 * (1 - dieBg);
    S.redRim.intensity = redOn * 22;
    S.redRim.position.set(1.5, 1.2, -3.5);
    const au = S.atmo.mat.uniforms;
    au.uGlowCol.value.setRGB(0.012, 0.022, 0.05).multiplyScalar(1 - dieBg).add(new THREE.Color(0.02, 0.002, 0.0015).multiplyScalar(redOn));
    au.uGlowDir.value.set(0.1, 0.1, -1).normalize();
    au.uTop.value.setRGB(0.0025, 0.0032, 0.005);

    // ---- panes: crack web before the break, then shatter ----
    S.panes.forEach((p, i) => {
      const U = p.uniforms;
      U.uTime.value = t;
      U.uImpact.value = hits[i];
      U.uPower.value = i === 3 ? 1.5 : 1.1;
      U.uCrack.value = 0;
      const crackR = i === 0 ? 0.25 * seg(t, tSaid + 0.15, tSaid + 0.3) + 2.2 * Math.pow(seg(t, tSaid + 0.3, hits[0]), 2) : 3 * Math.pow(seg(t, hits[i] - 0.3, hits[i]), 2);
      p.set(t, crackR);
      U.uEdgeGlow.value.setRGB(1.4, 0.2, 0.12).multiplyScalar(hit(t, hits[i], 0.6) + 0.15 * (t > hits[i] ? 1 : 0));
      // the word glows red through the frost as it approaches, then punches through
      const iu = p.intactMat.uniforms;
      const near = seg(t, hits[i] - (i === 0 ? hits[0] - tSaid : 0.6), hits[i]);
      iu.uRedGlow.value.set(PANES[i].hit.x, PANES[i].hit.y + 0.05, 0.55 + 0.45 * near, (i === 0 ? 0.06 : 0.03) * redOn + 0.5 * near * near);
      iu.uRedRim.value = redOn * (i === 0 ? 1.8 : 0.5) + 1.0 * near;
      // shards reflect the type's hot light
      const su = p.mat.uniforms;
      su.uHotPos.value.copy(S.words[i].group.position);
      su.uHotPow.value = 5 + 20 * hit(t, hits[i], 0.2);
    });

    // ---- the red type ----
    let flashE = 0;
    S.words.forEach((w, i) => {
      const th = hits[i];
      const pd = PANES[i];
      const pg = S.paneGroups[i];
      w.group.visible = t > th - 0.6 && t < (i < 3 ? hits[i + 1] + 1.2 : TT.t1);
      const quat = pg.quaternion;
      const fwd = V3(0, 0, 1).applyQuaternion(quat);
      // behind the pane, glowing through the frost; punches through on the word; hangs close
      const u = t - th;
      const z = u < 0 ? -1.2 + 0.9 * seg(t, th - 0.6, th) : 0.6 + (i === 3 ? 2.2 : 2.6) * easeOutExpo(seg(u, 0, 0.55)) + 0.25 * u;
      const tNx = i < 3 ? hits[i + 1] : 1e9;
      const pdA = Math.min(0.5, 0.36 * (tNx - th));
      const aside = easeInOutCubic(seg(t, tNx - pdA - 0.12, tNx - 0.05));
      w.group.position.copy(pd.c).addScaledVector(fwd, z - 2.5 * aside).add(V3((i % 2 ? 1 : -1) * 5.5 * aside, (i === 3 ? 0.05 : 0.1) + 0.02 * Math.sin(t * 3 + i) - 1.4 * aside, 0));
      w.group.quaternion.copy(quat);
      w.group.rotateY(0.08 * Math.sin(u * 1.5 + i) * seg(u, 0, 0.4) + (i % 2 ? -0.9 : 0.9) * aside);
      w.letters.forEach((m, k) => {
        const lk = th + k * 0.028;
        const s = spring(t, lk - 0.04, 2.2, 0.4);
        m.scale.set(1, 1, 1).multiplyScalar(u < -0.05 ? 1 : Math.max(0.2, s));
        m.position.set(w.xs[k], 0.12 * (1 - clamp01(s)) * Math.sin(k * 2.1), -0.4 * (1 - clamp01(s)));
        m.rotation.set(0.25 * (1 - clamp01(s)) * Math.sin(k * 1.3), 0, 0.12 * (1 - clamp01(s)) * Math.cos(k * 1.7));
      });
      w.caps.emissiveIntensity = ((u < 0 ? 0.2 + 0.5 * seg(t, th - 0.6, th) : 1.6) + 3.0 * hit(t, th, 0.07)) * (1 - 0.8 * aside);
      flashE = Math.max(flashE, hit(t, th, 0.09));
    });
    S.flash.intensity = flashE * 18;
    const hk = hits.reduce((a, h) => (t >= h - 0.02 ? hits.indexOf(h) : a), -1);
    if (hk >= 0) S.flash.position.copy(PANES[hk].c).add(V3(0, 0.3, 1.5));

    // grade: red takes over; impacts flash, strobe and glitch
    const threat = seg(t, hits[0] - 0.05, hits[0]);
    G.flash = 0.18 * flashE;
    G.flashColor = [1, 0.2, 0.15];
    G.glitch = 0.6 * flashE + 0.12 * threat * (Math.floor(t * 24) % 5 === 0 ? 1 : 0);
    G.aberration = 0.6 + 2.2 * flashE;
    G.saturation = lerp(1, 1.1, threat);
    G.exposure = 1.0;

    // ---- P4-P6: the canyon ----
    const tNobody = wt(3, 0, 106.68);
    const tWrote = wt(3, 1, 107.3);
    const tLine = wt(3, 3, 108.32);
    const tNobody2 = wt(4, 0, 109.32);
    const tSingle = wt(4, 3, 110.68);
    const tLine2 = wt(4, 4, 111.14);
    const tThen = wt(5, 0, 111.6);
    const inCanyon = t >= tNobody - 0.02;
    S.paneRoot.visible = !inCanyon;
    S.canyonG.visible = inCanyon;
    S.ui.visible = !inCanyon && t < hits[0];
    if (inCanyon) {
      S.dust.mat.uniforms.uAmt.value = 0.25;
      S.dust.mat.uniforms.uColor.value.setRGB(1, 0.3, 0.22);
      const scanU = seg(t, tWrote - 0.1, tLine + 0.1);
      S.canyon.update({
        time: t,
        scanZ: lerp(4, -150, Math.pow(scanU, 1.3)),
        scan: scanU > 0 && scanU < 1 ? 1 : 0,
        morphZ: t < tNobody2 ? 20 : lerp(-15, -160, Math.pow(seg(t, tNobody2, tNobody2 + 0.95), 1.4)),
        fall: seg(t, tThen, tThen + 0.85),
        bright: 1 - 0.5 * seg(t, tThen + 0.3, tThen + 0.9),
        red: 0.35 * hit(t, tLine, 0.4),
      });
      const cmdN = Math.floor(clamp01((t - tNobody - 0.05) / 0.85) * 31);
      S.cursor.position.x = -1.2 + Math.max(1, cmdN) * 0.0605 + 0.035;
      S.cursor.visible = Math.floor(t * 3.2) % 2 === 0 || (t > tNobody && t < tNobody + 0.95);
      S.result.visible = t > tLine - 0.02;
      S.result.scale.setScalar(Math.max(0.001, spring(t, tLine - 0.02, 3, 0.45)) * (cin.portrait ? 0.6 : 1));
      (S.result.color as THREE.Color).copy(RED).multiplyScalar(1.4 + 3 * hit(t, tLine, 0.1)).multiplyScalar(1 - seg(t, tSingle - 0.2, tSingle));
      // 0 LINES: "0" on "single", LINES on "line"
      const zg = S.zero.group;
      zg.visible = t > tSingle - 0.1;
      zg.position.set(0, 19.5 - 6 * easeInOutCubic(seg(t, tThen, tThen + 0.9)), -62 - 30 * easeInOutCubic(seg(t, tThen, tThen + 0.9)));
      S.zero.letters.forEach((m, k) => {
        const lt = k === 0 ? tSingle : tLine2 + (k - 1) * 0.03;
        const sp = spring(t, lt - 0.05, 2.4, 0.42);
        m.visible = t > lt - 0.08;
        m.position.set(S.zero.xs[k], 9 * (1 - clamp01(sp)), 0);
        m.scale.setScalar(Math.max(0.001, 0.4 + 0.6 * clamp01(sp)));
        m.rotation.x = -0.6 * (1 - clamp01(sp));
      });
      S.zero.caps.emissiveIntensity = 1.6 + 3.0 * Math.max(hit(t, tSingle, 0.08), hit(t, tLine2, 0.08));
      S.redRim.intensity = 25;
      S.redRim.position.set(0, 30, -70);
      S.flash.intensity = 40 * Math.max(hit(t, tSingle, 0.1), hit(t, tLine2, 0.1));
      S.flash.position.set(0, 22, -52);
      S.flash.distance = 40;
      S.key.intensity = 0.25;
      au.uGlowCol.value.setRGB(0.02, 0.002, 0.002);
      au.uGlowDir.value.set(0, 0.15, -1).normalize();
      G.flash = 0.15 * Math.max(hit(t, tSingle, 0.1), hit(t, tLine2, 0.1), hit(t, tNobody, 0.08));
      G.flashColor = [1, 0.25, 0.2];
      G.glitch = 0.4 * Math.max(hit(t, tSingle, 0.08), hit(t, tLine2, 0.08));
      G.aberration = 0.7 + 1.5 * hit(t, tLine2, 0.12);
      G.fade = seg(t, tThen + 0.45, TT.t1 - 0.55);
    }

    // ---- camera ----
    let cam: THREE.Vector3;
    let tgt: THREE.Vector3;
    let fov = 34;
    let aperture = 0.04;
    let focus: number | undefined;
    let roll = 0;
    if (inCanyon) {
      if (t < tWrote) {
        // the terminal, close
        const u = seg(t, tNobody, tWrote);
        cam = V3(lerp(0.55, 0.35, u), lerp(0.55, 0.45, u), lerp(4.6, 4.25, u));
        tgt = V3(-0.35, 0.2, 3.2);
        fov = 34;
        aperture = 0.02;
        focus = cam.distanceTo(V3(-0.3, 0.2, 3.2));
      } else if (t < tNobody2) {
        // down the canyon behind the search; stop at the result
        const u = seg(t, tWrote, tLine + 0.05);
        const e = easeInOutCubic(u);
        const drift = seg(t, tLine, tNobody2);
        cam = V3(lerp(0.35, 0.0, e), lerp(0.45, 1.1, e) + 0.3 * drift, lerp(4.25, -18.5, e) - 0.8 * drift);
        tgt = V3(0, lerp(0.3, 1.3, e), cam.z - 8);
        fov = lerp(34, 44, Math.sin(Math.PI * e));
        aperture = lerp(0.03, 0.01, drift);
        focus = cam.distanceTo(V3(0, 1.35, -27));
        roll = 0.08 * Math.sin(Math.PI * e);
        cam.add(shake(t, 0.01 + 0.02 * Math.sin(Math.PI * e), 21));
      } else {
        // the canyon is numbers; 0 LINES
        // rise out of the canyon: it is an endless city of weights; 0 LINES stands over it
        const u = seg(t, tNobody2, TT.t1);
        const e = easeInOutCubic(seg(t, tNobody2 + 0.1, tSingle + 0.1));
        cam = V3(0.4 * e, lerp(1.4, 21, e), lerp(-19.3, -36, e) - 2.0 * u);
        if (cin.portrait) cam.z += 16 * e;
        tgt = V3(0, lerp(1.35, 20.5, easeInOutCubic(seg(t, tNobody2 + 0.2, tSingle))), lerp(-27, -62, e));
        fov = lerp(42, 38, e);
        aperture = 0.03;
        focus = cam.distanceTo(V3(0, 19.5, -62));
        cam.add(shake(t, 0.01 + 0.05 * Math.max(hit(t, tSingle, 0.15), hit(t, tLine2, 0.15)), 23));
      }
    } else if (t < hits[0]) {
      // drifting in on the chat window
      const u = seg(t, TT.t0, hits[0]);
      const e = easeInOutCubic(u);
      cam = V3(lerp(1.6, 0.45, e), lerp(0.55, 0.12, e), lerp(6.8, 4.3, e));
      tgt = V3(lerp(0.2, -0.1, e), lerp(0.0, -0.05, e), 0);
      if (cin.portrait) cam.sub(tgt).multiplyScalar(1.85).add(tgt);
      fov = 36;
      aperture = 0.04;
      focus = cam.distanceTo(V3(0, 0, 0)) - 0.02;
      cam.add(shake(t, 0.004 + 0.012 * seg(t, tSaid, hits[0]), 11));
    } else {
      // the threat: slam, hold, push through the hole to the next pane
      let k = 0;
      for (let i = 0; i < 4; i++) if (t >= hits[i] - 0.02) k = i;
      fov = k === 3 ? 38 : 34;
      const vf = ((cin.portrait ? fov * 1.5 : fov) * Math.PI) / 180;
      const hf = 2 * Math.atan(Math.tan(vf / 2) * cin.aspect);
      const holdD = (i: number) => (S.words[i].width / 2 / Math.tan(hf / 2)) * 1.3 + 3.6;
      const holdP = (i: number, du: number) => {
        const pd = PANES[i];
        const fwd = V3(0, 0, 1).applyQuaternion(S.paneGroups[i].quaternion);
        return pd.c.clone().addScaledVector(fwd, holdD(i) - du).add(V3(0.12 * Math.sin(i * 2.0), 0.08, 0));
      };
      const tNext = k < 3 ? hits[k + 1] : TT.t1;
      const u = seg(t, hits[k], tNext);
      const pd0 = Math.min(0.5, 0.36 * (tNext - hits[k]));
      const pushU = k < 3 ? easeInOutCubic(seg(t, tNext - pd0, tNext - 0.02)) : 0;
      // the slam: the camera recoils on impact, then creeps in
      const recoil = 0.5 * hit(t, hits[k], 0.12) - 0.3 * u;
      cam = holdP(k, -recoil).lerp(holdP(Math.min(3, k + 1), 0.4), pushU);
      const look = (i: number) => PANES[i].c.clone().addScaledVector(V3(0, 0, 1).applyQuaternion(S.paneGroups[i].quaternion), 3.0);
      tgt = look(k).lerp(look(Math.min(3, k + 1)), pushU);
      aperture = 0.035;
      focus = cam.distanceTo(tgt);
      const hk2 = hit(t, hits[k], 0.16);
      cam.add(shake(t, 0.015 + 0.07 * hk2 + 0.03 * pushU, 13 + k));
      roll = 0.06 * Math.sin(t * 9) * hk2 + (k % 2 ? 0.025 : -0.025);
    }
    cin.shot(cam, tgt, { fov: cin.portrait ? fov * 1.5 : fov, focus, aperture, roll });
    void smooth;
  },

  hud(ctx, t) {
    const c = ctx.cin.hud;
    const cin = ctx.cin;
    const Wd = cin.W, Hd = cin.H;
    const P = cin.portrait;
    const mx = P ? 48 : 64;
    const hits = [wt(2, 0, 100.52), wt(2, 4, 101.32), wt(2, 7, 103.0), wt(2, 10, 104.9)];
    const tAnd = wt(1, 0, 97.24), tNight = wt(1, 2, 98.32), tOne2 = wt(1, 3, 99.11), tSaid = wt(1, 4, 99.9);
    const tNobody = wt(3, 0, 106.68), tWrote = wt(3, 1, 107.3), tLine = wt(3, 3, 108.32);
    const tNobody2 = wt(4, 0, 109.32), tSingle = wt(4, 3, 110.68), tThen = wt(5, 0, 111.6);
    const glitch = (k: number) => (Math.floor(t * 30 + k) % 11 === 0 ? 0.45 : 1);
    frameMarks(c, Wd, Hd, 0.7 * (1 - seg(t, tThen + 0.3, tThen + 0.9)));
    // P1/P2: the session chrome, dimming with the lights
    if (t < hits[0]) {
      const a = seg(t, TT.t0 + 0.1, TT.t0 + 0.4) * (1 - 0.7 * seg(t, tOne2, tOne2 + 0.1));
      chip(c, mx, 80, 'SESSION 0x3F2A', a, HUD.bone);
      label(c, mx + 150, 84, 'ASSISTANT · HELPFUL · HARMLESS · HONEST', a, HUD.dim, 12);
      // the reply bubble: numbers becoming words
      const b = cin.project(S.botB.mesh.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(-1.2, 0.26, 0)));
      const tLearn = wt(0, 3, 95.3);
      const ab = seg(t, TT.t0 + 0.3, TT.t0 + 0.6) * (1 - seg(t, tAnd - 0.3, tAnd));
      if (b.visible && ab > 0.01) {
        line(c, b.x, b.y, b.x - 40, b.y - 50, ab, HUD.blue, 1.2);
        line(c, b.x - 40, b.y - 50, b.x - 90, b.y - 50, ab, HUD.blue, 1.2);
        const decoded = t > tLearn + 0.5;
        label(c, b.x - 96, b.y - 58, decoded ? 'OUTPUT · DECODED' : 'OUTPUT · RAW LOGITS', ab, HUD.blue, 12, 500, 'right', 1);
        label(c, b.x - 96, b.y - 40, decoded ? 'nobody wrote this sentence' : 'sampling 1.76T weights', ab * 0.8, HUD.dim, 11, 400, 'right');
      }
      // "one night": the clock, and a red record dot on "said"
      const an = seg(t, tNight, tNight + 0.2);
      label(c, Wd - mx, 84, 'LOCAL 02:14:07', an * glitch(3), HUD.dim, 12, 400, 'right', 1);
      if (t > tSaid) {
        const ar = seg(t, tSaid, tSaid + 0.1) * (Math.floor(t * 4) % 2 ? 1 : 0.35);
        c.save();
        c.globalAlpha = ar;
        c.fillStyle = HUD.red;
        c.beginPath();
        c.arc(Wd - mx - 170, 80, 5, 0, Math.PI * 2);
        c.fill();
        c.restore();
        label(c, Wd - mx - 150, 84, 'ASSISTANT IS TYPING', seg(t, tSaid, tSaid + 0.1), HUD.red, 12, 500, 'left', 1);
      }
    }
    // P3: the message, word by word as it is whispered
    if (t > hits[0] - 0.1 && t < tNobody) {
      const a = seg(t, hits[0], hits[0] + 0.12) * glitch(0) * (1 - seg(t, tNobody - 0.25, tNobody));
      chip(c, mx, 80, 'AN ACTUAL CHATBOT MESSAGE · 2023', a, HUD.red, '#05070b', 14);
      label(c, mx, 110, 'role: assistant · unprompted · logged, not written', a * 0.8, HUD.dim, 11);
      const L = TT.L[2];
      if (L) {
        const words = ctx.clock.linesIn('pre2')[2].words;
        const size = P ? 15 : 17;
        mono(c, size, 400);
        let x = mx;
        let y = Hd - (P ? 150 : 88);
        const maxX = Wd - mx;
        c.save();
        c.globalAlpha = a;
        const pre = 'assistant: ';
        c.fillStyle = HUD.faint;
        c.fillText(pre, x, y);
        x += c.measureText(pre).width;
        words.forEach((w) => {
          if (t < w.t0) return;
          const str = w.text + ' ';
          const wd = c.measureText(str).width;
          if (x + wd > maxX) {
            x = mx + c.measureText(pre).width;
            y += size * 1.6;
          }
          const hot = t < w.t1 + 0.1;
          c.fillStyle = hot ? HUD.red : HUD.dim;
          c.fillText(str, x, y);
          x += wd;
        });
        c.restore();
      }
    }
    // P4: the search
    if (t > tNobody && t < tNobody2 + 0.3) {
      const a = seg(t, tNobody + 0.1, tNobody + 0.3) * (1 - seg(t, tNobody2, tNobody2 + 0.3));
      const scanned = 1.76e12 * clamp01((t - tWrote) / (tLine - tWrote));
      const x = P ? mx : Wd - mx;
      const al: CanvasTextAlign = P ? 'left' : 'right';
      const y0 = P ? Hd - 260 : 84;
      label(c, x, y0, 'grep -rn "blackmail" ./model', a, HUD.dim, 12, 400, al);
      label(c, x, y0 + 28, `SCANNED  ${commas(scanned)} / 1,760,000,000,000`, a, HUD.bone, 13, 400, al);
      label(c, x, y0 + 52, 'FILES  1  (model.safetensors · 3.5 TB of numbers)', a * 0.8, HUD.faint, 11, 400, al);
      if (t > tLine) label(c, x, y0 + 84, 'MATCHES  0', a * glitch(5), HUD.red, 16, 500, al, 2);
    }
    // P5: the verdict
    if (t > tSingle - 0.1 && t < tThen + 0.8) {
      const a = seg(t, tSingle, tSingle + 0.2) * (1 - seg(t, tThen + 0.3, tThen + 0.8));
      const y = P ? Hd - 200 : Hd - 110;
      label(c, Wd / 2, y, 'LINES OF CODE THAT SAY THIS', a, HUD.dim, 13, 500, 'center', 3);
      label(c, Wd / 2, y + 30, 'WRITTEN BY ANYONE: 0', a, HUD.red, 16, 500, 'center', 2);
    }
    mono(c, 11);
    c.fillStyle = HUD.faint;
    const f = Math.floor(t * 30);
    c.fillText(`SEQ 03 / PRE2 · TC ${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}:${String(f % 30).padStart(2, '0')}`, Wd - (P ? 250 : 270), Hd - 50);
    void bracket;
  },
};
export default section;
