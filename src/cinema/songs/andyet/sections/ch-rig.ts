import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { AndYetStamp, CARDS_LIGHT, Hand, ObjectionCard, WaxSeal, cardsReady, inkMotion, type CardBack, type CardFront, type GodKey } from '../../../heroes/cards.ts';
import { GT, SEATS, TRACK, attachGodTable, getGodTable, seatDir, seatPos, type GodTable, type SeatId, type TableParams } from '../../../heroes/godtable.ts';
import { Piece, type PieceKind, type PieceParams } from '../../../heroes/pieces.ts';
import { LightPlayer } from '../../../heroes/lightplayer.ts';
import * as COPY from '../copy.ts';

/**
 * CHORUS RIG (builder C): the props the three choruses share, built once per
 * chorus id: the gods' table (A's, shared), the pieces (B's), the cards, the
 * brass AND YET stamp in the ape-god's gold-ringed hand, and (ch3) the new
 * player of light (E's) with the blue light stamp, and the human hands.
 *
 * Scale: the table is in metres (GT). Cards, stamp and hands are scaled by
 * SCALE below; pieces by SCALE.piece.
 */

/** world sizes (multipliers on the cards hero's card units and the pieces' units) */
/**
 * round 9 (critic9's lift: the last chorus's hands, 156.7-163): the two human hands (chorus 3 only, the only 'human' hands
 * in the film) take the real hand's detailed skin (heroes/hand-real.ts SkinLook) at a light touch: nails with a soft gloss
 * and a short pale edge, a little flush at the knuckles and tips, soft knuckle folds and creases, faint veins. These are
 * hands one glances at while reading: nothing deep, old or waxy. `?handskin=0` shows the plain skin as before.
 */
const HAND_SKIN_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('handskin') !== '0';
const HUMAN_SKIN = { relief: 0.6, micro: 0.5, wrinkles: 0.4, creases: 0.55, tendons: 0.25, flush: 0.55, nailGloss: 0.55, nailEdge: 0.35, lunula: 0.45 };
export const SCALE = {
  /** a card is 0.6 x 1.0 card units: 0.32 makes it 19 x 32 cm on the table */
  card: 0.32,
  /** the stamp (die 0.52 wide in card units) */
  stamp: 0.34,
  /** the ape-god's hand (1.7 card units long) */
  hand: 0.34,
  /** pieces are about 1 unit tall */
  piece: 0.42,
  /** ch3's great blue stamp, for the held AND YET */
  bigStamp: 2.2,
};

export type CardKey = 'tiger' | 'scorpion' | 'redwood' | 'bacteria' | 'shell' | 'poison' | 'smallpox' | 'whale' | 'chatbot' | 'hands' | 'decades';

interface Spec {
  front: CardFront;
  back: CardBack;
}

/** the pre-chorus cards are builder B's (copy.ts PRE.cards): the chorus flips the very cards the gods slapped down */
function preSpec(k: 'tiger' | 'scorpion' | 'redwood' | 'bacteria'): Spec {
  return (COPY.PRE.cards as unknown as Record<string, Spec>)[k];
}

export function cardSpec(k: CardKey): Spec {
  if (k === 'tiger' || k === 'scorpion' || k === 'redwood' || k === 'bacteria') return preSpec(k);
  return (COPY.CARDS as unknown as Record<string, Spec>)[k];
}

/** B's pile: final rest poses of the pre-chorus cards (sections/pre-pile.ts) or a stand-in around the rim square */
export interface PileSlot {
  god: string;
  pos: THREE.Vector3;
  yaw: number;
  scale: number;
}
const pileMods = import.meta.glob('./pre-pile.ts', { eager: true }) as Record<string, { PILE?: PileSlot[]; APE_SPOT?: { pos: THREE.Vector3; scale: number; yaw: number } }>;
export function pile(): { slots: PileSlot[]; ape: { pos: THREE.Vector3; scale: number; yaw: number } } {
  const m = Object.values(pileMods)[0];
  const s0 = TRACK[0].p;
  const ape = m?.APE_SPOT ?? { pos: s0.clone().setY(GT.tileY), scale: SCALE.piece, yaw: 0 };
  if (m?.PILE?.length) return { slots: m.PILE, ape };
  const around = (dx: number, dz: number, yaw: number, god: string): PileSlot => ({ god, pos: new THREE.Vector3(s0.x + dx, GT.topY + 0.004, s0.z + dz), yaw, scale: SCALE.card });
  return {
    slots: [around(-0.28, 0.22, 0.35, 'tiger'), around(0.3, 0.2, -0.3, 'scorpion'), around(-0.22, -0.18, -0.2, 'redwood'), around(0.18, 0.3, 0.12, 'bacteria')],
    ape,
  };
}

export interface RigOpts {
  cards: CardKey[];
  pieces: PieceKind[];
  /** ch3: the new player, the blue light stamp, human hands */
  seatSwap?: boolean;
  /** ch3: the great blue stamp for the held AND YET */
  bigStamp?: boolean;
}

export class ChorusRig {
  gt!: GodTable;
  readonly cards = new Map<CardKey, ObjectionCard>();
  readonly seals = new Map<CardKey, WaxSeal>();
  readonly pieces = new Map<PieceKind, Piece>();
  stamp!: AndYetStamp;
  apeHand!: Hand;
  lstamp?: AndYetStamp;
  bigStamp?: AndYetStamp;
  lp?: LightPlayer;
  humans: Hand[] = [];
  ringHand?: Hand;
  /** a second, free gold-ringed hand (taps, slaps) */
  freeHand!: Hand;

  async build(ctx: SectionCtx, o: RigOpts) {
    await cardsReady();
    this.gt = await getGodTable(ctx);
    const g = ctx.group;
    for (const k of o.cards) {
      const s = cardSpec(k);
      const glow = k === 'chatbot' || k === 'hands' || k === 'decades';
      const c = new ObjectionCard(s.front, s.back, { backGlow: glow });
      c.group.scale.setScalar(SCALE.card);
      g.add(c.group);
      this.cards.set(k, c);
      const sealed = k === 'tiger' || k === 'scorpion' || k === 'redwood' || k === 'bacteria' || k === 'shell' || k === 'poison' || k === 'smallpox' || k === 'whale';
      if (sealed) {
        const w = new WaxSeal(s.front.god as GodKey);
        c.sealAnchor.add(w.group);
        w.set({ press: 1 });
        this.seals.set(k, w);
      }
    }
    for (const k of o.pieces) {
      const p = new Piece(k);
      p.group.scale.setScalar(SCALE.piece);
      g.add(p.group);
      this.pieces.set(k, p);
    }
    this.stamp = new AndYetStamp({ variant: 'brass', die: COPY.CARDS.die });
    this.stamp.group.scale.setScalar(SCALE.stamp);
    g.add(this.stamp.group);
    this.apeHand = new Hand('ape');
    this.stamp.gripAnchor.add(this.apeHand.group);
    this.freeHand = new Hand('ape');
    this.freeHand.group.scale.setScalar(SCALE.hand);
    g.add(this.freeHand.group);
    if (o.seatSwap) {
      this.lstamp = new AndYetStamp({ variant: 'light', die: COPY.CARDS.die });
      this.lstamp.group.scale.setScalar(SCALE.stamp);
      g.add(this.lstamp.group);
      this.lp = new LightPlayer(ctx.cin.lensUniforms);
      g.add(this.lp.group);
      for (let i = 0; i < 2; i++) {
        const h = new Hand('human', { mirror: i === 1, skin: HAND_SKIN_ON ? HUMAN_SKIN : undefined });
        h.group.scale.setScalar(SCALE.hand);
        g.add(h.group);
        this.humans.push(h);
      }
      this.ringHand = new Hand('ape');
      this.ringHand.group.scale.setScalar(SCALE.hand);
      g.add(this.ringHand.group);
    }
    if (o.bigStamp) {
      this.bigStamp = new AndYetStamp({ variant: 'light', die: COPY.CARDS.die });
      this.bigStamp.group.scale.setScalar(SCALE.bigStamp);
      g.add(this.bigStamp.group);
    }
    // nothing shows until a shot poses it
    this.hideAll();
  }

  hideAll() {
    for (const c of this.cards.values()) c.group.visible = false;
    for (const p of this.pieces.values()) p.group.visible = false;
    this.stamp.group.visible = false;
    this.freeHand.group.visible = false;
    if (this.lstamp) this.lstamp.group.visible = false;
    if (this.bigStamp) this.bigStamp.group.visible = false;
    if (this.lp) this.lp.group.visible = false;
    for (const h of this.humans) h.group.visible = false;
    if (this.ringHand) this.ringHand.group.visible = false;
  }

  /** pose the table (call first in update) and match the cards' light to it */
  private lastTable: TableParams | null = null;

  table(ctx: SectionCtx, p: TableParams, lightAt?: THREE.Vector3) {
    attachGodTable(this.gt, ctx);
    this.gt.update(p);
    this.lastTable = p;
    const at = lightAt ?? new THREE.Vector3(0, 0.3, 2.2);
    const k = this.gt.keyAt(at);
    // keyAt's colour is irradiance (small); the cards' rig expects an HDR key around 2-3
    const s = 9;
    // the key keeps a designed upper-left angle (candles at table height would light the
    // props edge-on); A's dominant light only tilts it toward its side
    const kd = new THREE.Vector3(KEY_DIR.x, KEY_DIR.y, KEY_DIR.z).normalize().lerp(k.dir.clone().setY(0).normalize(), 0.25).normalize();
    if (kd.y < 0.55) kd.setY(0.55).normalize();
    CARDS_LIGHT.set({
      keyDir: kd,
      keyCol: [Math.min(3, k.col.r * s + 0.25), Math.min(2.6, k.col.g * s + 0.18), Math.min(2.2, k.col.b * s + 0.12)],
      rimDir: k.rimDir,
      time: p.t,
      flare: p.flare ?? 0,
    });
  }

  /**
   * Call after the shot's camera is set (cin.shot): no nameplate may read backwards. A flat
   * plate reads correctly only from outside the table (its god's side); any plate the camera
   * sees from the inside is flipped up into A's standing place card, turned to the camera.
   * Pure function of the camera pose (it eases up as the camera crosses the plate's line).
   */
  finish(ctx: SectionCtx, o: { hide?: SeatId[] } = {}) {
    const p = this.lastTable;
    if (!p) return;
    const hide = o.hide ?? [];
    const cam = ctx.cin.camera.position.clone();
    const stand: Partial<Record<SeatId, number>> = { ...(p.plateStand ?? {}) };
    const face: Partial<Record<SeatId, THREE.Vector3Like>> = { ...(p.plateFace ?? {}) };
    let any = false;
    for (const id of SEATS) {
      if (hide.includes(id)) continue;
      if (id === 'new' && (p.newChair ?? 0) < 0.98) continue;
      const pp = seatPos(id, id === 'new' ? 2.95 : 2.98);
      const inward = -cam.clone().sub(pp).dot(seatDir(id));
      const u = Math.min(1, Math.max(0, (inward - PLATE_FLIP.from) / (PLATE_FLIP.to - PLATE_FLIP.from)));
      if (u <= 0) continue;
      // only plates in (or near) the frame and close enough to read
      if (cam.distanceTo(pp) > PLATE_FLIP.range) continue;
      const q = ctx.cin.project(pp);
      const m = PLATE_FLIP.margin;
      if (!q.visible || q.x < -ctx.cin.W * m || q.x > ctx.cin.W * (1 + m) || q.y < -ctx.cin.H * m || q.y > ctx.cin.H * (1 + m)) continue;
      stand[id] = Math.max(stand[id] ?? 0, u);
      face[id] = cam;
      any = true;
    }
    if (any) this.gt.update({ ...p, plateStand: stand, plateFace: face });
    // a seat whose plate this shot leaves out (neither the flat plate nor its standing card; the table's next update
    // shows it again, so this holds for this frame only)
    if (hide.length) {
      const plates = (this.gt as unknown as { plates: Map<SeatId, { text: THREE.Object3D; mesh: THREE.Object3D }> }).plates;
      for (const id of hide) {
        const pl = plates.get(id);
        if (pl) pl.mesh.visible = pl.text.visible = false;
      }
    }
  }

  piece(k: PieceKind, pos: THREE.Vector3Like, yaw: number, params: PieceParams, scale = SCALE.piece) {
    const pc = this.pieces.get(k);
    if (!pc) return;
    pc.group.visible = true;
    pc.group.position.set(pos.x, pos.y, pos.z);
    pc.group.rotation.set(0, yaw, 0);
    pc.group.scale.setScalar(scale);
    pc.update(params);
  }
}

/**
 * nameplates seen from inside the table flip up to face the camera: from/to = how far (m) inside
 * the plate's line the camera is when the flip starts/ends; range = farthest plate that counts;
 * margin = how far outside the frame (fraction) a plate still counts (so it's up before it enters)
 */
export const PLATE_FLIP = { from: 0.05, to: 0.6, range: 9, margin: 0.3 };

/** the props' designed key direction (world, toward the light): upper left, a little toward camera */
export const KEY_DIR = { x: -0.5, y: 0.78, z: 0.38 };

/**
 * ch1 and ch2's read-along max width (fraction of the frame), one value through each whole chorus so no line on
 * screen ever re-wraps at a cut (round 3, review-c's widows). At the kit's 0.72 / 0.86 the Moon line left "BLOOD"
 * alone on its second row (16:9, 77.4-80.2 and 121-123.7) and "No claws..." left "YET!" alone (9:16, 70-73 and
 * 114-116.6). Now (measured with the kit's fonts): 16:9 "WALKED ON THE MOON WITH NO ROCKET IN / THEIR BLOOD",
 * "TAMED THE FIRE, BUILT THE FARMS, AND THEY / AIN'T DONE YET", "NO CLAWS, NO SHELL, NO POISON, AND YET!" (one row,
 * 1140 of 1190 px); 9:16 "NO CLAWS, NO SHELL, NO POISON, / AND YET!", "TAMED THE FIRE, BUILT THE FARMS, / AND THEY
 * AIN'T DONE YET", "WALKED ON THE MOON WITH NO / ROCKET IN THEIR BLOOD". Re-check the wraps if a chorus line changes.
 */
export const CH12_LYRIC_W = { landscape: 0.62, portrait: 0.8 };

/**
 * a stamp's ink shows this long after its die lands (while the die is still pressed down), so a mark can
 * never appear before the stamp touches the card. Every chorus slam takes its ink from inkAt().
 */
export const INK_AFTER = 0.05;
export const inkAt = (t: number, tSlam: number) => inkMotion(t, tSlam + INK_AFTER);
/** the die face rests this far above the card's top face (metres): touching, without z-fighting */
const DIE_CLEAR = 0.0004;
/**
 * where a stamp's die lands to print at front-face uv (u, v) of a card: on the card's UPPER face, whichever
 * side is up (a flipped card's back is printed at back uv (1 - u, v)). Aim the die at the mark's uv, never at
 * the card's centre, or the mark shows beside the die.
 */
export function dieOn(card: ObjectionCard, u: number, v: number) {
  const fp = card.facePoint(u, v);
  const cy = card.center().y;
  return fp.setY(cy + Math.abs(fp.y - cy) + DIE_CLEAR);
}

/** a world point on the table top (y = 0) */
export const onTable = (x: number, z: number) => new THREE.Vector3(x, GT.topY, z);
