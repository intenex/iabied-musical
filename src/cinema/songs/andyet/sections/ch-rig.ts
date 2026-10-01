import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { AndYetStamp, CARDS_LIGHT, Hand, ObjectionCard, WaxSeal, cardsReady, type CardBack, type CardFront, type GodKey } from '../../../heroes/cards.ts';
import { GT, TRACK, attachGodTable, getGodTable, type GodTable, type TableParams } from '../../../heroes/godtable.ts';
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

/** the pre-chorus cards come from builder B's PRE.cards; until it lands, stand-ins from our own block */
function preSpec(k: 'tiger' | 'scorpion' | 'redwood' | 'bacteria'): Spec {
  const pre = (COPY as unknown as { PRE?: { cards?: Record<string, Spec> } }).PRE?.cards?.[k];
  if (pre) return pre;
  const C = COPY.CARDS as unknown as Record<string, Spec>;
  const stand: Record<string, Spec> = {
    tiger: C.claws,
    scorpion: { front: { god: 'scorpion', lines: ['NO STING', 'NO SHELL', 'NO COMEBACK'] }, back: { art: 'stamp', label: '' } },
    redwood: { front: { god: 'redwood', lines: ['TOUCH THE SKY?', '300 FT'] }, back: { art: 'moon', label: '' } },
    bacteria: { front: { god: 'bacteria', lines: ['BRAINS: NONE', 'UNBEATEN'] }, back: { art: 'cascade', label: '' } },
  };
  return stand[k];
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
  lightHand?: Hand;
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
      this.lightHand = new Hand('light');
      this.lstamp.gripAnchor.add(this.lightHand.group);
      this.lp = new LightPlayer(ctx.cin.lensUniforms);
      g.add(this.lp.group);
      for (let i = 0; i < 2; i++) {
        const h = new Hand('human', { mirror: i === 1 });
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
  table(ctx: SectionCtx, p: TableParams, lightAt?: THREE.Vector3) {
    attachGodTable(this.gt, ctx);
    this.gt.update(p);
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

/** the props' designed key direction (world, toward the light): upper left, a little toward camera */
export const KEY_DIR = { x: -0.5, y: 0.78, z: 0.38 };

/** a world point on the table top (y = 0) */
export const onTable = (x: number, z: number) => new THREE.Vector3(x, GT.topY, z);
