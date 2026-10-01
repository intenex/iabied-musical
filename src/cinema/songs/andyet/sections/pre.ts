import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import type { SubFrame } from '../../../cinema.ts';
import { frameMarks } from '../../../hud.ts';
import { seg, easeInOutCubic, easeOutExpo, hit, lerp, shake } from '../../../kit/anim.ts';
import { getGodTable, attachGodTable, SEAT_ANGLE, type GodTable, type GodId, type MaskPose } from '../../../heroes/godtable.ts';
import { cardsReady, ObjectionCard, WaxSeal, Hand, HAND_POSES, mixPose, slapMotion, sealMotion, CARDS_LIGHT, GODS, type CardFront, type CardBack } from '../../../heroes/cards.ts';
import { findLine, wordT } from './v1-time.ts';
import { buildCast, poseCast, spotOf, candleClear, GODS6, type Cast } from './v1-stage.ts';
import { PILE, PILE_ORDER, CARD_SCALE } from './pre-pile.ts';
import { chip, tally, type TallyRow } from './v1-hud.ts';
import { PRE } from '../copy.ts';

/**
 * PRE-CHORUS · 56.86–68.80 · "The objection cards" (storyboard-02 PRE-CHORUS).
 * Book: Ch. 1's parable, the gods' objections to the hominid-god ("no
 * armor, no claws, no poison"; "you can't just think your way into orbit";
 * "brains have not been that much of an advantage up until now").
 *
 * Seen over the ape-god's shoulder (the rapper's seat): four gods in turn
 * slap an objection card down in front of his tiny ape piece with a
 * porcelain hand in their colour, their mask lit and leaning in; on each
 * "(Said the …-god)" that god's wax seal drops and presses onto its card.
 *   P1  "No claws? No fangs? That's a snack!" (Said the tiger-god)
 *   P2  "No sting? No shell? No comeback!" (Said the scorpion-god)
 *   P3  "Touch the sky? Baby, I'm three hundred feet!" (Said the redwood-god):
 *       from table height, the grown redwood towers over the card
 *   P4  "Brains? I got none, and I've never been beat!" (Said the bacteria-god):
 *       the frost colony glints across the table
 *   P5  the pile: four sealed cards round the tiny ape; the masks lean in.
 *       Chorus 1 (builder C) opens on this pile (pre-pile.ts exports it).
 *
 * Card words: copy.ts PRE.cards. Rest poses: pre-pile.ts. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning (seconds unless noted)
/** each cut lands this long before its taunt's first word */
const CUT_LEAD = 0.1;
/** a card slaps down this long after its taunt's first word ("No…", "Touch…", "Brains…") */
const SLAP_LAG = 0.0;
/** the card's flight time into the slap */
const SLAP_DUR = 0.26;
/** the hand presses the card for HOLD, then lifts away over LIFT */
const HOLD = 0.14;
const LIFT = 0.4;
/** P3: the cut up to the towering redwood comes this long after "Touch"; back to the card this long before the seal */
const REDWOOD_AFTER = 1.2;
const SEAL_BACK = 0.6;
/** the pile shot (P5) starts this long after the last seal */
const PILE_AFTER = 0.2;
/** god hands: metres per hand unit (a hand is ~1.7 units, wrist to elbow included) */
const HAND_SCALE = 0.21;
/** where each card flies in from, in card units: up and back toward its god's seat */
const FROM_OUT = 3.2;
const FROM_UP = 2.6;
const GRADE = { bloom: 0.42, bloomRadius: 0.85, halation: 0.32, vignette: 0.45, grain: 0.06, contrast: 1.07 };

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const outOf = (g: GodId | 'ape') => {
  const a = SEAT_ANGLE[g];
  return V(Math.sin(a), 0, Math.cos(a));
};

interface PT {
  t0: number;
  t1: number;
  /** each taunt's first word (the slap), in PILE_ORDER */
  slap: number[];
  /** each "(Said the …-god)" god word (the seal) */
  seal: number[];
  /** each taunt's last word */
  end: number[];
}
let T: PT;

function preTimes(ctx: SectionCtx): PT {
  const taunts = [
    ['"No claws? No fangs? That\'s a snack!"', 'no', 56.98, 'snack', 58.54],
    ['"No sting? No shell? No comeback!"', 'no', 59.6, 'comeback', 60.82],
    ['"Touch the sky? Baby, I\'m three hundred feet!"', 'touch', 62.16, 'feet', 64.18],
    ['"Brains? I got none, and I\'ve never been beat!"', 'brains', 65.58, 'beat', 67.2],
  ] as const;
  const saids = [
    ['(Said the tiger-god)', 'tigergod', 59.2],
    ['(Said the scorpion-god)', 'scorpiongod', 61.7],
    ['(Said the redwood-god)', 'redwoodgod', 64.94],
    ['(Said the bacteria-god)', 'bacteriagod', 67.82],
  ] as const;
  const [t0, t1] = ctx.clock.range('pre1');
  return {
    t0,
    t1,
    slap: taunts.map(([l, w, fb]) => wordT(findLine(ctx, 'pre1', l), w, fb)),
    end: taunts.map(([l, , , w, fb]) => wordT(findLine(ctx, 'pre1', l), w, fb)),
    seal: saids.map(([l, w, fb]) => wordT(findLine(ctx, 'pre1', l), w, fb)),
  };
}

type Shot = 0 | 1 | 2 | 3 | 4;
function shotAt(t: number): Shot {
  if (t < T.slap[1] - CUT_LEAD) return 0;
  if (t < T.slap[2] - CUT_LEAD) return 1;
  if (t < T.slap[3] - CUT_LEAD) return 2;
  if (t < T.seal[3] + PILE_AFTER) return 3;
  return 4;
}

interface World {
  gt: GodTable;
  cast: Cast;
  cards: ObjectionCard[];
  seals: WaxSeal[];
  hands: Hand[];
}
let W: World;

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
}
const mixCam = (a: Cam, b: Cam, u: number): Cam => ({
  pos: a.pos.clone().lerp(b.pos, u),
  tgt: a.tgt.clone().lerp(b.tgt, u),
  fov: lerp(a.fov, b.fov, u),
  ap: lerp(a.ap, b.ap, u),
  focus: a.focus !== undefined && b.focus !== undefined ? lerp(a.focus, b.focus, u) : undefined,
});

/**
 * Over the ape-god's shoulder, down onto card i as it lands: the card large
 * and readable, the tiny ape and the earlier cards beside it. `push` (0..1)
 * moves in toward the seal corner for "(Said the …-god)".
 */
function cardCam(i: number, P: boolean, push: number, sealPush: number): Cam {
  const card = PILE[i].pos;
  const ape = spotOf('ape').pos;
  const o = outOf('ape');
  const right = V(o.z, 0, -o.x);
  const c = card.clone().lerp(ape, 0.15).setY(0.02);
  const pos = c.clone().addScaledVector(o, lerp(0.36, 0.3, push)).addScaledVector(right, (PILE[i].pos.clone().sub(ape).dot(right) > 0 ? 0.16 : -0.16)).setY(lerp(0.78, 0.66, push));
  const seal = W.cards[i].facePoint(0.78, 0.18);
  const tgt = c.clone().lerp(seal, 0.55 * sealPush);
  const near = pos.clone().lerp(seal.clone().add(V(0, 0.22, 0)).addScaledVector(o, 0.2), 0.45 * sealPush);
  return { pos: near, tgt, fov: P ? 56 : 40, ap: 0.005, focus: near.distanceTo(tgt) };
}

function poseCamera(ctx: SectionCtx, sub: SubFrame, s: Shot) {
  const t = sub.t;
  const P = ctx.cin.portrait;
  let cam: Cam;
  let kick = 0;
  if (s === 4) {
    // the pile: crane up over the four sealed cards round the tiny ape, the masks leaning in beyond
    const ape = spotOf('ape').pos;
    const o = outOf('ape');
    const u = easeOutExpo(seg(t, T.seal[3] + PILE_AFTER, T.t1 + 0.2));
    const c = ape.clone().addScaledVector(o, -0.24).setY(0.03);
    const a = { pos: c.clone().addScaledVector(o, 0.5).setY(0.72), tgt: c.clone(), fov: P ? 64 : 46, ap: 0.004 };
    const b = { pos: c.clone().addScaledVector(o, 0.32).setY(1.15), tgt: c.clone().addScaledVector(o, -0.04), fov: P ? 60 : 42, ap: 0.003 };
    cam = mixCam(a, b, u);
  } else if (s === 2 && t > T.slap[2] + REDWOOD_AFTER && t < T.seal[2] - SEAL_BACK) {
    // "three hundred feet": at the redwood's foot, looking up its full height
    const rw = spotOf('redwood').pos;
    const o = outOf('redwood');
    const sd = V(o.z, 0, -o.x);
    const u = easeInOutCubic(seg(t, T.slap[2] + REDWOOD_AFTER, T.seal[2] - SEAL_BACK));
    const pos = rw.clone().addScaledVector(o, -0.55).addScaledVector(sd, 0.18).setY(0.05);
    const tgt = rw.clone().setY(lerp(0.35, 1.25, u));
    cam = { pos, tgt, fov: P ? 76 : 62, ap: 0.003, focus: pos.distanceTo(rw.clone().setY(0.4)) };
    kick = 0.4 * hit(t, T.slap[2] + REDWOOD_AFTER, 0.1);
  } else {
    const i = s;
    const push = easeInOutCubic(seg(t, T.slap[i] - 0.3, T.seal[i] + 0.5));
    const sp = easeInOutCubic(seg(t, T.seal[i] - 0.45, T.seal[i] + 0.1)) * (1 - easeInOutCubic(seg(t, T.seal[i] + 0.35, T.seal[i] + 0.8)));
    cam = cardCam(i, P, push, sp);
    kick = hit(t, T.slap[i] + SLAP_LAG, 0.12) + 0.4 * hit(t, T.seal[i], 0.1);
  }
  ctx.cin.shot(cam.pos.clone().add(shake(t, 0.002 + 0.01 * kick, 23)), cam.tgt, { fov: cam.fov, aperture: cam.ap, focus: cam.focus });
}

// ---------------------------------------------------------------- the masks
function masks(t: number, s: Shot): Partial<Record<GodId, MaskPose>> {
  const m: Partial<Record<GodId, MaskPose>> = {};
  for (const g of GODS6) m[g] = { light: 0.55, peer: 0.2 };
  PILE_ORDER.forEach((g, i) => {
    const speak = seg(t, T.slap[i] - 0.4, T.slap[i]) * (1 - seg(t, T.seal[i] + 0.3, T.seal[i] + 0.8));
    m[g] = { light: 0.55 + 0.45 * speak, lean: 0.55 * speak + 0.25 * hit(t, T.seal[i], 0.2), laugh: 0.35 * speak * seg(t, T.end[i] - 0.3, T.end[i]), peer: 0.2 };
  });
  if (s === 4) {
    const k = seg(t, T.seal[3] + PILE_AFTER, T.t1);
    for (const g of GODS6) m[g] = { ...m[g], lean: Math.max(m[g]!.lean ?? 0, 0.45 * k), peer: 0.5 * k, turnTo: spotOf('ape').pos, turn: k };
  }
  return m;
}

// ---------------------------------------------------------------- the section
let buildP: Promise<void> | null = null;
async function build(ctx: SectionCtx) {
  const gt = await getGodTable(ctx);
  await cardsReady();
  const cast = buildCast(ctx.group);
  const cards: ObjectionCard[] = [];
  const seals: WaxSeal[] = [];
  const hands: Hand[] = [];
  for (const g of PILE_ORDER) {
    const spec = PRE.cards[g as keyof typeof PRE.cards];
    const card = new ObjectionCard(spec.front as CardFront, spec.back as CardBack);
    const seal = new WaxSeal(g);
    card.sealAnchor.add(seal.group);
    const enamel = GODS[g].enamel;
    const hand = new Hand('god', { tint: [0.12 + 0.75 * enamel[0], 0.12 + 0.75 * enamel[1], 0.12 + 0.75 * enamel[2]] });
    ctx.group.add(card.group, hand.group);
    cards.push(card);
    seals.push(seal);
    hands.push(hand);
  }
  W = { gt, cast, cards, seals, hands };
}

const section: CinemaSection = {
  samples: 8,
  shutter: 0.4,

  // setup stays light (the 30 s setup budget is shared with every other section's heavy
  // work); the table, the pieces and the cards are built on this section's first frame
  setup(ctx) {
    T = preTimes(ctx);
  },

  async prepare(ctx) {
    if (!W) {
      buildP ??= build(ctx);
      await buildP;
    }
  },

  update(ctx, sub) {
    if (!W) return;
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(t);
    attachGodTable(W.gt, ctx);
    CARDS_LIGHT.set({ time: t, flare: 0 });
    // the pieces as verse 1 left them: the redwood grown, the colony spread
    poseCast(W.cast, t, { redwood: { grow: 1 }, bacteria: { spread: 1 } });
    // cards, seals, hands
    PILE_ORDER.forEach((g, i) => {
      const card = W.cards[i];
      const rest = PILE[i];
      const tl = T.slap[i] + SLAP_LAG;
      const o = outOf(g);
      card.group.visible = t > tl - SLAP_DUR - 0.05;
      card.set({ ...slapMotion(t, tl, rest, { from: { x: o.x * FROM_OUT, y: FROM_UP, z: o.z * FROM_OUT }, dur: SLAP_DUR, spin: 0.35 }), scale: CARD_SCALE, flip: 0, dim: 0 });
      W.seals[i].set(sealMotion(t, T.seal[i]));
      // the god's hand rides the card down, presses, lifts away toward its seat
      const hand = W.hands[i];
      const vis = t > tl - SLAP_DUR - 0.05 && t < tl + HOLD + LIFT;
      hand.group.visible = vis;
      if (vis) {
        const lift = easeInOutCubic(seg(t, tl + HOLD, tl + HOLD + LIFT));
        hand.set({ pose: mixPose(HAND_POSES.slap, HAND_POSES.rest, lift), time: t });
        const g0 = hand.group;
        g0.scale.setScalar(HAND_SCALE);
        // fingers point from the god's seat toward the table centre, palm down
        g0.rotation.set(0, Math.atan2(-o.x, -o.z), 0);
        g0.rotateX(0.12 - 0.5 * lift);
        g0.position.set(0, 0, 0);
        g0.updateMatrixWorld(true);
        const palm = V(0, -0.1, 0.42).applyMatrix4(g0.matrixWorld);
        const c = card.center();
        const away = o.clone().multiplyScalar(0.55 * lift).add(V(0, 0.35 * lift, 0));
        g0.position.copy(c.add(V(0, 0.006, 0)).sub(palm).add(away));
      }
    });
    poseCamera(ctx, sub, s);
    W.gt.update({ t, masks: masks(t, s), candles: 0.95, moonShaft: 0.35, dust: 0.7, candleVisible: candleClear(cin) });
    const G = cin.grade;
    Object.assign(G, GRADE);
    const slapFlash = T.slap.reduce((a, x) => a + hit(t, x + SLAP_LAG, 0.1), 0);
    G.flash = 0.05 * slapFlash;
    G.flashColor = [1, 0.85, 0.6];
    cin.scene.background = new THREE.Color(0x030305);
  },

  hud(ctx, t) {
    if (!W) return;
    const cin = ctx.cin;
    frameMarks(cin.hud, cin.W, cin.H, 0.55);
    const s = shotAt(t);
    // "three hundred feet": a ruler up the redwood
    if (s === 2 && t > T.slap[2] + REDWOOD_AFTER && t < T.seal[2] - SEAL_BACK) {
      const rw = spotOf('redwood').pos;
      const p0 = cin.project(rw.clone().setY(0.06));
      const p1 = cin.project(W.cast.pieces.redwood.anchor('top'));
      const a = seg(t, T.slap[2] + REDWOOD_AFTER, T.slap[2] + REDWOOD_AFTER + 0.2);
      const x = Math.max(p0.x, p1.x) + 70;
      const c = cin.hud;
      c.save();
      c.globalAlpha = a;
      c.strokeStyle = '#A8C25A';
      c.lineWidth = 1.5;
      const y0 = p0.y;
      const y1 = lerp(p0.y, p1.y, easeOutExpo(seg(t, T.slap[2] + REDWOOD_AFTER, T.slap[2] + REDWOOD_AFTER + 0.6)));
      c.beginPath();
      c.moveTo(x, y0);
      c.lineTo(x, y1);
      c.stroke();
      for (let k = 0; k <= 10; k++) {
        const yy = lerp(y0, p1.y, k / 10);
        if ((yy - y1) * (yy - y0) > 0) continue;
        c.beginPath();
        c.moveTo(x - (k % 5 ? 6 : 12), yy);
        c.lineTo(x, yy);
        c.stroke();
      }
      c.restore();
      chip(cin, x + 14, y1 + 6, PRE.redwood.ruler, null, a, '#A8C25A', cin.portrait ? 1.6 : 1.5);
    }
    // the objections so far, top left: each god's row lands with its card and turns SEALED with its seal
    const rows: TallyRow[] = PILE_ORDER.map((g, i) => ({
      key: g,
      name: PRE.hud.gods[g],
      weapon: t >= T.seal[i] ? PRE.hud.sealed : PRE.hud.objects,
      at: T.slap[i],
      hot: seg(t, T.slap[i] - 0.05, T.slap[i] + 0.1) * (1 - seg(t, T.seal[i] + 0.6, T.seal[i] + 1.0)),
    }));
    tally(cin, t, PRE.hud.title, PRE.hud.sub, rows, 1, 64, cin.portrait ? 150 : 86);
  },

  lyrics(ctx, _t): LyricLook {
    const P = ctx.cin.portrait;
    // the taunts are the gods' choir: display caps, low over the near table; the attributions echo under
    return { theme: 'night', font: 'display', place: P ? 0.84 : 'low', scale: P ? 0.9 : 0.95 };
  },
};
export default section;
