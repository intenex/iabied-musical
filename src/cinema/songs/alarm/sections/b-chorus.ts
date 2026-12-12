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

// ---------------------------------------------------------------- the lantern slides on a phone (sweep 10, round 7)
/** `?alhung=0` (or `--q '&alhung=0'`): the slides in 9:16 as before round 7 (no pole, no hem, the old camera) */
export const AL_HUNG = typeof location === 'undefined' || !/[?&]alhung=0(&|$)/.test(location.search);
/**
 * THE SLIDES IN 9:16 (ch1 48.1-57.4, ch2 98.2-103.6): the picture and its read-along as one block on the hung sheet.
 * The read-along keeps its one place through the chorus (each section's `lyrics()`), so the block is composed by the
 * camera alone: `fill` = the slide's width against the frame's (the picture's window is 0.83 of the slide, so 1.04 is a
 * picture 0.86 of the phone's width), `lift` = how far the picture's centre sits above the frame's (frame heights;
 * negative = lower, toward the read-along); `hotspot` = the projector lamp's hot spot on these shots (at 1 its falloff,
 * sized by the narrow frame's width, left the top and the foot of the tall frame black: no pole, no hem, no room).
 * `before` is the frame until round 7 (`?alhung=0`). 16:9 never reads this.
 */
/** (sweep 10 round 8, critic 8's defect 8) IN THEIR OWN WORDS on chorus 1's slide (53.8-57.4): about 35 words of small
 *  print for 3.6 s, so who said each number did not read. Now each row names its speaker in three or four words
 *  (`SHARED.estimates.rows[].short`) at up to `size`; the finale's easel keeps the long attribution. `?alwho=0` = before */
const AL_WHO = typeof location === 'undefined' || !/[?&]alwho=0(&|$)/.test(location.search);
const WHO_SHORT = { size: 84 };
export const SLIDES_TALL = { fill: 1.04, lift: -0.03, hotspot: 0.4, before: { fill: 0.94, lift: 0.06, hotspot: 1 } };
/**
 * THE SHEET AS A HUNG THING (what the phone's taller frame sees above and below the picture; `lanternCloth` draws it
 * as one more layer over the linen, in 9:16 only, so no 16:9 frame can change). Metres, from the picture's centre:
 *   pole    the wooden pole the sheet is tied to (`y` its centre, `r` its radius)
 *   ties    the cotton tapes that tie the sheet to it (`gap` between them, `w` a tape's width, `drop` how far under
 *           the pole the sheet's top edge hangs at a tie, `sag` how much further it sags midway between two)
 *   cords   the picture cord: from one brass hook on the picture rail down to the pole at `foot` either side (`r` the
 *           cord's radius)
 *   rail    the room's picture rail (`y` its centre, `h` its height); the striped paper above and below it
 *   hem     the sheet's bottom hem (`y` its edge, `h` the doubled band over it); the dark wainscot under it
 *   room    the room's own light, added to the lantern's stray light in the tall frame. On the linen: `top` at the
 *           rail, `bottom` at the hem (the picture's white is about 1.4; the stray light at the picture's edge is
 *           SCREEN_CLOTH.spill). `wall`: a lamp turned low on the wall over the sheet, on the paper, the rail, the cord
 *           and the pole (strongest just over the pole, `reach` m to 1/e up the wall). `foot`: on the wainscot. The
 *           film's grade drops anything under about 0.012 to black, so these are what keeps the room in the picture
 *   tones   paper, wood (rail and wainscot), pole, brass, cord (linear RGB before the film's grade; kept near the
 *           linen's own hue: this deep in the grade's toe a strong hue goes to pure red)
 * Every 16:9 frame ends inside the sheet: ch1 and ch2 see 0.51 over the picture's centre and 0.68 under it, v1's ETHYL
 * 0.57 over and 0.86 under (v1 hangs its sheet lower and higher: `v1.ts` SLIDE_SHEET). No time term: nothing moves.
 */
export const HUNG = {
  pole: { y: 0.62, r: 0.016 },
  ties: { gap: 0.24, w: 0.014, drop: 0.012, sag: 0.014 },
  cords: { foot: 0.46, r: 0.0028 },
  rail: { y: 0.97, h: 0.05 },
  hem: { y: -0.84, h: 0.035 },
  room: { top: 0.012, bottom: 0.008, wall: 0.11, reach: 0.7, foot: 0.14 },
  tones: {
    paper: [0.36, 0.33, 0.29] as [number, number, number],
    wood: [0.25, 0.225, 0.195] as [number, number, number],
    pole: [0.48, 0.4, 0.31] as [number, number, number],
    brass: [1.0, 0.8, 0.5] as [number, number, number],
    cord: [0.9, 0.82, 0.68] as [number, number, number],
  },
};
/** where one sheet hangs, if not at HUNG's heights (v1's ETHYL: its 16:9 frame sees further up and down) */
export type HungAt = { pole?: number; rail?: number; hem?: number; wall?: number; foot?: number };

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
          k.text(AL_WHO ? r.short : r.who, box(k, 0.39, y, 0.54, 0.19), { maxSize: AL_WHO ? WHO_SHORT.size : 64, minSize: 18, align: 'left', maxLines: 3 });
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
/** the hung sheet's layer (HUNG): drawn only by a camera taller than wide (`uTall`), so 16:9 never runs it */
const HUNG_VS = /* glsl */ `uniform float uTall; varying vec2 vP;
  void main(){ vP = position.xy; gl_Position = uTall > 0.5 ? projectionMatrix * modelViewMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`;
const HUNG_FS = /* glsl */ `
  precision highp float;
  varying vec2 vP;                       // metres from the picture's centre
  uniform vec2 uWin; uniform float uRad; // the picture's window (as the cloth's)
  uniform float uSpill, uReach, uRoom, uPitch, uWeave, uFolds, uFoldDepth, uMottle;
  uniform vec3 uTone, uPaper, uWood, uPoleTone, uBrass, uCordTone;
  uniform float uPoleY, uPoleR, uRailY, uRailH, uHemY, uHemH, uTieGap, uTieW, uSag, uDrop, uFoot, uCordR;
  uniform vec2 uWash;                    // the room's own light on the linen at the rail and at the hem
  uniform vec3 uLamp;                    // the wall lamp's light, its reach (m), the light on the wainscot
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
  float sdRound(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
  void main(){
    float px = max(fwidth(vP.x), fwidth(vP.y)) + 1e-6;      // metres a pixel: every edge is one pixel soft
    #define COV(d) clamp(0.5 - (d) / px, 0.0, 1.0)
    #define OVER(c, k) { float k_ = (k); col = col * (1.0 - k_) + (c) * k_; a = a * (1.0 - k_) + k_; }
    // the light in the sheet's plane: the lantern's stray light (as on the cloth) and the room's own
    float dW = sdRound(vP, uWin, uRad);
    float wash = mix(uWash.y, uWash.x, smoothstep(uHemY, uRailY, vP.y));
    float L = uSpill * exp(-max(dW, 0.0) / uReach) + uRoom + wash;
    float Lw = L + uLamp.x * exp(-max(vP.y - uPoleY - 0.1, 0.0) / uLamp.y);  // on the wall, the rail, the cord, the pole
    float Lf = L + uLamp.z;                                                  // on the wainscot
    // the linen (the cloth's own weave, folds and uneven tone)
    vec2 w = vP / uPitch;
    float fine = 1.0 - smoothstep(0.2, 0.42, max(fwidth(w.x), fwidth(w.y)));
    float bump = abs(sin(w.x * 3.14159265) * sin(w.y * 3.14159265)) * (0.5 + h21(floor(w)));
    float thread = (vn(vec2(vP.x * 130.0, vP.y * 1.7)) + vn(vec2(vP.x * 1.7 + 11.0, vP.y * 130.0))) - 1.0;
    float wv = 1.0 + uWeave * (bump / 0.405 - 1.0 + thread) * fine;
    float fold = vn(vec2(vP.x * uFolds / 6.0 + 3.0 + 0.25 * vn(vec2(vP.y * 0.8, 5.0)), vP.y * 0.22)) - 0.5;
    vec3 linen = uTone * wv * (1.0 + 2.0 * uFoldDepth * fold) * (1.0 + uMottle * (vn(vP * 1.3 + 9.0) - 0.5));
    // the sheet's edges: its top hangs from a tie every uTieGap and sags between two; its hem wanders a little
    float k = vP.x / uTieGap - 0.5;
    float kc = floor(k + 0.5);
    float tieX = (kc + 0.5) * uTieGap;
    float sagU = 0.5 - 0.5 * cos(6.2831853 * k);
    float topEdge = uPoleY - uPoleR - uDrop - uSag * sagU * (0.7 + 0.6 * h21(vec2(floor(k), 3.0)));
    float hemEdge = uHemY + 0.02 * (vn(vec2(vP.x * 2.6, 2.0)) - 0.5) + 0.008 * (vn(vec2(vP.x * 7.0, 6.0)) - 0.5);
    vec3 col = vec3(0.0); float a = 0.0;
    // ---- on the sheet (nothing inside the picture's window)
    float onSheet = smoothstep(-0.004, 0.02, dW);
    col += linen * wash * onSheet;                                               // the room's light on the linen
    float below = max(topEdge - vP.y, 0.0);
    float rx = (vP.x - tieX) / (0.01 + 0.16 * below);
    float ridge = exp(-rx * rx) * exp(-below / 0.22);
    col += linen * L * 0.22 * ridge * onSheet;                                   // pulled taut under each tie
    OVER(vec3(0.0), 0.2 * sagU * exp(-below / 0.14) * onSheet)                   // slack between two
    float topBand = topEdge - 0.6 * uHemH, hemBand = hemEdge + uHemH;
    col += linen * L * (0.3 * COV(topBand - vP.y) + 0.6 * COV(vP.y - hemBand));  // the hems: the linen doubled
    float dash = step(fract(vP.x / 0.007), 0.62) * (1.0 - smoothstep(0.0015, 0.0035, px));
    OVER(vec3(0.0), 0.4 * dash * max(COV(abs(vP.y - topBand - 0.003) - 0.0008), COV(abs(vP.y - hemBand + 0.004) - 0.0012)))
    OVER(vec3(0.0), 0.3 * COV(abs(vP.y - hemBand - 0.0015) - 0.0015) * onSheet)   // the fold's own shadow line
    // ---- the wall over the sheet: striped paper, the picture rail; lit from the lantern, so shadows lie upward
    vec2 hook = vec2(0.0, uRailY - 0.5 * uRailH - 0.05);                         // the hook's ring
    vec2 c0 = hook - vec2(0.0, 0.011), fa = vec2(-uFoot, uPoleY + 0.6 * uPoleR), fb = vec2(uFoot, uPoleY + 0.6 * uPoleR);
    float dCord = min(sdSeg(vP, c0, fa), sdSeg(vP, c0, fb)) - uCordR;
    vec2 sh = vP - vec2(0.0, 0.016);
    float dCordSh = min(sdSeg(sh, c0, fa), sdSeg(sh, c0, fb)) - uCordR;
    float s = abs(fract(vP.x / 0.13 + 0.5) - 0.5) * 2.0;
    float stripe = mix(1.0, 0.68, smoothstep(0.56, 0.6, s)) * (1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.025, abs(s - 0.47))));
    float ao = 1.0 - 0.55 * (1.0 - smoothstep(0.0, 0.035, vP.y - topEdge));      // the sheet's shadow
    float py = (vP.y - uPoleY - 0.02) / 0.03;
    ao *= 1.0 - 0.5 * exp(-py * py);             // the pole's
    ao *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.06, vP.y - uRailY - 0.5 * uRailH)) * step(uRailY, vP.y);  // the rail's
    ao *= 1.0 - 0.4 * (1.0 - smoothstep(0.0, 0.01, dCordSh));                    // the cords'
    vec3 wall = uPaper * stripe * (0.93 + 0.14 * vn(vP * 11.0)) * Lw * 0.85 * ao;
    float rn = (vP.y - uRailY) / (0.5 * uRailH);                                 // the rail's profile: fillet, cove, bead
    float bn = (rn - 0.55) / 0.45;
    float bead = sqrt(max(1.0 - bn * bn, 0.0));
    float prof = rn > 0.1 ? 0.25 + 0.75 * bead * (0.75 - 0.25 * bn) : rn > -0.6 ? 0.3 + 0.5 * smoothstep(0.1, -0.55, rn) : 0.85;
    prof *= (1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.08, abs(rn - 0.1)))) * (1.0 - 0.4 * (1.0 - smoothstep(0.0, 0.06, abs(rn + 0.6))));
    vec3 rail = uWood * (0.8 + 0.4 * vn(vec2(vP.x * 5.0, vP.y * 260.0))) * Lw * prof * 2.6;
    wall = mix(wall, rail, COV(abs(vP.y - uRailY) - 0.5 * uRailH));
    OVER(wall, COV(topEdge - vP.y))
    // ---- the wainscot under the hem: dark boards, the hem's shadow on them (the room's light comes from above)
    float bx = fract(vP.x / 0.115 + 0.5);
    float groove = 1.0 - 0.7 * (1.0 - smoothstep(0.0008, 0.0035, min(bx, 1.0 - bx) * 0.115));
    vec3 boards = uWood * 1.5 * (0.9 + 0.2 * vn(vec2(vP.x * 70.0, vP.y * 2.5))) * (0.92 + 0.16 * h21(vec2(floor(vP.x / 0.115 + 0.5), 4.0))) * groove * Lf * (1.0 - 0.7 * (1.0 - smoothstep(0.0, 0.07, hemEdge - vP.y)));
    OVER(boards, COV(vP.y - hemEdge))
    // ---- the brass hook over the rail, its ring, the cord down to the pole either side
    float hx = (vP.x + 0.002) / 0.003;
    vec3 brass = uBrass * Lw * (0.55 + 0.9 * exp(-hx * hx));
    OVER(brass, max(COV(sdRound(vP - vec2(0.0, uRailY - 0.012), vec2(0.007, 0.5 * uRailH + 0.02), 0.004)), COV(abs(length(vP - hook) - 0.011) - 0.0026)))
    float cr = clamp(dCord / uCordR + 1.0, 0.0, 1.0);
    float twist = 1.0 + 0.2 * sin(vP.y * 1800.0) * (1.0 - smoothstep(0.0006, 0.0012, px));
    OVER(uCordTone * Lw * twist * (0.55 + 0.45 * (1.0 - cr * cr)), COV(dCord))
    // ---- the pole (a round of stained wood), the cord's turns round it, the tapes over it
    float pn = (vP.y - uPoleY) / uPoleR;
    float cyl = sqrt(max(1.0 - pn * pn, 0.0));
    float ph = (pn - 0.42) / 0.16;
    vec3 pole = uPoleTone * (0.8 + 0.4 * vn(vec2(vP.x * 9.0, vP.y * 300.0))) * Lw * (0.18 + 0.82 * cyl * (0.8 + 0.2 * pn) + 0.6 * exp(-ph * ph));
    OVER(pole, COV(abs(vP.y - uPoleY) - uPoleR))
    float on = (vP.y - uPoleY) / (uPoleR + 0.002);                               // (what lies on the pole stands 2 mm proud)
    float ocyl = sqrt(max(1.0 - on * on, 0.0));
    float turns = 0.5 + 0.3 * abs(sin(vP.x * 3.14159265 / 0.0056));
    OVER(uCordTone * Lw * turns * (0.25 + 0.75 * ocyl), COV(abs(abs(vP.x) - uFoot) - 0.0084) * COV(abs(vP.y - uPoleY) - uPoleR - 0.002))
    float tx = abs(vP.x - tieX);
    float tieTop = uPoleY + uPoleR + 0.002, tieBot = uPoleY - uPoleR - uDrop - 0.03;
    float tsh = vP.y > uPoleY - uPoleR ? 0.25 + 0.75 * ocyl * (0.85 + 0.15 * on) : 0.7 + 0.3 * smoothstep(0.0, 0.02, uPoleY - uPoleR - vP.y);
    vec3 tape = uTone * wv * (L * 1.3 + uSpill * exp(-max(dW, 0.0) / uReach) + uRoom) * tsh * (0.82 + 0.18 * smoothstep(0.5 * uTieW, 0.5 * uTieW - 0.002, tx));
    OVER(tape, COV(tx - 0.5 * uTieW) * COV(vP.y - tieTop) * COV(tieBot - vP.y))
    gl_FragColor = vec4(col, a);
  }`;
/**
 * the linen sheet's layers in front of a projected picture at `at` (see SCREEN_CLOTH), and the sheet as a hung thing
 * for the tall frame (see HUNG; `hung` moves its pole, rail and hem for this sheet); nothing when `?alscreen=0`
 */
export function lanternCloth(parent: THREE.Object3D, at: THREE.Vector3, hung: HungAt = {}) {
  if (!AL_SCREEN) return null;
  const C = SCREEN_CLOTH;
  const g = new THREE.Group();
  g.name = 'al-lantern-cloth';
  const geo = new THREE.PlaneGeometry(C.size, C.size);
  if (AL_HUNG) {
    const H = HUNG;
    const v3 = (c: [number, number, number]) => ({ value: new THREE.Vector3(...c) });
    const m = new THREE.ShaderMaterial({
      vertexShader: HUNG_VS,
      fragmentShader: HUNG_FS,
      uniforms: {
        uTall: { value: 0 },
        uWin: { value: new THREE.Vector2(SLIDE.aspect * 0.415, 0.4) }, uRad: { value: 0.09 },
        uSpill: { value: C.spill }, uReach: { value: C.reach }, uRoom: { value: C.room }, uPitch: { value: C.weave.pitch },
        uWeave: { value: C.weave.depth }, uFolds: { value: C.folds.across }, uFoldDepth: { value: C.folds.depth }, uMottle: { value: C.mottle },
        uTone: v3(C.tone), uPaper: v3(H.tones.paper), uWood: v3(H.tones.wood), uPoleTone: v3(H.tones.pole), uBrass: v3(H.tones.brass), uCordTone: v3(H.tones.cord),
        uPoleY: { value: hung.pole ?? H.pole.y }, uPoleR: { value: H.pole.r }, uRailY: { value: hung.rail ?? H.rail.y }, uRailH: { value: H.rail.h },
        uHemY: { value: hung.hem ?? H.hem.y }, uHemH: { value: H.hem.h }, uTieGap: { value: H.ties.gap }, uTieW: { value: H.ties.w },
        uSag: { value: H.ties.sag }, uDrop: { value: H.ties.drop }, uFoot: { value: H.cords.foot }, uCordR: { value: H.cords.r },
        uWash: { value: new THREE.Vector2(H.room.top, H.room.bottom) },
        uLamp: { value: new THREE.Vector3(hung.wall ?? H.room.wall, H.room.reach, hung.foot ?? H.room.foot) },
      },
      transparent: true,
      depthWrite: false,
      // what covers the linen (wall, pole, cord) goes over it; the light on the linen adds (alpha 0)
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const mesh = new THREE.Mesh(geo, m);
    mesh.name = 'al-hung-sheet';
    mesh.renderOrder = 22;
    mesh.position.z = 0.001;
    // drawn by a tall camera only: a pure function of the frame's shape, so every 16:9 frame is as it was
    mesh.onBeforeRender = (_r, _s, cam) => {
      m.uniforms.uTall.value = (cam as THREE.PerspectiveCamera).aspect < 1 ? 1 : 0;
      m.uniformsNeedUpdate = true;
    };
    g.add(mesh);
  }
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
 * Shoot the projected slides: the camera square on the lantern's screen. 16:9: the slide fills `fill` of the frame's
 * height and is lifted by `lift` (frame fractions) so the sing-along sits clear below. 9:16: SLIDES_TALL (the slide
 * against the frame's width, the picture low enough to make one block with its read-along; `?alhung=0` = its `before`).
 */
export function shootSlides(cin: Cinema, o: { fill?: number; lift?: number; push?: number } = {}) {
  const fov = 30;
  const tanH = Math.tan(((fov * Math.PI) / 180) / 2);
  const aspect = cin.W / cin.H;
  const tall = cin.portrait ? (AL_HUNG ? SLIDES_TALL : SLIDES_TALL.before) : null;
  // the distance at which the slide (SLIDE.aspect × 1) fills `fill` of the frame
  const fill = tall ? tall.fill : o.fill ?? 0.8;
  const dH = 1 / (2 * tanH * fill);
  const dW = SLIDE.aspect / (2 * tanH * aspect * fill);
  const d = (cin.portrait ? dW : dH) * (1 - 0.04 * (o.push ?? 0));
  const lift = (tall ? tall.lift : o.lift ?? 0.07) * 2 * tanH * d;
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
