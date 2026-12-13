import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { Dust } from '../../../dust.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { text3d, setText, type Text3D } from '../../../kit/text3d.ts';
import { lockToCuts } from './cutlock.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, lerp, shake, hit, spring, clamp01 } from '../../../kit/anim.ts';
import { GlassPane } from './pre2-glass.ts';
import { frostGeometry, frostMaterial, setFrame } from './pre2-frost.ts';
import { extrudeText } from './pre2-extrude.ts';
import { Canyon } from './pre2-canyon.ts';
import { numberAtlas } from './v2-lattice.ts';
import { chip, label, line } from './v2-hud.ts';
import { PRE2 } from '../copy.ts';
import { TAGS_ON } from './tags.ts';

/** the note on the decoded reply ("nobody wrote this sentence"), px: it was 11, the smallest type in the film (critic 3,
 *  sweep 10); now the size of the film's other tags */
const NOTE_PX = { wide: 22, portrait: 27, before: 16 };
const notePx = (portrait: boolean) => (TAGS_ON ? (portrait ? NOTE_PX.portrait : NOTE_PX.wide) : NOTE_PX.before);
/** the A REAL CHATBOT MESSAGE · 2023 · SHORTENED chip's type, px (16:9 / 9:16): it was 14 in both, about 12 px tall on a phone,
 *  and the line's claim that the threat is real rests on it */
const THREAT_CHIP_PX = { wide: 16, portrait: 21 };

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
 * Times (current take): P1 93.90 · P2 97.24 · P3 100.52 (hits 100.52, 101.32,
 * 103.00, 104.90) · P4 106.66 · P5 109.32 · P6 111.60; the ch2 pickup cuts in
 * at 112.54. On-screen words: copy.ts PRE2. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- timing & tuning
/** FALLBACK word onsets (seconds), used only if a line is missing from the aligned timing */
const FB = {
  numbers: 94.3,
  learned: 95.3,
  talk: 96.16,
  and: 97.24,
  one: 97.72,
  night: 98.32,
  one2: 99.11,
  said: 99.9,
  /** the four phrases of the message: I / to / and / and */
  hit1: 100.52,
  hit2: 101.32,
  hit3: 103.0,
  hit4: 104.9,
  nobody: 106.68,
  wrote: 107.3,
  line: 108.32,
  nobody2: 109.32,
  single: 110.68,
  line2: 111.14,
  then: 111.6,
};
/** sub-frames per frame */
const SAMPLES = 14;
/** the canyon fly-through evaluates its camera on this fraction of the shutter, so the walls of code stay readable */
const CANYON_CAM_SHUTTER = 0.35;
/** the terminal leaves with the cut to the canyon, this long after "wrote" (seconds). The canyon move starts at the
 *  panel's own depth, so a visible panel filled the first frames with its grey glass and a big blocky defocused cursor
 *  as the lens flew through it (No. 03 r3, 107.30-107.47); the canyon shot is now the code alone */
const TERM_GONE_AFTER_WROTE = 0;
/** the base grade; the threat and the canyon add flashes, glitch and fades in update */
const GRADE = { bloom: 0.26, vignette: 0.45, grain: 0.07 };
/**
 * 9:16, the chat windows (the shot before "It talks"): the camera's arc is pulled back from the windows by `pull` (and
 * squeezed in x toward `x`) so the stack fits the tall frame. Sweep 10 round 8: 1.6 left the front window in the middle
 * third with its replies about 14 px tall; `pull` 1.15 lets it span the phone's width. `?chatclose=0` = the old 1.6.
 */
const CHAT_PORTRAIT = { pull: 1.25, pullBefore: 1.6, x: 0.35, lift: 0.55, slide: 0.36, backFrom: -0.1, backTo: 1.5 };
/** (`backFrom`/`backTo`: seconds from "And one night" over which the close framing eases back to the old one, so the drift's
 *  push-in doesn't carry the windows past the frame's edges before the threat's red pane; from then on the old framing) */
const CHAT_CLOSE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('chatclose') !== '0';
/**
 * 9:16, where the close framing eases back to after "And one night" (round 9): the old framing looked at x 0.35, so the
 * front window (3.7 wide, centred on x 0) sat left of centre, its left border past the frame's edge as it went dark and
 * turned red, 98.7-100.5 (critic 9). Now the ease keeps the close framing's `slide` (the look point at the window's
 * centre) and lands on `pull` 1.72 instead of 1.6, so the window is about 0.87 of the frame's width at the drift's
 * nearest (100.5), both borders inside it, until the threat's slam at 100.52. `?chatcentre=0` = before (pull 1.6, slide 0).
 */
const CHAT_PORTRAIT_LATE = { pull: 1.72, slide: 0.36, lift: 0 };
const CHAT_CENTRE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('chatcentre') !== '0';
/**
 * 16:9, the chat window as it goes dark and turns red (round 10, critic 10's row 3): the drift's push-in carried the
 * window's top border above the frame, 98.5-100.5. From "And one night" (`from`, s after it) to the threat's slam (`to`,
 * s after it) the drift eases to a framing `pull` times as far from its look point and `lift` higher (camera and look
 * point together, world units), so the whole window is inside the frame at the red turn, its top margin like its
 * sides', the read-along row still under it. The ease runs inside the drift (a slower push-in, not a new move); the
 * slam's framing is untouched. `?chatland=0` = before.
 */
const CHAT_LAND_L = { pull: 1.24, lift: 0.27, from: -0.5, to: 0 };
const CHAT_LAND_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('chatland') !== '0';

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// signal red #FF3B2F (hex is sRGB; three converts it to the linear working space)
const RED = new THREE.Color(0xff3b2f);
// the canyon: where the search camera stops and where the verdict sits
const CAM_END = -8.5;
const RES_Z = -17;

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
/** the message, one phrase per pane (copy.ts PRE2.threat); PH_SIZE is each phrase's letter size */
const PHRASES = PRE2.threat;
const PH_SIZE = [0.5, 0.46, 0.46, 0.78];
/**
 * the threat's tracking (x the letter size): each glyph's bevel grows it by 0.024 x the size a side, so at the face's
 * own 0.02 the heavy letters' bevels met and ran into each other (the C and A of I CAN, sweep 7). The hold camera backs
 * off with the phrase's width, so the framing stays.
 */
const PH_TRACK = 0.06;
/**
 * each letter's slam: it springs in from behind the glass (position and tilt on the lively spring) and its scale settles
 * on a damped one (`PH_SCALE_DAMP`), a few percent past full size. The scale used to share the lively spring and swelled
 * 28% past full size, so each letter grew through its neighbours for a quarter second after every hit (sweep 7).
 */
const PH_SCALE_DAMP = 0.75;

interface Bubble {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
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
  orbs: { base: THREE.Color; home: THREE.Vector3; r: number }[];
  uiFrost: THREE.ShaderMaterial[];
  ghosts: GlassPane[];
  ghostGroups: THREE.Group[];
  shadows: THREE.Mesh[];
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

/** the reply decodes from DIGITS into HELLO on "learned"; TALK pops in on "talk" (copy.ts PRE2.chat) */
const DIGITS = PRE2.chat.digits;
const HELLO = PRE2.chat.hello;
const TALK = PRE2.chat.talk;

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

/** canyon travel: ease in, cruise, ease out onto the result (0..1) */
function canyonE(t: number, t0: number, t1: number) {
  const u = seg(t, t0, t1 + 0.05);
  // sine ease: peak speed only 1.57x the average
  return 0.5 - 0.5 * Math.cos(Math.PI * u);
}

const section: CinemaSection = {
  samples: SAMPLES,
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

    // ---- ghost windows stacked just behind the chat: parallax, and they shatter with it ----
    const ghosts: GlassPane[] = [];
    const ghostGroups: THREE.Group[] = [];
    [
      [0.62, 0.42, -0.6, 3.2, 2.0],
      [1.24, 0.84, -1.2, 2.9, 1.8],
    ].forEach(([x, y, z, w, h], k) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const gp = new GlassPane({ w, h, hit: new THREE.Vector2(-0.35 - x, 0.1 - y), seed: 11 + k, rays: 14, rings: 5, intactThick: 0.07 });
      gp.uniforms.uHit.value.set(-0.35 - x, 0.1 - y, 0);
      g.add(gp.group);
      // a few faint bubbles on each
      for (let b = 0; b < 4; b++) {
        const right = b % 2 === 0;
        const bw = 0.8 + ((b * 37 + k * 11) % 10) / 10 * 0.9;
        const m = new THREE.Mesh(frostGeometry(bw, 0.24, 0.12, 0.03, 0.012), frostMaterial({ w: bw, h: 0.24, r: 0.12, tint: right ? new THREE.Color(0.05, 0.16, 0.6) : new THREE.Color(0.15, 0.16, 0.2), alpha: 0.8, glowGain: 0.5 }));
        m.position.set(right ? w / 2 - 0.25 - bw / 2 : -w / 2 + 0.25 + bw / 2, h / 2 - 0.45 - b * 0.34, 0.06);
        g.add(m);
      }
      paneGroups[0].add(g);
      ghosts.push(gp);
      ghostGroups.push(g);
    });

    // ---- the chat UI on the front pane ----
    const ui = new THREE.Group();
    ui.position.set(0, 0, 0.046);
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
    const header = tx(PRE2.chat.header, { font: 'sans', size: 0.13, color: 0xf2f4fa, intensity: 1.1, anchorX: 'left', anchorY: 'middle' });
    header.position.set(-W0 / 2 + 0.42, H0 / 2 - 0.26, 0.004);
    const avatar = mk(new THREE.CircleGeometry(0.1, 40), new THREE.Color(0.35, 0.62, 1.8));
    avatar.position.set(-W0 / 2 + 0.24, H0 / 2 - 0.26, 0);
    const status = tx(PRE2.chat.status, { font: 'sans', size: 0.06, color: 0x9fb4d8, intensity: 0.9, anchorX: 'left', anchorY: 'middle' });
    status.position.set(-W0 / 2 + 1.25, H0 / 2 - 0.265, 0.004);
    const divider = mk(new THREE.PlaneGeometry(W0 - 0.3, 0.004), new THREE.Color(0.5, 0.6, 0.8), 0.35);
    divider.position.set(0, H0 / 2 - 0.46, 0);
    ui.add(header, avatar, status, divider);
    // bubbles: raised slabs of glass floating above the pane, each casting a soft shadow
    const uiFrost: THREE.ShaderMaterial[] = [];
    const shadows: THREE.Mesh[] = [];
    const shadowMat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0.55 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uA; varying vec2 vUv; void main(){ vec2 q = (vUv - 0.5) * 2.0; q = max(abs(q) - vec2(0.72, 0.35), 0.0) / vec2(0.28, 0.65); float a = exp(-dot(q, q) * 3.0); gl_FragColor = vec4(0.0, 0.0, 0.0, a * uA); }',
      transparent: true,
      depthWrite: false,
    });
    const slab = (w: number, h: number, x: number, y: number, z: number, tint: THREE.Color, alpha: number, gain: number) => {
      const mat = frostMaterial({ w, h, r: Math.min(0.12, h / 2), tint, alpha, glowGain: gain, frost: 0.4, edge: 0xaec8ff });
      uiFrost.push(mat);
      const mesh = new THREE.Mesh(frostGeometry(w, h, Math.min(0.12, h / 2), 0.035, 0.014), mat);
      mesh.position.set(x, y, z);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.25, h * 1.9), shadowMat);
      sh.position.set(x + 0.04, y - 0.05, 0.002);
      shadows.push(sh);
      ui.add(mesh, sh);
      return mesh;
    };
    const bubble = (w: number, h: number, x: number, y: number, fill: THREE.Color, op: number, str: string, textCol: number, anchor: 'left' | 'right') => {
      const z = 0.075;
      const mesh = slab(w, h, x, y, z, fill, op, anchor === 'right' ? 0.25 : 0.45);
      const t = tx(str, { font: 'sans', size: 0.085, color: textCol, intensity: 1, anchorX: 'left', anchorY: 'middle', maxWidth: w - 0.24 });
      t.position.set(x - w / 2 + 0.13, y, z + 0.02);
      ui.add(t);
      return { mesh, mat: mesh.material as THREE.ShaderMaterial, text: t };
    };
    const userB = bubble(1.72, 0.3, W0 / 2 - 0.3 - 0.86, 0.5, new THREE.Color(0.03, 0.13, 0.75), 0.96, PRE2.chat.user, 0xffffff, 'right');
    const botB = bubble(2.5, 0.46, -W0 / 2 + 0.3 + 1.25, -0.02, new THREE.Color(0.07, 0.08, 0.11), 0.9, DIGITS, 0xf2f5fc, 'left');
    const botB2 = bubble(2.2, 0.3, -W0 / 2 + 0.3 + 1.1, -0.55, new THREE.Color(0.07, 0.08, 0.11), 0.9, TALK, 0xf2f5fc, 'left');
    const input = slab(W0 - 0.5, 0.26, 0, -H0 / 2 + 0.3, 0.05, new THREE.Color(0.03, 0.035, 0.05), 0.9, 0.5);
    void input;
    const ph = tx(PRE2.chat.placeholder, { font: 'sans', size: 0.07, color: 0x8b98b4, intensity: 0.9, anchorX: 'left', anchorY: 'middle' });
    ph.position.set(-W0 / 2 + 0.42, -H0 / 2 + 0.3, 0.075);
    const send = mk(new THREE.CircleGeometry(0.085, 32), new THREE.Color(0.3, 0.55, 1.5));
    send.position.set(W0 / 2 - 0.42, -H0 / 2 + 0.3, 0.074);
    ui.add(ph, send);
    ui.traverse((o) => (o.renderOrder = 3));
    const typing: THREE.Mesh[] = [0, 1, 2].map((i) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), new THREE.MeshBasicMaterial({ color: RED.clone().multiplyScalar(3), transparent: true, depthWrite: false }));
      m.position.set(-W0 / 2 + 0.5 + i * 0.1, -0.86, 0.02);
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
      const { glyphs, width } = await extrudeText(PHRASES[i], { size: PH_SIZE[i], depth: PH_SIZE[i] * 0.34, bevel: PH_SIZE[i] * 0.03, letterSpacing: PH_TRACK });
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
      { home: new THREE.Vector3(-1.1, 0.55, -0.7), base: new THREE.Color(0.2, 0.42, 1.5), r: 0.22 },
      { home: new THREE.Vector3(1.25, -0.4, -1.3), base: new THREE.Color(0.36, 0.22, 1.3), r: 0.3 },
      { home: new THREE.Vector3(0.35, 0.95, -1.8), base: new THREE.Color(0.12, 0.62, 1.4), r: 0.22 },
      { home: new THREE.Vector3(-0.5, -0.8, -1.0), base: new THREE.Color(0.25, 0.4, 1.6), r: 0.25 },
    ];
    // ---- the numbers learning to talk: a slow cloud of weights around the window,
    // legible near the lens, that converges into the reply on "learned" ----
    const na = await numberAtlas();
    const NS = 650;
    const sAttr = new Float32Array(NS * 4);
    const sPos = new Float32Array(NS * 3);
    for (let i = 0; i < NS; i++) {
      const h = (k: number) => {
        const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
        return v - Math.floor(v);
      };
      // a shell around the pane: in front (toward the lens) and behind, never inside the glass
      const front = h(5) < 0.55;
      sPos[i * 3] = (h(1) - 0.5) * (front ? 5.2 : 7.5);
      sPos[i * 3 + 1] = (h(2) - 0.5) * (front ? 3.2 : 4.6);
      sPos[i * 3 + 2] = front ? 0.35 + 2.6 * Math.pow(h(3), 1.4) : -0.4 - 3.5 * h(3);
      sAttr[i * 4] = h(6);
      sAttr[i * 4 + 1] = h(7);
      sAttr[i * 4 + 2] = h(8);
      sAttr[i * 4 + 3] = Math.floor(h(4) * 64);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    sg.setAttribute('aS', new THREE.BufferAttribute(sAttr, 4));
    const streamMat = new THREE.ShaderMaterial({
      uniforms: { ...ctx.cin.lensUniforms, uTime: { value: 0 }, uT0: { value: 95.2 }, uT1: { value: 96.0 }, uDst: { value: new THREE.Vector3() }, uFrame: { value: new THREE.Matrix4() }, uAtlas: { value: na.tex }, uCols: { value: na.cols }, uAmt: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute vec4 aS; uniform mat4 uBaseView, uBaseProj, uFrame; uniform float uFocus, uCoC, uPxH, uTime, uT0, uT1, uAmt; uniform vec3 uDst;
        varying vec4 vCol; varying float vSoft; varying float vG; varying float vSize;
        void main(){
          // slow drift (a few cm a second), then a staggered converge into the reply
          vec3 p = position + vec3(sin(uTime*0.35 + aS.x*20.0), cos(uTime*0.3 + aS.y*17.0), sin(uTime*0.25 + aS.z*13.0)) * 0.07;
          p.x += (uTime - 94.0) * 0.05 * (aS.y - 0.5);
          vec3 world = (uFrame * vec4(p, 1.0)).xyz;
          // a third of them flow into the reply (slowly, so they stay legible); the rest dim away
          bool conv = aS.z < 0.36;
          float st = uT0 + aS.x * (uT1 - uT0 - 1.3);
          float f = conv ? clamp((uTime - st) / 1.3, 0.0, 1.0) : 0.0;
          float fadeOut = conv ? 1.0 : 1.0 - smoothstep(uT0 + aS.x * 0.4, uT0 + aS.x * 0.4 + 0.5, uTime);
          float fe = f*f*f*(f*(f*6.0 - 15.0) + 10.0);
          vec3 dst = uDst + vec3((aS.z - 0.5) * 2.0, (aS.y - 0.5) * 0.3, 0.02);
          vec3 mid = mix(world, dst, 0.5) + vec3(0.0, 0.25, 0.35) * (aS.z - 0.3);
          vec3 w = mix(mix(world, mid, fe), mix(mid, dst, fe), fe);
          vec4 mv = uBaseView * vec4(w, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          float core = min(0.12 * uBaseProj[1][1] * uPxH * 0.5 / z, 46.0) * (1.0 - 0.6*fe);
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 120.0);
          float a = (1.0 - step(0.999, f)) * uAmt * (0.55 + 0.45*aS.y) * fadeOut;
          vec3 cher = vec3(0.35, 0.62, 1.7); vec3 bone = vec3(0.93, 0.89, 0.82);
          vec3 c = mix(cher, bone, step(0.8, aS.y)) * (0.9 + 1.2*fe);
          vCol = vec4(c * clamp((core*core)/(size*size), 0.03, 1.0), a);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          vG = aS.w; vSize = core;
          if(a < 0.001 || z < 0.3) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas; uniform float uCols; varying vec4 vCol; varying float vSoft; varying float vG; varying float vSize;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c)*2.0;
          vec2 cell = vec2(mod(vG, uCols), floor(vG / uCols));
          vec2 uv = (cell + gl_PointCoord) / uCols;
          float gl = texture2D(uAtlas, vec2(uv.x, 1.0 - uv.y)).a * 2.6;
          float disc = (1.0 - smoothstep(0.55, 1.0, r)) * 0.35;
          float k = smoothstep(10.0, 22.0, vSize) * (1.0 - vSoft);
          float shape = mix(disc, gl, k);
          if(r > 1.0 && k < 0.5) discard;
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
    const termText = text3d(PRE2.terminal.prompt, { font: 'monoMed', size: 0.075, color: 0xece6d8, intensity: 1.1, anchorX: 'left', anchorY: 'middle' });
    termText.position.set(-1.2, 0.1, 0.003);
    const termOut = text3d(PRE2.terminal.outputBlank, { font: 'monoMed', size: 0.075, color: RED, intensity: 1.6, anchorX: 'left', anchorY: 'middle' });
    termOut.position.set(-1.2, -0.12, 0.003);
    const cursor = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.085), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.88, 0.8) }));
    cursor.position.set(-1.1, 0.1, 0.004);
    term.add(tb, tp, termText, termOut, cursor);
    canyonG.add(term);
    const result = text3d(PRE2.terminal.result, { font: 'monoMed', size: 0.62, color: RED, intensity: 1.4, anchorX: 'center', anchorY: 'middle' });
    result.position.set(0, 1.35, RES_Z);
    canyonG.add(result);
    const zx = await extrudeText(PRE2.zeroLines, { size: 4.2, depth: 1.6, bevel: 0.12, letterSpacing: 0.05 });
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

    S = { atmo, dust, panes, paneGroups, ui, uiMats, texts, header, userB, botB, botB2, typing, far, words, key, redRim, flash, amb, canyon, canyonG, term, termText, termOut, cursor, result, zero: { group: zg, letters: zl, xs: zxs, caps: zcaps, sides: zsides, width: zx.width }, paneRoot, orbs, stream, streamMat, uiFrost, ghosts, ghostGroups, shadows };
  },

  prepare(ctx, t) {
    const tLearn = wt(0, 3, FB.learned);
    const u = seg(t, tLearn - 0.05, tLearn + 0.5);
    setText(S.botB.text, u <= 0 ? DIGITS : decode(HELLO, DIGITS, u, t));
    const tNobody = wt(3, 0, FB.nobody);
    const cmd = PRE2.terminal.command;
    const n = Math.floor(clamp01((t - tNobody - 0.05) / 0.85) * cmd.length);
    setText(S.termText, t < tNobody ? PRE2.terminal.prompt : cmd.slice(0, Math.max(1, n)));
    const tLine = wt(3, 3, FB.line);
    setText(S.termOut, t < tLine ? PRE2.terminal.outputBlank : PRE2.terminal.output);
    void ctx;
  },

  update(ctx, sub) {
    // the hard cuts (chat | threat | terminal | canyon) never blend two shots in one frame (cutlock.ts)
    const t = lockToCuts(sub.t, sub.frameT, [wt(2, 0, FB.hit1), wt(3, 0, FB.nobody) - 0.02, wt(3, 1, FB.wrote)]);
    const cin = ctx.cin;
    cin.scene.background = new THREE.Color(0x05070b);
    S.atmo.update(t);
    S.dust.update(t);
    const G = cin.grade;
    G.bloom = GRADE.bloom;
    G.vignette = GRADE.vignette;
    G.grain = GRADE.grain;

    // lyric times
    const tNumbers = wt(0, 2, FB.numbers);
    const tTalk = wt(0, 5, FB.talk);
    const tAnd = wt(1, 0, FB.and);
    const tOne = wt(1, 1, FB.one);
    const tNight = wt(1, 2, FB.night);
    const tOne2 = wt(1, 3, FB.one2);
    const tSaid = wt(1, 4, FB.said);
    const hits = [wt(2, 0, FB.hit1), wt(2, 4, FB.hit2), wt(2, 7, FB.hit3), wt(2, 10, FB.hit4)];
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
    const blobs: [THREE.Vector4, number, THREE.Color][] = [];
    S.orbs.forEach((o, i) => {
      const die = seg(t, outs[i], outs[i] + 0.1);
      const fl = t > outs[i] - 0.1 && t < outs[i] ? (Math.floor(t * 50 + i) % 2 ? 0.3 : 1) : 1;
      const v = new THREE.Vector4(o.home.x + 0.25 * Math.sin(t * 0.5 + i * 1.7), o.home.y + 0.18 * Math.cos(t * 0.43 + i * 2.3), o.home.z, (1 - die) * fl * (0.55 + 0.12 * kick));
      blobs.push([v, o.r, o.base]);
    });
    const applyBlobs = (u: Record<string, THREE.IUniform>, gain: number) => {
      blobs.forEach(([v, r, c], i) => {
        (u.uBlob.value[i] as THREE.Vector4).copy(v).setW(v.w * gain);
        u.uBlobR.value[i] = r;
        (u.uBlobCol.value[i] as THREE.Color).copy(c);
      });
    };
    applyBlobs(U0, 1);
    S.panes.forEach((p, i) => {
      const u = p.intactMat.uniforms;
      setFrame(p.intactMat, S.paneGroups[i]);
      u.uLit.value = i === 0 ? lit0 : (1 - (i === 1 ? dieSide : i === 2 ? dieFar : dieBg));
      if (i > 0) (u.uBlob.value as THREE.Vector4[]).forEach((b, k) => b.set(Math.sin(i * 3 + k) * 1.2, Math.cos(i * 2 + k) * 0.7, -1.0, 0.25 * u.uLit.value));
    });
    S.ghosts.forEach((g, k) => {
      setFrame(g.intactMat, S.paneGroups[0]);
      applyBlobs(g.intactMat.uniforms, 0.7);
      g.intactMat.uniforms.uLit.value = (1 - seg(t, outs[k], outs[k] + 0.12)) * flick(outs[k]) * 0.8;
      g.intactMat.uniforms.uRedRim.value = 0;
      g.uniforms.uImpact.value = hits[0] + 0.035 * (k + 1);
      g.uniforms.uPower.value = 0.9;
      g.set(t, 0);
      g.group.parent!.children.forEach((ch) => {
        if (ch !== g.group) ch.visible = t < hits[0] + 0.035 * (k + 1);
        const m = (ch as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
        if (m && m.uniforms?.uLit && ch !== g.group) {
          setFrame(m, S.paneGroups[0]);
          m.uniforms.uLit.value = g.intactMat.uniforms.uLit.value;
          applyBlobs(m.uniforms, 0.5);
        }
      });
    });
    S.uiFrost.forEach((m) => {
      setFrame(m, S.paneGroups[0]);
      applyBlobs(m.uniforms, 1);
      m.uniforms.uLit.value = lit0;
    });
    S.shadows.forEach((m) => ((m.material as THREE.ShaderMaterial).uniforms.uA.value = 0.55 * lit0));
    const dst = S.botB.mesh.getWorldPosition(new THREE.Vector3());
    S.paneGroups[0].updateWorldMatrix(true, false);
    S.streamMat.uniforms.uFrame.value.copy(S.paneGroups[0].matrixWorld);
    S.streamMat.uniforms.uTime.value = t;
    S.streamMat.uniforms.uT0.value = wt(0, 3, FB.learned) - 0.1;
    S.streamMat.uniforms.uT1.value = wt(0, 3, FB.learned) + 1.6;
    S.streamMat.uniforms.uDst.value.copy(dst);
    S.streamMat.uniforms.uAmt.value = 1;
    S.stream.visible = t < wt(0, 3, FB.learned) + 1.7;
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
        m.scale.set(1, 1, 1).multiplyScalar(u < -0.05 ? 1 : Math.max(0.2, spring(t, lk - 0.04, 2.2, PH_SCALE_DAMP)));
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
    const tNobody = wt(3, 0, FB.nobody);
    const tWrote = wt(3, 1, FB.wrote);
    const tLine = wt(3, 3, FB.line);
    const tNobody2 = wt(4, 0, FB.nobody2);
    const tSingle = wt(4, 3, FB.single);
    const tLine2 = wt(4, 4, FB.line2);
    const tThen = wt(5, 0, FB.then);
    const inCanyon = t >= tNobody - 0.02;
    S.paneRoot.visible = !inCanyon;
    S.canyonG.visible = inCanyon;
    S.ui.visible = !inCanyon && t < hits[0];
    if (inCanyon) {
      S.dust.mat.uniforms.uAmt.value = 0.25;
      S.dust.mat.uniforms.uColor.value.setRGB(1, 0.3, 0.22);
      const scanU = seg(t, tWrote - 0.1, tLine + 0.1);
      const camZ = lerp(4.25, CAM_END, canyonE(t, tWrote, tLine));
      const race = seg(t, tLine - 0.05, tLine + 0.55);
      S.canyon.update({
        time: t,
        scanZ: lerp(camZ - 6.5, -150, race * race),
        scan: scanU > 0 && race < 1 ? 1 - race * 0.5 : 0,
        morphZ: t < tNobody2 ? 20 : lerp(-8, -160, Math.pow(seg(t, tNobody2, tNobody2 + 0.95), 1.4)),
        fall: seg(t, tThen, tThen + 0.85),
        bright: 1 - 0.5 * seg(t, tThen + 0.3, tThen + 0.9),
        red: 0.35 * hit(t, tLine, 0.4),
      });
      // the terminal belongs to the shot before "wrote"; the canyon's lens would fly through its glass
      S.term.visible = t < tWrote + TERM_GONE_AFTER_WROTE;
      // the cursor rides one cell past the typed command
      const cmdN = Math.floor(clamp01((t - tNobody - 0.05) / 0.85) * (PRE2.terminal.command.length + 1));
      S.cursor.position.x = -1.2 + Math.max(1, cmdN) * 0.0605 + 0.035;
      S.cursor.visible = Math.floor(t * 3.2) % 2 === 0 || (t > tNobody && t < tNobody + 0.95);
      S.result.visible = t > tLine - 0.02;
      S.result.scale.setScalar(Math.max(0.001, spring(t, tLine - 0.02, 3, 0.45)) * (cin.portrait ? 0.6 : 1));
      (S.result.color as THREE.Color).copy(RED).multiplyScalar(1.4 + 3 * hit(t, tLine, 0.1)).multiplyScalar(1 - seg(t, tNobody2 + 0.05, tNobody2 + 0.4));
      S.result.visible = S.result.visible && t < tNobody2 + 0.42;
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
        if (cin.portrait) {
          cam = V3(lerp(0.12, 0.02, u), 0.42, lerp(8.3, 7.9, u));
          tgt = V3(0, 0.3, 3.2);
        }
        fov = 34;
        aperture = 0.02;
        focus = cam.distanceTo(V3(-0.3, 0.2, 3.2));
      } else if (t < tNobody2) {
        // down the canyon behind the search band; stop at the result. The camera is
        // evaluated on a shortened shutter (35%) so the walls of code stay readable
        const tc = sub.frameT + (t - sub.frameT) * CANYON_CAM_SHUTTER;
        const e = canyonE(tc, tWrote, tLine);
        const drift = seg(tc, tLine, tNobody2);
        cam = V3(lerp(0.35, 0.0, e), lerp(0.45, 1.1, e) + 0.3 * drift, lerp(4.25, CAM_END, e) - 0.8 * drift);
        tgt = V3(0, lerp(0.3, 1.3, e), cam.z - 8);
        fov = lerp(34, 42, Math.sin(Math.PI * e));
        aperture = lerp(0.025, 0.01, drift);
        focus = cam.distanceTo(V3(0, 1.35, RES_Z));
        roll = 0.06 * Math.sin(Math.PI * e);
        cam.add(shake(tc, 0.008 + 0.012 * Math.sin(Math.PI * e), 21));
      } else {
        // the canyon is numbers; 0 LINES
        // rise out of the canyon: it is an endless city of weights; 0 LINES stands over it
        const u = seg(t, tNobody2, TT.t1);
        const e = easeInOutCubic(seg(t, tNobody2 + 0.1, tSingle + 0.1));
        cam = V3(0.4 * e, lerp(1.4, 21, e), lerp(CAM_END - 0.8, -36, e) - 2.0 * u);
        if (cin.portrait) cam.z += 16 * e;
        tgt = V3(0, lerp(1.35, 20.5, easeInOutCubic(seg(t, tNobody2 + 0.2, tSingle))), lerp(RES_Z, -62, e));
        fov = lerp(42, 38, e);
        aperture = 0.03;
        focus = cam.distanceTo(V3(0, 19.5, -62));
        cam.add(shake(t, 0.01 + 0.05 * Math.max(hit(t, tSingle, 0.15), hit(t, tLine2, 0.15)), 23));
      }
    } else if (t < hits[0]) {
      // drifting in on the chat window
      const u = seg(t, TT.t0, hits[0]);
      const e = easeInOutCubic(u);
      // a slow arc from low right, pushing in: the stacked windows slide past each other
      cam = V3(lerp(2.5, 0.4, e), lerp(-0.25, 0.14, e) + 0.12 * Math.sin(Math.PI * e), lerp(6.4, 4.3, e));
      tgt = V3(lerp(0.7, -0.1, e), lerp(0.25, -0.05, e) - (cin.portrait ? 0 : 0.36), 0);
      if (!cin.portrait) cam.y -= 0.36;
      if (cin.portrait) {
        cam.x = CHAT_PORTRAIT.x + (cam.x - CHAT_PORTRAIT.x) * 0.45;
        tgt.x = CHAT_PORTRAIT.x;
        if (!CHAT_CLOSE_ON) cam.sub(tgt).multiplyScalar(CHAT_PORTRAIT.pullBefore).add(tgt);
        else {
          const C = CHAT_PORTRAIT;
          const close = 1 - smooth(seg(t, tAnd + C.backFrom, tAnd + C.backTo));
          const late = CHAT_CENTRE_ON ? CHAT_PORTRAIT_LATE : { pull: C.pullBefore, slide: 0, lift: 0 };
          cam.sub(tgt).multiplyScalar(lerp(late.pull, C.pull, close)).add(tgt);
          const lift = lerp(late.lift, C.lift, close);
          const slide = lerp(late.slide, C.slide, close);
          cam.y -= lift;
          tgt.y -= lift;
          cam.x -= slide;
          tgt.x -= slide;
        }
      }
      if (!cin.portrait && CHAT_LAND_ON) {
        const L = CHAT_LAND_L;
        const k = smooth(seg(t, tAnd + L.from, hits[0] + L.to));
        cam.sub(tgt).multiplyScalar(lerp(1, L.pull, k)).add(tgt);
        cam.y += L.lift * k;
        tgt.y += L.lift * k;
      }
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

  lyrics(ctx, t): LyricLook {
    const hits = [wt(2, 0, FB.hit1), wt(2, 4, FB.hit2), wt(2, 7, FB.hit3), wt(2, 10, FB.hit4)];
    const tOne2 = wt(1, 3, FB.one2);
    const tNobody = wt(3, 0, FB.nobody);
    const tNobody2 = wt(4, 0, FB.nobody2);
    const tThen = wt(5, 0, FB.then);
    const pulse = 0.35 * ctx.clock.audio.kickP(t, 0.12);
    // the chat: under the window, in the chat's own blue
    if (t < tOne2) return { theme: 'blue', place: 'low', pulse };
    // lights out: bone on black
    if (t < hits[0] - 0.45) return { theme: 'night', place: 'low', pulse };
    // the threat: the red 3D type already carries each phrase, so the read-along goes quiet (still shown)
    if (t < tNobody - 0.35) return { theme: 'red', place: 'low', mode: 'quiet', width: 0.94, scale: ctx.cin.portrait ? 1.3 : 1.12, pulse: 0.5 * pulse };
    // the search, then 0 LINES: red, under the hero
    if (t < tNobody2 - 0.35) return { theme: 'night', place: 'low', pulse };
    if (t < tThen - 0.38) return { theme: 'red', place: 'low', pulse };
    // "And then...": low in the black as everything falls away (0 LINES holds the centre)
    return { theme: 'night', place: 'low', scale: 1.15, pulse };
  },

  hud(ctx, t) {
    const c = ctx.cin.hud;
    const cin = ctx.cin;
    const Wd = cin.W, Hd = cin.H;
    const P = cin.portrait;
    const mx = P ? 48 : 64;
    const hits = [wt(2, 0, FB.hit1), wt(2, 4, FB.hit2), wt(2, 7, FB.hit3), wt(2, 10, FB.hit4)];
    const tAnd = wt(1, 0, FB.and), tNobody = wt(3, 0, FB.nobody), tThen = wt(5, 0, FB.then);
    const glitch = (k: number) => (Math.floor(t * 30 + k) % 11 === 0 ? 0.45 : 1);
    frameMarks(c, Wd, Hd, 0.7 * (1 - seg(t, tThen + 0.3, tThen + 0.9)));
    // P1: the reply bubble's leader, with its note once the numbers have decoded
    if (t < hits[0]) {
      const b = cin.project(S.botB.mesh.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(-1.2, 0.26, 0)));
      const tLearn = wt(0, 3, FB.learned);
      const ab = seg(t, TT.t0 + 0.3, TT.t0 + 0.6) * (1 - seg(t, tAnd - 0.3, tAnd));
      if (b.visible && ab > 0.01 && t > tLearn + 0.5) {
        if (P) {
          // portrait: note under the window, leader up to the reply
          const pb = cin.project(S.paneGroups[0].localToWorld(new THREE.Vector3(-PANES[0].w / 2 + 0.3, -PANES[0].h / 2 - 0.05, 0)));
          const lx = Math.max(mx, pb.x);
          const ly = pb.y + 70;
          line(c, lx, ly - 22, lx, b.y + 60, ab * 0.6, HUD.blue, 1);
          label(c, lx + 8, ly, PRE2.chatHud.decodedNote, ab * 0.8, HUD.dim, notePx(true), 400, 'left');
        } else {
          line(c, b.x, b.y, b.x - 40, b.y - 50, ab, HUD.blue, 1.2);
          line(c, b.x - 40, b.y - 50, b.x - 90, b.y - 50, ab, HUD.blue, 1.2);
          // the note sits in the margin left of the window; when it is too long for the margin at its size it takes two
          // rows (split at the space nearest its middle), and a string with no space (ja, zh-Hans) is set smaller to fit
          const note = PRE2.chatHud.decodedNote;
          let px = notePx(false);
          mono(c, px, 400);
          const avail = b.x - 96 - mx;
          const nw = c.measureText(note).width;
          const spaces = [...note].map((ch, i) => (ch === ' ' ? i : -1)).filter((i) => i > 0);
          if (!TAGS_ON || nw <= avail) label(c, b.x - 96, b.y - 40, note, ab * 0.8, HUD.dim, px, 400, 'right');
          else if (spaces.length) {
            const cut = spaces.reduce((best, i) => (Math.abs(i - note.length / 2) < Math.abs(best - note.length / 2) ? i : best), spaces[0]);
            label(c, b.x - 96, b.y - 50 - px * 0.25, note.slice(0, cut), ab * 0.8, HUD.dim, px, 400, 'right');
            label(c, b.x - 96, b.y - 50 + px * 1.05, note.slice(cut + 1), ab * 0.8, HUD.dim, px, 400, 'right');
          } else {
            px = Math.max(NOTE_PX.before, Math.floor((px * avail) / nw));
            label(c, b.x - 96, b.y - 40, note, ab * 0.8, HUD.dim, px, 400, 'right');
          }
        }
      }
    }
    // P3: the message, word by word as it is whispered
    if (t > hits[0] - 0.1 && t < tNobody) {
      const a = seg(t, hits[0], hits[0] + 0.12) * glitch(0) * (1 - seg(t, tNobody - 0.25, tNobody));
      chip(c, mx, 80, PRE2.threatHud.chip, a, HUD.red, '#05070b', P ? THREAT_CHIP_PX.portrait : THREAT_CHIP_PX.wide);
    }
    mono(c, 11);
    c.fillStyle = HUD.faint;
    const f = Math.floor(t * 30);
    c.fillText(PRE2.timecode(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}:${String(f % 30).padStart(2, '0')}`), Wd - (P ? 250 : 270), Hd - 50);
  },
};
export default section;
