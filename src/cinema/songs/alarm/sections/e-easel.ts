import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { drawDecoFrame, drawMonogram } from '../../../heroes/al-film.ts';
import { SHARED, E_FINAL } from '../copy.ts';
import { AL } from '../palette.ts';
import { mkCanvas, mkTexture, paperGround, inkTexture, signText, rng, rgba } from './e-art.ts';

/**
 * THE ANNUNCIATOR EASEL (builder E; the final). Vaudeville houses stood a gilt easel at the side of the stage with
 * a card naming each act; here it flips its own cards over the top, on the sung words, as theatre magic:
 *   0 ACT      LIVE ON STAGE · THE CROONER · and his calmest chorus   (from the follow-spot's snap)
 *   1 TEENY    A TEENY CHANCE · that AI kills us all                   ("teeny")
 *   2 NUMBERS  SHARED.estimates: each number with who said it; a bulb beside each row lights on its sung word
 *              ("ten" lights the two 10s, "twenty" the 1 IN 5), all three flash on "between"
 *   3 TINY     a vast deco card holding the tiniest type: SHARED.calm   ("calmest")
 * The cards are printed showcards (cream board, letterpress black and red, a deco keyline as the film's intertitles
 * have, the TT monogram), hung on two brass rings from the easel's crossbar and resting on its ledge.
 *
 *   const ea = await Easel.create(cin)            // setup
 *   group.add(ea.group); ea.group.position/rotation   (metres; origin on the floor between the front feet, facing +z)
 *   ea.flips = [t1, t2, t3]                        // card k flips over at flips[k-1] (word times)
 *   ea.bulbs = [[tRow0, tRow1, tRow2], tAll]       // when each numbers-card bulb lights, and the all-flash
 *   ea.update(t)                                   // pure
 *   ea.cardCentre(k, out?) → world centre of card k's face (for framing); ea.cardSize = { w, h }
 *   ea.flipping(t) → true while a card is in the air (a short shutter)
 */

export const EASEL = {
  /** the card (m) */
  W: 0.84,
  H: 1.08,
  /** the card's bottom rests on the ledge at this height (m) */
  LEDGE: 0.98,
  /** the cards lean back on the easel by this much (rad) */
  LEAN: 0.12,
  /** a flipped card hangs behind at this angle from vertical (rad; it rests against the back leg) */
  BACK: 0.36,
  /** a flip's duration (s): quick, so the card's back crosses the top of a close frame in two or three frames (at
   *  0.46 with a smoothstep it hung over the frame's top edge for ~5 frames, F4 181.97-182.13) */
  FLIP: 0.3,
  /** px per metre of the card faces */
  PPM: 1400,
  /** (mv7) how the cards hang: every card pivots on the crossbar's axis, threaded on two brass rings round the bar as a
   *  flip chart's pages are. A card's top edge is `top` below the axis; resting cards stack `space` apart, the front
   *  stack from `base` in front of the axis and the flipped pile from `base` behind it; a flipping card's top slides
   *  round the rings from the front of the stack to the back of the pile as it goes over (eyelets punched where the
   *  rings pass). `ring`/`tube`: the rings' radius and wire (m), at x = ±ringX. Sweep 6 hung each card on its own
   *  pivot 12 mm in front of the last with its own small rings: the rings cut the neighbouring cards, card 0's rings
   *  missed the bar, and a flipped card crossed the next card 2.4 cm under its top (collide/16.md rows 10-17, 19, 26) */
  HANG: { top: 0.024, base: 0.006, space: 0.008, ring: 0.046, tube: 0.0045, ringX: 0.28 },
};

const INK = '#17120E';
const RED = '#A3201C';
const BOARD = '#EFE5CB';

function cardBase(seed: number): [HTMLCanvasElement, CanvasRenderingContext2D, number, number] {
  const w = Math.round(EASEL.W * EASEL.PPM), h = Math.round(EASEL.H * EASEL.PPM);
  const [cv, c] = mkCanvas(w, h);
  paperGround(c, w, h, { base: BOARD, seed, fox: 0.08, fibre: 0.06 });
  return [cv, c, w, h];
}

function frame(c: CanvasRenderingContext2D, w: number, h: number) {
  const inner = drawDecoFrame(c, w, h, { inset: 0.045, color: INK });
  drawMonogram(c, w - w * 0.1, h - w * 0.1, w * 0.035, INK);
  return inner;
}

function paintAct(): HTMLCanvasElement {
  const [cv, c, w, h] = cardBase(201);
  const b = frame(c, w, h);
  const A = E_FINAL.easel.act;
  signText(c, A.top, { x: b.x, y: b.y + b.h * 0.04, w: b.w, h: b.h * 0.14 }, { id: 'alarm/e/easel/act-top', family: 'Big Shoulders Display', weight: 800, maxSize: b.h * 0.1, minSize: b.h * 0.03, maxLines: 1, tracking: 0.18, upper: true }, { fill: RED });
  // a rule with a diamond
  c.fillStyle = INK;
  c.fillRect(b.x + b.w * 0.2, b.y + b.h * 0.2, b.w * 0.6, b.h * 0.006);
  signText(c, A.name, { x: b.x, y: b.y + b.h * 0.24, w: b.w, h: b.h * 0.42 }, { id: 'alarm/e/easel/act-name', family: 'Big Shoulders Display', weight: 900, maxSize: b.h * 0.3, minSize: b.h * 0.08, maxLines: 2, lineHeight: 0.92, upper: true }, { fill: INK, shade: rgba(RED, 0.9), shadeDepth: 0.045 });
  c.fillRect(b.x + b.w * 0.2, b.y + b.h * 0.7, b.w * 0.6, b.h * 0.006);
  signText(c, A.sub, { x: b.x, y: b.y + b.h * 0.73, w: b.w, h: b.h * 0.2 }, { id: 'alarm/e/easel/act-sub', family: 'Fraunces', weight: 600, italic: true, maxSize: b.h * 0.085, minSize: b.h * 0.03, maxLines: 2 }, { fill: INK });
  inkTexture(c, 0, 0, w, h, { seed: 202, amount: 0.8 });
  return cv;
}

function paintTeeny(): HTMLCanvasElement {
  const [cv, c, w, h] = cardBase(211);
  const b = frame(c, w, h);
  const T = E_FINAL.easel.teeny;
  signText(c, T.big, { x: b.x, y: b.y + b.h * 0.12, w: b.w, h: b.h * 0.5 }, { id: 'alarm/e/easel/teeny-big', family: 'Big Shoulders Display', weight: 900, maxSize: b.h * 0.26, minSize: b.h * 0.08, maxLines: 2, lineHeight: 0.92, upper: true }, { fill: RED, shade: INK, shadeDepth: 0.04 });
  signText(c, T.small, { x: b.x + b.w * 0.1, y: b.y + b.h * 0.66, w: b.w * 0.8, h: b.h * 0.18 }, { id: 'alarm/e/easel/teeny-small', family: 'Fraunces', weight: 700, italic: true, maxSize: b.h * 0.085, minSize: b.h * 0.03, maxLines: 2 }, { fill: INK });
  inkTexture(c, 0, 0, w, h, { seed: 212, amount: 0.8 });
  return cv;
}

/** the numbers card; returns the canvas and each row's bulb centre (card px, from the top-left) */
function paintNumbers(): { cv: HTMLCanvasElement; bulbs: { x: number; y: number }[] } {
  const [cv, c, w, h] = cardBase(221);
  const b = frame(c, w, h);
  const E = SHARED.estimates;
  signText(c, E.head, { x: b.x, y: b.y, w: b.w, h: b.h * 0.17 }, { id: 'alarm/e/easel/num-head', family: 'Big Shoulders Display', weight: 800, maxSize: b.h * 0.06, minSize: b.h * 0.025, maxLines: 2, lineHeight: 1.0, tracking: 0.04, upper: true }, { fill: INK });
  const bulbs: { x: number; y: number }[] = [];
  const top = b.y + b.h * 0.2, rowH = (b.h * 0.8) / E.rows.length;
  E.rows.forEach((r, i) => {
    const y = top + i * rowH;
    // a thin rule between rows
    c.fillStyle = rgba(INK, 0.7);
    c.fillRect(b.x, y, b.w, Math.max(2, h * 0.0018));
    // the bulb's brass cup sits at the left; the card leaves room for it
    const bx = b.x + b.w * 0.07, by = y + rowH * 0.36;
    bulbs.push({ x: bx, y: by });
    c.fillStyle = rgba(INK, 0.85);
    c.beginPath();
    c.arc(bx, by, b.w * 0.045, 0, Math.PI * 2);
    c.fill();
    signText(c, r.n, { x: b.x + b.w * 0.15, y: y + rowH * 0.04, w: b.w * 0.85, h: rowH * 0.5 }, { id: `alarm/e/easel/num-${i}`, family: 'Big Shoulders Display', weight: 900, maxSize: rowH * 0.46, minSize: rowH * 0.15, maxLines: 1, upper: true, align: 'left' }, { fill: RED, shade: INK, shadeDepth: 0.035 });
    signText(c, r.who, { x: b.x + b.w * 0.15, y: y + rowH * 0.52, w: b.w * 0.85, h: rowH * 0.46 }, { id: `alarm/e/easel/who-${i}`, family: 'Fraunces', weight: 600, italic: true, maxSize: rowH * 0.16, minSize: rowH * 0.07, maxLines: 3, align: 'left', lineHeight: 1.08 }, { fill: INK });
  });
  inkTexture(c, 0, 0, w, h, { seed: 222, amount: 0.7 });
  return { cv, bulbs };
}

function paintTiny(): HTMLCanvasElement {
  const [cv, c, w, h] = cardBase(231);
  // the vast frame: three nested deco keylines, the innermost tiny window around the tiniest type
  drawDecoFrame(c, w, h, { inset: 0.04, color: INK });
  drawDecoFrame(c, w, h, { inset: 0.13, color: RED, fans: false });
  drawMonogram(c, w - w * 0.1, h - w * 0.1, w * 0.035, INK);
  const bw = w * 0.34, bh = h * 0.06;
  signText(c, SHARED.calm, { x: (w - bw) / 2, y: (h - bh) / 2, w: bw, h: bh }, { id: 'alarm/e/easel/tiny', family: 'Fraunces', weight: 600, italic: true, maxSize: h * 0.024, minSize: h * 0.01, maxLines: 1 }, { fill: INK });
  inkTexture(c, 0, 0, w, h, { seed: 232, amount: 0.6 });
  return cv;
}

/** (mv7) two punched brass eyelets on a card face where the rings pass through it, `v` m below the card's top */
function punchEyelets(cv: HTMLCanvasElement, v: number) {
  const c = cv.getContext('2d')!;
  const P = EASEL.PPM, y = v * P;
  for (const s of [-1, 1]) {
    const x = (EASEL.W / 2 + s * EASEL.HANG.ringX) * P;
    const g = c.createRadialGradient(x - 3, y - 3, 1, x, y, 0.0095 * P);
    g.addColorStop(0, '#E9CF8A');
    g.addColorStop(0.6, '#B08A3E');
    g.addColorStop(1, '#5E4520');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, 0.0095 * P, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#120D09';
    c.beginPath();
    c.arc(x, y, 0.0062 * P, 0, Math.PI * 2);
    c.fill();
  }
}

function paintBack(k: number): HTMLCanvasElement {
  const w = 256, h = 330;
  const [cv, c] = mkCanvas(w, h);
  c.fillStyle = '#8F877A';
  c.fillRect(0, 0, w, h);
  const R = rng(240 + k);
  for (let i = 0; i < 900; i++) {
    c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)';
    c.fillRect(R() * w, R() * h, 1 + R() * 2, 1);
  }
  // a printer's stamp (an ornament, no words)
  c.strokeStyle = 'rgba(60,40,30,0.5)';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(w / 2, h * 0.8, 22, 0, Math.PI * 2);
  c.stroke();
  return cv;
}

export class Easel {
  readonly group = new THREE.Group();
  readonly cardSize = { w: EASEL.W, h: EASEL.H };
  /** the flip time of card k (k = 1..3 flips card k-1 away to reveal card k) */
  flips: number[] = [Infinity, Infinity, Infinity];
  /** bulb light times on the numbers card: per row, and the all-flash */
  bulbs: { rows: number[]; all: number } = { rows: [Infinity, Infinity, Infinity], all: Infinity };
  private pivots: THREE.Group[] = [];
  private cards: THREE.Mesh[] = [];
  private bulbMats: THREE.MeshStandardMaterial[] = [];
  private bulbParts: THREE.Object3D[] = [];
  private bulbLight: THREE.PointLight;
  private frameGroup = new THREE.Group();

  private constructor(cin: Cinema, faces: HTMLCanvasElement[], bulbs: { x: number; y: number }[]) {
    const env = cin.envMap;
    const brass = new THREE.MeshStandardMaterial({ color: AL.gilt, metalness: 1, roughness: 0.32, envMap: env, envMapIntensity: 0.55 });
    const wood = new THREE.MeshStandardMaterial({ color: '#2A1710', roughness: 0.55, metalness: 0, envMap: env, envMapIntensity: 0.2 });
    // the easel: two front legs, a back leg, a ledge, a crossbar with finials (brass-capped dark wood)
    const legH = 2.32;
    const leg = new THREE.CylinderGeometry(0.022, 0.03, legH, 10);
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(leg, wood);
      m.position.set(s * 0.5, legH / 2 - 0.03, 0.02);
      m.rotation.set(-EASEL.LEAN, 0, -s * 0.06);
      this.frameGroup.add(m);
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.038, 16, 12), brass);
      fin.position.set(s * 0.55, legH - 0.06, -0.26);
      this.frameGroup.add(fin);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.05, 12), brass);
      foot.position.set(s * 0.5, 0.025, 0.12);
      this.frameGroup.add(foot);
    }
    // the back leg: from behind the crossbar down to the floor well behind (it props the easel up)
    {
      const topY = EASEL.LEDGE + EASEL.H + 0.02, topZ = -Math.tan(EASEL.LEAN) * topY - 0.06;
      const a = new THREE.Vector3(0, topY, topZ), b = new THREE.Vector3(0, 0.02, topZ - 0.85);
      const len = a.distanceTo(b);
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, len, 10), wood);
      back.position.copy(a).add(b).multiplyScalar(0.5);
      back.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize());
      this.frameGroup.add(back);
    }
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.09), wood);
    ledge.position.set(0, EASEL.LEDGE - 0.02, 0.0 - Math.tan(EASEL.LEAN) * EASEL.LEDGE + 0.05);
    ledge.rotation.x = -EASEL.LEAN;
    this.frameGroup.add(ledge);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.035, 0.012), brass);
    lip.position.set(0, EASEL.LEDGE + 0.012, ledge.position.z + 0.045);
    lip.rotation.x = -EASEL.LEAN;
    this.frameGroup.add(lip);
    // the crossbar the cards hang from (the card bottoms 5 mm over the ledge), and the two brass rings round it that
    // every card is threaded on
    const HG = EASEL.HANG;
    const topY = EASEL.LEDGE + EASEL.H + HG.top + 0.005;
    const topZ = -Math.tan(EASEL.LEAN) * topY + 0.04;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.14, 12), brass);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, topY, topZ);
    this.frameGroup.add(bar);
    const ringGeo = new THREE.TorusGeometry(HG.ring, HG.tube, 10, 48);
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(ringGeo, brass);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(s * HG.ringX, topY, topZ);
      this.frameGroup.add(ring);
    }
    this.group.add(this.frameGroup);
    // the cards: all on the crossbar's axis (hinge along x), hung in order, card 0 in front
    const boardEdge = new THREE.MeshStandardMaterial({ color: '#BDB29A', roughness: 0.9, envMap: env, envMapIntensity: 0.15 });
    faces.forEach((cv, k) => {
      const piv = new THREE.Group();
      piv.position.set(0, topY, topZ);
      // the eyelets where the rings pass through this card at rest in the front stack
      punchEyelets(cv, Math.sqrt(HG.ring * HG.ring - this.hangZ(k, 0, faces.length) ** 2) - HG.top);
      const face = new THREE.MeshStandardMaterial({ map: mkTexture(cv), roughness: 0.62, metalness: 0, envMap: env, envMapIntensity: 0.18 });
      const backM = new THREE.MeshStandardMaterial({ map: mkTexture(paintBack(k)), roughness: 0.9, envMap: env, envMapIntensity: 0.1 });
      // BoxGeometry material order: +x, -x, +y, -y, +z (front), -z (back)
      const card = new THREE.Mesh(new THREE.BoxGeometry(EASEL.W, EASEL.H, 0.006), [boardEdge, boardEdge, boardEdge, boardEdge, face, backM]);
      card.position.set(0, -EASEL.H / 2 - HG.top, this.hangZ(k, 0, faces.length));
      piv.add(card);
      this.cards.push(card);
      // the numbers card's bulbs (k = 2): brass cups with a glass bulb
      if (k === 2) {
        for (const b of bulbs) {
          const bx = b.x / EASEL.PPM - EASEL.W / 2, by = EASEL.H / 2 - b.y / EASEL.PPM;
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.018, 16), brass);
          cup.rotation.x = Math.PI / 2;
          cup.position.set(bx, by, 0.011);
          card.add(cup);
          this.bulbParts.push(cup);
          const mat = new THREE.MeshStandardMaterial({ color: '#FFF1D0', emissive: new THREE.Color('#FFC774'), emissiveIntensity: 0, roughness: 0.15, metalness: 0, envMap: env, envMapIntensity: 0.6 });
          this.bulbMats.push(mat);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.021, 16, 12), mat);
          bulb.position.set(bx, by, 0.026);
          card.add(bulb);
          this.bulbParts.push(bulb);
        }
      }
      this.pivots.push(piv);
      this.frameGroup.add(piv);
    });
    this.bulbLight = new THREE.PointLight('#FFC774', 0, 1.6, 2);
    this.bulbLight.position.set(-0.2, EASEL.LEDGE + EASEL.H * 0.5, 0.25);
    this.group.add(this.bulbLight);
  }

  static async create(cin: Cinema) {
    const num = paintNumbers();
    return new Easel(cin, [paintAct(), paintTeeny(), num.cv, paintTiny()], num.bulbs);
  }

  /** how far over card k is at t (0 = hanging in front, 1 = landed on the pile behind) */
  private flipE(k: number, t: number) {
    if (k >= this.flips.length) return 0;
    const t0 = this.flips[k];
    if (!(t > t0)) return 0;
    const u = Math.min(1, (t - t0) / EASEL.FLIP);
    // a quick lift, then it falls over the top under its own weight; a smootherstep spends less of the flip mid-turn,
    // where the card's back crosses the top of a close frame
    return u < 1 ? u * u * u * (u * (u * 6 - 15) + 10) : 1;
  }

  /** the hinge angle of card k at t (0 = hanging in front; ≈ −2π + BACK + LEAN = over the top, hanging behind) */
  private angle(k: number, t: number) {
    const e = this.flipE(k, t);
    if (e === 0) return 0;
    const end = -Math.PI * 2 + EASEL.BACK + EASEL.LEAN;
    let a = end * e;
    const s = t - this.flips[k] - EASEL.FLIP;
    // (mv7) it bounces back off the pile, never forward through it (a signed bounce swung its foot 2 cm into the card
    // it landed on)
    if (s > 0) a += 0.07 * Math.exp(-s * 7) * Math.abs(Math.sin(s * 26));
    return a;
  }

  /** card k's offset from the crossbar's axis (m, along its face normal): its place in the front stack, sliding round
   *  the rings to its place at the back of the pile as it flips */
  private hangZ(k: number, t: number, n = this.pivots.length) {
    const HG = EASEL.HANG;
    const front = HG.base + HG.space * (n - 1 - k), back = -(HG.base + HG.space * k);
    return front + (back - front) * this.flipE(k, t);
  }

  flipping(t: number) {
    return this.flips.some((f) => t > f - 0.02 && t < f + EASEL.FLIP + 0.1);
  }

  update(t: number) {
    // cards hang leaning back on the easel (rotation about x: negative tips the bottom forward... the lean is baked
    // into the pivot: a card hangs at -LEAN so it rests against the legs)
    this.pivots.forEach((p, k) => {
      p.rotation.x = -EASEL.LEAN + this.angle(k, t);
      this.cards[k].position.z = this.hangZ(k, t);
    });
    // the easel shivers a hair as each card lands
    let wob = 0;
    for (const f of this.flips) if (t > f + EASEL.FLIP * 0.8) wob += 0.004 * Math.exp(-(t - f - EASEL.FLIP * 0.8) * 6) * Math.sin((t - f) * 30);
    this.frameGroup.rotation.x = wob;
    // bulbs
    let glow = 0;
    this.bulbMats.forEach((m, i) => {
      const t0 = this.bulbs.rows[i];
      let v = t > t0 ? Math.min(1, (t - t0) / 0.06) : 0;
      // the all-flash: three quick pulses
      const ta = this.bulbs.all;
      if (t > ta && t < ta + 0.9) v *= 0.35 + 0.65 * (0.5 + 0.5 * Math.cos((t - ta) * Math.PI * 2 * 3.3));
      // a filament's warm-up flicker at the start
      if (t > t0 && t < t0 + 0.15) v *= 0.6 + 0.4 * Math.sin((t - t0) * 120);
      m.emissiveIntensity = 6 * v;
      glow += v;
    });
    // only while the numbers card faces out (after its flip in, before it flips away); before that its bulbs would
    // poke through the card in front of it. (mv7) From the moment card 1 has swung clear of them until card 2 is
    // nearly down on the pile, where they'd poke into the backs of cards 0 and 1 (all hidden behind the tiny card)
    const showing = t > this.flips[1] && t < this.flips[2] + EASEL.FLIP * 0.5;
    const front = t > this.flips[1] + 0.06 && t < this.flips[2] + EASEL.FLIP * 0.8;
    for (const b of this.bulbParts) b.visible = front;
    this.bulbLight.intensity = showing ? 0.25 * glow : 0;
  }

  /** world centre of card k's face (at rest) */
  cardCentre(_k: number, out = new THREE.Vector3()) {
    const y = EASEL.LEDGE + 0.005 + EASEL.H / 2;
    const z = -Math.tan(EASEL.LEAN) * y + 0.06;
    out.set(0, y, z);
    return this.group.localToWorld(out);
  }
}
