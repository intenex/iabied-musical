import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import type { SubFrame } from '../../../cinema.ts';
import { frameMarks } from '../../../hud.ts';
import { seg, easeInOutCubic, easeOutExpo, hit, lerp, shake } from '../../../kit/anim.ts';
import { getGodTable, attachGodTable, GT, SEAT_ANGLE, type GodTable, type GodId, type MaskPose } from '../../../heroes/godtable.ts';
import { releaseHandKey, CARD_PURE_ON } from './v1.ts';
import { cardsReady, ObjectionCard, WaxSeal, Hand, sealMotion, CARDS_LIGHT, GODS, cardBox, dealMotion, type CardFront, type CardBack } from '../../../heroes/cards.ts';
import { contactCheck, planeBox } from '../../../kit/contact.ts';
import { findLine, wordT } from './v1-time.ts';
import { buildCast, poseCast, spotOf, candleClear, treeFrame, treeLight, GODS6, type Cast } from './v1-stage.ts';
import { PILE, PILE_ORDER, CARD_SCALE } from './pre-pile.ts';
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
/**
 * each god deals its card (heroes/cards.ts dealMotion: the hand swings in holding the card by its edge,
 * lets go just above the table, the card slaps down on the word and skids into its PILE rest; the hand
 * checks, relaxes and withdraws toward its seat). Seconds and metres: the carry, where it starts (back
 * toward the god, up), the free flight, where the card leaves the fingers (up, back), the hand's linger
 * and exit. Low and quick: the cut lands just before each slap.
 */
const DEAL = { carry: 0.42, dist: 0.6, height: 0.34, flight: 0.16, dropH: 0.17, back: 0.16, slide: 0.05, slideDur: 0.07, stay: 0.12, leave: 0.5 };
/** P3: the cut up to the towering redwood comes this long after "Touch"; back to the card this long before the seal */
const REDWOOD_AFTER = 1.2;
const SEAL_BACK = 0.6;
/**
 * the redwood card shot (62.06-65.48; sweep 10 round 8, second builder, critic8 defect 10): the taunts stack at the frame's foot, over the
 * tiger card's big NO CLAWS / FANGS / SNACK and the ape's podium. A soft shade under them while the frame is on the card (none on the tree),
 * as the truck line and the Moon line have: from `from` to `to` (fractions of the frame's height), `k` = the black at the foot.
 * `?pretaunt=0` shows the before.
 */
const TAUNT_SHADE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('pretaunt') !== '0';
const TAUNT_SHADE = { from: 0.55, to: 0.9, k: 0.62 };
/** the pile shot (P5) starts this long after the last seal */
const PILE_AFTER = 0.2;
/** god hands: metres per hand unit (a hand is ~1.7 units, wrist to elbow included); their sleeves run this far up the arm (hand units) */
const HAND_SCALE = 0.21;
const SLEEVE = 3.5;
/**
 * 9:16 only (sweep 10 round 3): in each card's shot the cards already dealt (and their seals) sit this much darker, as
 * if out of the candle's pool, so their big words ("CLAWS FANGS SNACK") don't compete with the read-along that lies
 * across them at the frame's foot (62.2-65.9). 0 = the old picture. 16:9 keeps them lit (the lyric clears them there).
 * The pile shot (P5) and chorus 1 show every card lit again (it's a cut).
 */
const OLD_CARD_DIM = 0.85;
/**
 * 9:16 only (round 3, second builder): in the redwood's card shot (the third card, 62.06-65.48) the lens
 * slides this far (m) toward the ape-god's edge of the table, aim and all (a pure slide: the card keeps its size), so the
 * cards dealt earlier ride up the frame and its foot, where the read-along lies, falls on the bare tiles and the ape's base instead of on
 * their words (critic3 defect 3, 62.2-65.9). 0 = the old picture. Not in the bacteria's shot: there the line already
 * sat on the bare tiles, and the slide brought the scorpion card up to its end.
 */
const CARD_SLIDE_TALL = 0.07;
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
  const slide = P && i === 2 ? o.clone().multiplyScalar(CARD_SLIDE_TALL) : V(0, 0, 0);
  return { pos: near.add(slide), tgt: tgt.add(slide), fov: P ? 56 : 40, ap: 0.005, focus: near.distanceTo(tgt) };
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
  } else if (s === 2 && sub.frameT > T.slap[2] + REDWOOD_AFTER && sub.frameT < T.seal[2] - SEAL_BACK) {
    // "three hundred feet": the whole towering redwood, its foot and candles small beneath it
    const u = easeInOutCubic(seg(t, T.slap[2] + REDWOOD_AFTER, T.seal[2] - SEAL_BACK));
    cam = treeFrame(1, lerp(2.25, 2.0, u), 0.1, -0.45, P ? 0.9 : 0.92, P ? 0.08 : 0.07);
    kick = 0.4 * hit(t, T.slap[2] + REDWOOD_AFTER, 0.1);
  } else {
    const i = s;
    const push = easeInOutCubic(seg(t, T.slap[i] - 0.3, T.seal[i] + 0.5));
    const sp = easeInOutCubic(seg(t, T.seal[i] - 0.45, T.seal[i] + 0.1)) * (1 - easeInOutCubic(seg(t, T.seal[i] + 0.35, T.seal[i] + 0.8)));
    cam = cardCam(i, P, push, sp);
    kick = hit(t, T.slap[i] + SLAP_LAG, 0.12) + 0.4 * hit(t, T.seal[i], 0.1);
  }
  ctx.cin.shot(cam.pos.clone().add(shake(t, 0.002 + 0.01 * kick, 23)), cam.tgt, { fov: cam.fov, aperture: cam.ap, focus: cam.focus });
  // the redwood's own raking key and rim while it towers on screen (v1-stage.ts TREE_LIGHT)
  treeLight(W.cast, cam.pos, s === 2 && sub.frameT > T.slap[2] + REDWOOD_AFTER && sub.frameT < T.seal[2] - SEAL_BACK ? 1 : 0);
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
    const hand = new Hand('god', { tint: [0.12 + 0.75 * enamel[0], 0.12 + 0.75 * enamel[1], 0.12 + 0.75 * enamel[2]], sleeve: SLEEVE, porcelain: true });
    ctx.group.add(card.group, hand.group);
    cards.push(card);
    seals.push(seal);
    hands.push(hand);
  }
  W = { gt, cast, cards, seals, hands };
  // warm-up: pose once and compile every program now (see v1.ts build)
  attachGodTable(gt, ctx);
  poseCast(cast, T.t0);
  ctx.group.updateMatrixWorld(true);
  ctx.cin.renderer.compile(ctx.cin.scene, ctx.cin.camera);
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
    // the shot comes from the output frame's time, so a cut frame never double-exposes two shots (07-cinema.md)
    const s = shotAt(sub.frameT);
    attachGodTable(W.gt, ctx);
    // (round 9: the whole card rig from its default every frame, CARD_PURE_ON in v1.ts)
    if (CARD_PURE_ON) CARDS_LIGHT.reset();
    else releaseHandKey();
    CARDS_LIGHT.set({ time: t, flare: 0 });
    // the pieces as verse 1 left them: the redwood grown, the colony spread
    poseCast(W.cast, t, { redwood: { grow: 1 }, bacteria: { spread: 1 } });
    // cards, seals, hands
    PILE_ORDER.forEach((g, i) => {
      const card = W.cards[i];
      const tl = T.slap[i] + SLAP_LAG;
      // the god's hand deals it: the card rides the grip, is let go, slaps down on the word, skids into its PILE rest
      const d = dealMotion(t, { rest: PILE[i], tLand: tl, from: outOf(g), cardScale: CARD_SCALE, handScale: HAND_SCALE, groupScaled: false, ...DEAL });
      card.group.visible = d.cardVisible;
      // (9:16: a card dealt in an earlier shot steps back into the dark: OLD_CARD_DIM)
      const dim = cin.portrait && s < 4 && i < s ? OLD_CARD_DIM : 0;
      card.set({ ...d.card, scale: CARD_SCALE, flip: 0, dim });
      W.seals[i].set({ ...sealMotion(t, T.seal[i]), dim });
      const hand = W.hands[i];
      hand.group.visible = d.handVisible;
      if (d.handVisible) {
        hand.group.position.copy(d.hand.pos);
        hand.group.quaternion.copy(d.hand.quat);
        hand.group.scale.setScalar(HAND_SCALE);
        hand.set({ pose: d.pose, time: t });
        // QA (render/qa-contact.ts): the hand never passes through its card or the table
        contactCheck(`pre/${g}`, t, () => hand.spheres(), () => [cardBox(card), planeBox(GT.tileY)], { allow: d.allow });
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
    // the redwood card shot: a soft shade under the stacked taunts while the frame is on the card (TAUNT_SHADE; cuts in and out with the shot)
    if (TAUNT_SHADE_ON && shotAt(t) === 2 && !(t > T.slap[2] + REDWOOD_AFTER && t < T.seal[2] - SEAL_BACK)) {
      const sh = TAUNT_SHADE;
      const c = cin.hud;
      const g = c.createLinearGradient(0, cin.H * sh.from, 0, cin.H * sh.to);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${sh.k})`);
      c.save();
      c.fillStyle = g;
      c.fillRect(0, cin.H * sh.from, cin.W, cin.H * (1 - sh.from));
      c.restore();
    }
    frameMarks(cin.hud, cin.W, cin.H, 0.55);
  },

  lyrics(ctx, _t): LyricLook {
    const P = ctx.cin.portrait;
    // the taunts are the gods' choir: display caps, low over the near table; the attributions echo under
    // (echoWithLead, sweep 10 round 3: each "(Said the ...-god)" is sung over the start of the next god's taunt; it stays
    // under its OWN taunt, which holds dimmed until the tag ends, and the pair rises as the next taunt takes the anchor.
    // Before, the tag sat under the next taunt and credited the wrong god: critic3 defect 1)
    return { theme: 'night', font: 'display', place: P ? 0.84 : 'low', scale: P ? 0.9 : 0.95, echoWithLead: true };
  },
};
export default section;
