import './people-gen.ts';
import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { SectionCtx } from '../../../song.ts';
import { AlPerson, AlQuartet, armsAt, type ArmPose, type ArmMix } from '../../../heroes/al-people.ts';
import { drawCard, loadFilmFonts, FilmStock, Intertitle } from '../../../heroes/al-film.ts';
import { LanternSlide, SLIDE } from '../../../heroes/al-press.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { AL } from '../palette.ts';
import { SHARED, B_CH1, B_CH2 } from '../copy.ts';
import { Parlour, CROONER } from './b-parlour.ts';
import type { ChorusTimes } from './b-time.ts';

/**
 * THE CHORUS KIT (builder B; ch1 + ch2 share it): the parlour, the crooner and the quartet built once per
 * section, the lantern slides of the choruses (D's LanternSlide, projected on a dark screen on their own
 * stage), the tiny-type card (A's deco frame around the tiniest type) and the crooner's performance.
 *
 *   const K = await buildChorus(ctx, T, 'ch1');     // in setup
 *   K.pose(sub, o)                                  // pose the crooner and the quartet for this sub-frame
 *   K.slides.irony / ad / estimates (ch1) · rocket / board (ch2): LanternSlides; K.showSlide(cin, …) shoots them
 */

// ---------------------------------------------------------------- stages (far from the set, each on its own)
/** the lantern's screen: the slides are projected here, the camera shoots them square on */
export const SLIDE_STAGE = new THREE.Vector3(0, -3000, 0);
/** the tiny-type card's stage */
export const CARD_STAGE = new THREE.Vector3(80, -3000, 0);

// ---------------------------------------------------------------- the crooner's spot and reach
/** the crooner's resting yaw (0 = square to the camera's side) */
export const CROONER_YAW = 0.0;

export interface Chorus {
  P: Parlour;
  crooner: AlPerson;
  quartet: AlQuartet;
  film: FilmStock;
  card: TinyCard;
  slides: Record<string, LanternSlide>;
  T: ChorusTimes;
}

// ---------------------------------------------------------------- the lantern slides' art
/**
 * The irony slide's KILLS US ALL, as fractions of the slide's window: one line, centred in the rose band (0.46-0.93)
 * with a margin all round. Huge next to the tiny "teeny" (the joke), but never running to the slide's edges.
 */
const KILLS_BOX = { x: 0.13, y: 0.52, w: 0.74, h: 0.34 };
const BS = 'Big Shoulders Display';
const FR = 'Fraunces';
type Kit = Parameters<NonNullable<Parameters<typeof LanternSlide.create>[1]['ink']>>[0];

/** a period ad slide's border: a double rule inset in the window, small corner rosettes */
function border(k: Kit, inset = 0.035) {
  const { c, win } = k;
  const m = Math.min(win.w, win.h) * inset;
  c.strokeStyle = '#000';
  c.lineWidth = win.h * 0.008;
  c.strokeRect(win.x + m, win.y + m, win.w - m * 2, win.h - m * 2);
  c.lineWidth = win.h * 0.003;
  const m2 = m + win.h * 0.018;
  c.strokeRect(win.x + m2, win.y + m2, win.w - m2 * 2, win.h - m2 * 2);
  for (const [x, y] of [[win.x + m, win.y + m], [win.x + win.w - m, win.y + m], [win.x + m, win.y + win.h - m], [win.x + win.w - m, win.y + win.h - m]]) {
    c.beginPath();
    c.arc(x, y, win.h * 0.018, 0, Math.PI * 2);
    c.fillStyle = '#000';
    c.fill();
  }
}
const box = (k: Kit, x: number, y: number, w: number, h: number) => ({ x: k.win.x + k.win.w * x, y: k.win.y + k.win.h * y, w: k.win.w * w, h: k.win.h * h });

async function chorusSlides(cin: Cinema, id: 'ch1' | 'ch2') {
  const out: Record<string, LanternSlide> = {};
  if (id === 'ch1') {
    const I = B_CH1.irony;
    // the irony slide, twice: without and with KILLS US ALL (a dissolving view between them on "kills")
    const irony = (withKills: boolean) => (k: Kit) => {
      border(k);
      k.title(I.lead, box(k, 0.1, 0.07, 0.8, 0.12), { maxSize: 140 });
      // a tiny 'teeny' (the joke): Fraunces italic at a whisper
      k.text(I.teeny, box(k, 0.35, 0.2, 0.3, 0.06), { maxSize: 40, minSize: 16, italic: true, weight: 500 });
      // a pointing hand (☞) at it, as the period's ads pointed at the word that mattered
      const h = box(k, 0.2, 0.205, 0.12, 0.05);
      k.c.fillStyle = '#000';
      k.c.beginPath();
      k.c.moveTo(h.x, h.y + h.h * 0.35);
      k.c.lineTo(h.x + h.w * 0.7, h.y + h.h * 0.35);
      k.c.lineTo(h.x + h.w * 0.7, h.y + h.h * 0.15);
      k.c.lineTo(h.x + h.w, h.y + h.h * 0.5);
      k.c.lineTo(h.x + h.w * 0.7, h.y + h.h * 0.85);
      k.c.lineTo(h.x + h.w * 0.7, h.y + h.h * 0.65);
      k.c.lineTo(h.x, h.y + h.h * 0.65);
      k.c.fill();
      k.title(I.chance, box(k, 0.12, 0.29, 0.76, 0.13), { maxSize: 150 });
      if (withKills) k.title(I.kills, box(k, KILLS_BOX.x, KILLS_BOX.y, KILLS_BOX.w, KILLS_BOX.h), { maxSize: 520, maxLines: 1, lineHeight: 0.92 });
      else {
        // the sentence hangs: three dots in the empty band, waiting for the big words
        const d = box(k, 0.5, 0.68, 0, 0);
        k.c.fillStyle = '#000';
        for (const dx of [-0.08, 0, 0.08]) {
          k.c.beginPath();
          k.c.arc(d.x + dx * k.win.w, d.y, k.win.h * 0.022, 0, Math.PI * 2);
          k.c.fill();
        }
      }
    };
    const ironyDye = (withKills: boolean) => (k: Kit) => {
      k.c.fillStyle = AL.slideLemon;
      const b = box(k, 0.05, 0.05, 0.9, 0.38);
      k.c.fillRect(b.x, b.y, b.w, b.h);
      // the lower band: rose once the big words are in, a pale lemon wash while it waits
      k.c.fillStyle = withKills ? AL.slideRose : AL.slideLemon;
      k.c.globalAlpha = withKills ? 1 : 0.35;
      const r = box(k, 0.04, 0.46, 0.92, 0.47);
      k.c.fillRect(r.x, r.y, r.w, r.h);
      k.c.globalAlpha = 1;
    };
    out.ironyA = await LanternSlide.create(cin, { id: 'alarm/b/ch1/irony-a', ink: irony(false), dye: ironyDye(false), seed: 11 });
    out.ironyB = await LanternSlide.create(cin, { id: 'alarm/b/ch1/irony-b', ink: irony(true), dye: ironyDye(true), seed: 11 });
    // the advertisement: NOW WITH ONLY 10%! and its small print (who said it)
    const A = B_CH1.ad;
    out.ad = await LanternSlide.create(cin, {
      id: 'alarm/b/ch1/ad',
      seed: 13,
      ink: (k) => {
        border(k);
        // a banner for the kicker
        const b = box(k, 0.2, 0.08, 0.6, 0.14);
        k.c.lineWidth = k.win.h * 0.006;
        k.c.strokeStyle = '#000';
        k.c.strokeRect(b.x, b.y, b.w, b.h);
        k.title(A.kicker, b, { maxSize: 120 });
        k.title(A.big, box(k, 0.06, 0.25, 0.88, 0.5), { maxSize: 380, maxLines: 2, lineHeight: 0.95 });
        k.text(A.fine, box(k, 0.1, 0.78, 0.8, 0.13), { maxSize: 42, minSize: 18, italic: true, maxLines: 2 });
      },
      dye: (k) => {
        // sunburst rays behind the big type, a lemon banner
        const { c } = k;
        const cx = k.win.x + k.win.w / 2, cy = k.win.y + k.win.h * 0.5;
        c.fillStyle = AL.slideSky;
        for (let i = 0; i < 24; i += 2) {
          const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2;
          c.beginPath();
          c.moveTo(cx, cy);
          c.lineTo(cx + Math.cos(a0) * k.win.w, cy + Math.sin(a0) * k.win.w);
          c.lineTo(cx + Math.cos(a1) * k.win.w, cy + Math.sin(a1) * k.win.w);
          c.fill();
        }
        c.fillStyle = AL.slideLemon;
        const b = box(k, 0.2, 0.08, 0.6, 0.14);
        c.fillRect(b.x, b.y, b.w, b.h);
      },
    });
    // who says what: SHARED.estimates, every number with its speaker
    const E = SHARED.estimates;
    out.estimates = await LanternSlide.create(cin, {
      id: 'alarm/b/ch1/estimates',
      seed: 17,
      ink: (k) => {
        border(k);
        k.title(E.head, box(k, 0.07, 0.07, 0.86, 0.16), { maxSize: 110, maxLines: 2 });
        E.rows.forEach((r, i) => {
          const y = 0.27 + i * 0.22;
          k.title(r.n, box(k, 0.07, y, 0.3, 0.19), { maxSize: 170, maxLines: 2, lineHeight: 0.9 });
          k.text(r.who, box(k, 0.39, y, 0.54, 0.19), { maxSize: 64, minSize: 18, align: 'left', maxLines: 3 });
          if (i < E.rows.length - 1) {
            k.c.fillStyle = '#000';
            const rr = box(k, 0.08, y + 0.205, 0.84, 0.004);
            k.c.fillRect(rr.x, rr.y, rr.w, Math.max(2, rr.h));
          }
        });
      },
      dye: (k) => {
        k.c.fillStyle = AL.slideMint;
        E.rows.forEach((_, i) => {
          const b = box(k, 0.06, 0.27 + i * 0.22, 0.32, 0.19);
          k.c.fillRect(b.x, b.y, b.w, b.h);
        });
        k.c.fillStyle = AL.slideLemon;
        const h = box(k, 0.05, 0.06, 0.9, 0.18);
        k.c.fillRect(h.x, h.y, h.w, h.h);
      },
    });
  } else {
    const E = SHARED.estimates;
    // the sober slide: a 1920s rocket that carries people, and the odds it blows up
    const rocket = (k: Kit, x: number, y: number, s: number, boom = false) => {
      const { c } = k;
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      if (boom) {
        // a starburst where a rocket was
        c.fillStyle = '#000';
        c.beginPath();
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const r = i % 2 ? 0.35 : 0.9;
          c.lineTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
        }
        c.closePath();
        c.lineWidth = 0.04;
        c.stroke();
        c.restore();
        return;
      }
      c.lineWidth = 0.035;
      c.strokeStyle = '#000';
      c.fillStyle = '#000';
      // the hull: a bullet with a pointed nose
      c.beginPath();
      c.moveTo(0, -1);
      c.bezierCurveTo(0.28, -0.7, 0.3, -0.2, 0.26, 0.55);
      c.lineTo(-0.26, 0.55);
      c.bezierCurveTo(-0.3, -0.2, -0.28, -0.7, 0, -1);
      c.stroke();
      // fins
      for (const sx of [-1, 1]) {
        c.beginPath();
        c.moveTo(sx * 0.25, 0.2);
        c.lineTo(sx * 0.5, 0.75);
        c.lineTo(sx * 0.24, 0.55);
        c.closePath();
        c.fill();
      }
      // portholes
      for (const py of [-0.45, -0.1]) {
        c.beginPath();
        c.arc(0, py, 0.09, 0, Math.PI * 2);
        c.stroke();
      }
      // the exhaust
      c.beginPath();
      c.moveTo(-0.15, 0.6);
      c.quadraticCurveTo(0, 1.2, 0.15, 0.6);
      c.stroke();
      c.restore();
    };
    out.rocket = await LanternSlide.create(cin, {
      id: 'alarm/b/ch2/rocket',
      seed: 19,
      ink: (k) => {
        border(k);
        const r = box(k, 0.1, 0.12, 0.25, 0.76);
        rocket(k, r.x + r.w / 2, r.y + r.h * 0.5, r.h * 0.42);
        k.title(B_CH2.rocket.odds, box(k, 0.4, 0.1, 0.52, 0.34), { maxSize: 300 });
        k.text(E.scale, box(k, 0.4, 0.46, 0.52, 0.42), { maxSize: 72, minSize: 20, maxLines: 4, align: 'left' });
      },
      dye: (k) => {
        k.c.fillStyle = AL.slideSky;
        const b = box(k, 0.05, 0.05, 0.9, 0.9);
        k.c.fillRect(b.x, b.y, b.w, b.h);
        k.c.fillStyle = AL.slideLemon;
        const f = box(k, 0.2, 0.68, 0.06, 0.12);
        k.c.fillRect(f.x, f.y, f.w, f.h);
      },
    });
    // would you board one at 10 in 100? ten rockets in a row, one of them a starburst
    out.board = await LanternSlide.create(cin, {
      id: 'alarm/b/ch2/board',
      seed: 23,
      ink: (k) => {
        border(k);
        k.title(E.board, box(k, 0.07, 0.08, 0.86, 0.34), { maxSize: 200, maxLines: 2, lineHeight: 0.95 });
        const row = box(k, 0.07, 0.5, 0.86, 0.38);
        for (let i = 0; i < 10; i++) rocket(k, row.x + ((i + 0.5) / 10) * row.w, row.y + row.h * 0.5, row.h * 0.36, i === 6);
      },
      dye: (k) => {
        k.c.fillStyle = AL.slideLemon;
        const b = box(k, 0.05, 0.06, 0.9, 0.38);
        k.c.fillRect(b.x, b.y, b.w, b.h);
        k.c.fillStyle = AL.slideRose;
        const row = box(k, 0.07, 0.5, 0.86, 0.38);
        const x = row.x + (6.5 / 10) * row.w;
        k.c.beginPath();
        k.c.arc(x, row.y + row.h * 0.5, row.h * 0.3, 0, Math.PI * 2);
        k.c.fill();
      },
    });
  }
  return out;
}

// ---------------------------------------------------------------- the tiny-type card
/**
 * The chorus's last card: A's deco frame around the tiniest type (SHARED.calm), and in ch2, under it and
 * tinier still, his apology (B_CH2.calmFoot). Drawn with al-film's drawCard on its own stage; shot square on.
 */
export class TinyCard {
  readonly mesh: THREE.Mesh;
  readonly canvas = document.createElement('canvas');
  readonly tex: THREE.CanvasTexture;
  readonly at: THREE.Vector3;
  private key = '';
  constructor(parent: THREE.Object3D, at = CARD_STAGE) {
    this.at = at.clone();
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tex }));
    this.mesh.position.copy(this.at);
    parent.add(this.mesh);
  }
  /** draw (only when the aspect or the words change); foot = the tinier line under it */
  set(cin: Cinema, text: string, foot?: string) {
    const w = Math.round(cin.W), h = Math.round(cin.H);
    const key = `${w}x${h}|${text}|${foot ?? ''}`;
    if (key === this.key) return;
    this.key = key;
    // a big canvas: the push-in on the tiny type must stay sharp
    const k = 3200 / Math.max(w, h);
    this.canvas.width = Math.round(w * k);
    this.canvas.height = Math.round(h * k);
    const c = this.canvas.getContext('2d')!;
    drawCard(c, this.canvas.width, this.canvas.height, { style: 'tiny', text, id: 'alarm/b/calm', tiny: 0.022 });
    if (foot) {
      const mn = Math.min(this.canvas.width, this.canvas.height);
      const sz = mn * 0.0075;
      const r = fitText(c, foot, { x: this.canvas.width * 0.3, y: this.canvas.height / 2 + mn * 0.03, w: this.canvas.width * 0.4, h: sz * 2.4 }, { id: 'alarm/b/calm-foot', family: FR, italic: true, weight: 500, maxSize: sz, minSize: 6, align: 'center', padding: 0 });
      c.fillStyle = '#ECE6D6';
      drawFitted(c, r);
    }
    this.tex.needsUpdate = true;
    this.mesh.scale.set((2 * w) / h, 2, 1);
  }
  /** the camera on the card: push 0 = the card fills the frame; zoom > 1 moves in toward (cx, cy) (card fractions) */
  shoot(cin: Cinema, o: { zoom?: number; cx?: number; cy?: number; brightness?: number } = {}) {
    this.mesh.visible = true;
    (this.mesh.material as THREE.MeshBasicMaterial).color.setScalar(o.brightness ?? 1);
    const fov = 30;
    const d = (1 / Math.tan(((fov * Math.PI) / 180) / 2)) * 0.985 / (o.zoom ?? 1);
    const sx = this.mesh.scale.x / 2, sy = this.mesh.scale.y / 2;
    const x = this.at.x + ((o.cx ?? 0.5) - 0.5) * 2 * sx;
    const y = this.at.y - ((o.cy ?? 0.5) - 0.5) * 2 * sy;
    cin.shot(new THREE.Vector3(x, y, this.at.z + d), new THREE.Vector3(x, y, this.at.z), { fov, aperture: 0, focus: d });
  }
}

// ---------------------------------------------------------------- the slide stage
/** a dark screen behind the projected slides */
function slideScreen(parent: THREE.Object3D) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(SLIDE.aspect * 3, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.012, 0.012) }));
  m.position.copy(SLIDE_STAGE).add(new THREE.Vector3(0, 0, -0.01));
  parent.add(m);
  return m;
}

/** `?alscreen=0` (or `--q '&alscreen=0'`): the slides on black, as before round 4 */
export const AL_SCREEN = typeof location === 'undefined' || !/[?&]alscreen=0(&|$)/.test(location.search);
/**
 * (sweep 10, round 4: the critic's AAA 2 and defect 8) THE LANTERN'S SCREEN. The slides hung in a black void: on a phone
 * the picture filled a quarter of the frame and the rest was pure black. They are now thrown on a hung linen sheet in a
 * dark room. Two thin layers lie just in front of the picture (so the slides' own shader and frames are untouched):
 *   the light   the lantern's stray light on the cloth round the picture: `spill` its level at the picture's edge (the
 *               picture's white is about 1.4), `reach` how far it carries (m, to 1/e), `room` the dark room's own level
 *               beyond that; `tone` the lamp's colour on linen. Nothing is added inside the picture's window
 *   the cloth   `weave`: the linen's threads (`pitch` m; `depth` their contrast in the stray light; `onPicture` how much
 *               they show in the picture itself, low so the type stays clean); `folds`: the sheet's hanging folds
 *               (`across` how many in the sheet's width, `depth` their shading); `mottle` the cloth's uneven tone
 * `size` is the sheet's side (m; the picture is SLIDE.aspect x 1). No time term: nothing here moves.
 */
export const SCREEN_CLOTH = {
  size: 6,
  spill: 0.04,
  reach: 0.5,
  room: 0.002,
  tone: [1.0, 0.94, 0.84] as [number, number, number],
  weave: { pitch: 0.0075, depth: 0.3, onPicture: 0.06 },
  folds: { across: 9, depth: 0.22 },
  mottle: 0.25,
};
const CLOTH_VS = /* glsl */ `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const CLOTH_FS = /* glsl */ `
  precision highp float;
  varying vec2 vP;                       // metres from the picture's centre
  uniform vec2 uWin; uniform float uRad; // the picture's window: half size and corner radius (m)
  uniform float uSpill, uReach, uRoom, uPitch, uWeave, uFolds, uFoldDepth, uMottle, uMul;
  uniform vec3 uTone;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
  float sdRound(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main(){
    // the linen: a plain weave (one soft bump a crossing, very uneven from crossing to crossing: an even one read as a
    // dot screen), long uneven threads; all of
    // it fades before it is finer than the pixel, so nothing crawls
    vec2 w = vP / uPitch;
    float fine = 1.0 - smoothstep(0.2, 0.42, max(fwidth(w.x), fwidth(w.y)));
    float bump = abs(sin(w.x * 3.14159265) * sin(w.y * 3.14159265)) * (0.5 + h21(floor(w)));
    float thread = (vn(vec2(vP.x * 130.0, vP.y * 1.7)) + vn(vec2(vP.x * 1.7 + 11.0, vP.y * 130.0))) - 1.0;
    float t = (bump / 0.405 - 1.0 + thread) * fine;
    if (uMul > 0.5) { gl_FragColor = vec4(vec3(1.0 + uWeave * t), 1.0); return; }
    // the hung sheet's folds (soft vertical bands that wander a little) and its uneven tone
    float fold = vn(vec2(vP.x * uFolds / 6.0 + 3.0 + 0.25 * vn(vec2(vP.y * 0.8, 5.0)), vP.y * 0.22)) - 0.5;
    float tone = (1.0 + uWeave * t) * (1.0 + 2.0 * uFoldDepth * fold) * (1.0 + uMottle * (vn(vP * 1.3 + 9.0) - 0.5));
    // the lantern's stray light: from the picture's edge outward, nothing inside the window
    float d = sdRound(vP, uWin, uRad);
    float light = uSpill * exp(-max(d, 0.0) / uReach) * smoothstep(-0.004, 0.02, d) + uRoom;
    gl_FragColor = vec4(uTone * tone * light, 1.0);
  }`;
/** the linen sheet's two layers in front of a projected picture at `at` (see SCREEN_CLOTH); nothing when `?alscreen=0` */
export function lanternCloth(parent: THREE.Object3D, at: THREE.Vector3) {
  if (!AL_SCREEN) return null;
  const C = SCREEN_CLOTH;
  const g = new THREE.Group();
  g.name = 'al-lantern-cloth';
  const geo = new THREE.PlaneGeometry(C.size, C.size);
  const mk = (mul: boolean) => {
    const m = new THREE.ShaderMaterial({
      vertexShader: CLOTH_VS,
      fragmentShader: CLOTH_FS,
      uniforms: {
        // (the window every slide shares: al-press slideWindow's margins, 8.5% and 10%, and the round window's corner)
        uWin: { value: new THREE.Vector2(SLIDE.aspect * 0.415, 0.4) }, uRad: { value: 0.09 },
        uSpill: { value: C.spill }, uReach: { value: C.reach }, uRoom: { value: C.room }, uPitch: { value: C.weave.pitch },
        uWeave: { value: mul ? C.weave.onPicture : C.weave.depth }, uFolds: { value: C.folds.across }, uFoldDepth: { value: C.folds.depth },
        uMottle: { value: C.mottle }, uMul: { value: mul ? 1 : 0 }, uTone: { value: new THREE.Vector3(...C.tone) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      // the threads darken and lighten what is under them (dst x src); the stray light adds (dst + src)
      blendSrc: mul ? THREE.ZeroFactor : THREE.OneFactor,
      blendDst: mul ? THREE.SrcColorFactor : THREE.OneFactor,
    });
    const mesh = new THREE.Mesh(geo, m);
    mesh.renderOrder = mul ? 20 : 21;
    return mesh;
  };
  g.add(mk(true), mk(false));
  g.position.copy(at).add(new THREE.Vector3(0, 0, 0.012));
  parent.add(g);
  return g;
}

/**
 * Shoot the projected slides: the camera square on the lantern's screen, the slide filling `fill` of the
 * frame height (16:9) or width (9:16) and lifted by `lift` (frame fractions) so the sing-along sits clear below.
 */
export function shootSlides(cin: Cinema, o: { fill?: number; lift?: number; push?: number } = {}) {
  const fov = 30;
  const tanH = Math.tan(((fov * Math.PI) / 180) / 2);
  const aspect = cin.W / cin.H;
  // the distance at which the slide (SLIDE.aspect × 1) fills `fill` of the frame
  const fill = o.fill ?? (cin.portrait ? 0.94 : 0.8);
  const dH = 1 / (2 * tanH * fill);
  const dW = SLIDE.aspect / (2 * tanH * aspect * fill);
  const d = (cin.portrait ? dW : dH) * (1 - 0.04 * (o.push ?? 0));
  const lift = (o.lift ?? (cin.portrait ? 0.06 : 0.07)) * 2 * tanH * d;
  const p = SLIDE_STAGE.clone();
  cin.shot(new THREE.Vector3(p.x, p.y - lift, p.z + d), new THREE.Vector3(p.x, p.y - lift, p.z), { fov, aperture: 0, focus: d });
}

// ---------------------------------------------------------------- build
export async function buildChorus(ctx: SectionCtx, T: ChorusTimes, id: 'ch1' | 'ch2'): Promise<Chorus> {
  const { cin, group } = ctx;
  await loadFilmFonts();
  const P = await Parlour.create(cin, { mode: 'film' });
  group.add(P.group);
  const crooner = new AlPerson('crooner', { mode: 'film', env: cin.envMap });
  group.add(crooner.group);
  await crooner.ready;
  crooner.speak(T.lead);
  const quartet = new AlQuartet({ mode: 'film', env: cin.envMap });
  group.add(quartet.group);
  await quartet.ready;
  quartet.asides(T.backing);
  const film = new FilmStock(group, { seed: id === 'ch1' ? 21 : 22 });
  const card = new TinyCard(group);
  const slides = await chorusSlides(cin, id);
  slideScreen(group);
  lanternCloth(group, SLIDE_STAGE);
  for (const s of Object.values(slides)) {
    s.projected.position.copy(SLIDE_STAGE);
    group.add(s.projected);
  }
  void Intertitle;
  return { P, crooner, quartet, film, card, slides, T };
}

/** his arms through the chorus: keyed to word times */
export function croonerArms(t: number, keys: [number, ArmPose | ArmMix][]) {
  return armsAt(t, keys);
}

/** where he stands */
export const CROONER_POS = CROONER;
