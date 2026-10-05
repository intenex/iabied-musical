import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { Cinema, SubFrame } from '../../../cinema.ts';
import { Scoreboard } from '../../../heroes/sd-board.ts';
import { Stadium, boardFrame, TRACK, SEATS, type BankState, type PoseOpts } from '../../../heroes/sd-stadium.ts';
import { CardSection, type CardFrame } from '../../../heroes/sd-cards.ts';
import { CARD_HEX, type CardKey } from './e-inks.ts';
import { SdCrowd, type Marcher } from '../../../heroes/sd-people.ts';
import { hash } from '../../../kit/anim.ts';

/**
 * E's WORLD (builder E): the night stadium as chorus 3 and the outro use it, assembled from the owners' heroes:
 *   - THE STADIUM (A's sd-stadium.ts: the bowl, the floodlight banks, the seat map; one per film, attached here)
 *   - THE CARD SECTION (B's sd-cards.ts: a card in every seat, held by its fan; one per section)
 *   - THE FIELD CROWD (D's sd-people.ts SdCrowd: the marchers packed on the field inside the track)
 *   - THE SCOREBOARD (C's sd-board.ts)                                                      [the real hero]
 * One per section (chorus3, outro); the section poses it every sub-frame with update().
 */

/** a field marcher's card, as a section sets it (defaults: white both sides, overhead, upright, front out) */
export interface FieldCard {
  front: CardKey;
  back: CardKey;
  /** 0 at the hip … 1 overhead */
  up: number;
  /** 0 upright … 1 flat over the head, front to the sky */
  sky: number;
  /** 0 front … 1 turned over */
  flip: number;
  /** false: nobody there (e.g. clear of the lens) */
  visible: boolean;
}

export interface WorldState {
  /** each floodlight bank's state (A's: 0..1, bankOn / bankOff / bankLevel) */
  banks: (pylon: number, bank: number) => BankState;
  /** the stadium's other knobs (haze, beams, sky, near) */
  stadium?: Omit<PoseOpts, 'banks'>;
  /** B's card section this frame (layers, waves, cards up, lights) */
  cards: CardFrame;
  /** the field marcher i at (x, z): fill its card (front/back keys, up, sky, flip) */
  field: (i: number, x: number, z: number, f: FieldCard) => void;
  /** the field crowd's pose depends only on this key (e.g. the frame time and the shot): when it repeats, the
   *  crowd isn't re-posed (it stands still within a frame; saves ~15k poses per sub-frame) */
  fieldKey?: string;
  /** the scoreboard's light */
  board?: { floods?: number; windows?: [number, number]; clock?: number; level?: number };
}

export class EWorld {
  board!: Scoreboard;
  cards!: CardSection;
  field!: SdCrowd;
  /** the field marchers' places (x, z) and facing */
  fx!: Float32Array;
  fz!: Float32Array;
  fyaw!: Float32Array;
  stadium!: Stadium;

  private lastFieldKey = '';
  private fc: FieldCard = { front: 'white', back: 'white', up: 1, sky: 0, flip: 0, visible: true };

  /** false when this section has no field crowd (the outro: the marchers have left the field) */
  hasField = true;

  static async create(ctx: SectionCtx, id: string, o: { fieldDetail?: 'near' | 'far'; field?: boolean } = {}) {
    const w = new EWorld();
    const { cin } = ctx;
    w.stadium = await Stadium.get(cin);
    w.stadium.attach(ctx.group);
    // ---- C's scoreboard on A's mount
    w.board = new Scoreboard({ id: `shut/${id}`, env: cin.envMap });
    await w.board.ready();
    w.board.place(boardFrame);
    ctx.group.add(w.board.group);
    // ---- B's card section over A's seat map: one shared by chorus 3 and the outro (100,000 cards is a lot of
    // memory to hold twice), moved into whichever section is on screen, like A's stadium
    w.cards = (ctx.shared[SHARED_CARDS] ??= new CardSection(SEATS, { env: cin.envMap })) as CardSection;
    ctx.group.add(w.cards.group);
    w.hasField = o.field !== false;
    if (w.hasField) {
      const spots = fieldSpots(FIELD_SPACING);
      w.fx = spots.x;
      w.fz = spots.z;
      w.fyaw = spots.yaw;
      w.field = new SdCrowd({ n: spots.x.length, seed: 18, env: cin.envMap, detail: o.fieldDetail ?? 'far' });
      ctx.group.add(w.field.group);
    }
    return w;
  }

  /** pose everything for sub-frame time t (after cin.shot) */
  update(cin: Cinema, ctx: SectionCtx, sub: SubFrame, s: WorldState) {
    const t = sub.t;
    this.stadium.attach(ctx.group);
    this.stadium.pose(cin, t, { ...s.stadium, banks: s.banks });
    if (this.cards.group.parent !== ctx.group) ctx.group.add(this.cards.group);
    this.cards.update(cin, sub, s.cards);
    const f = this.fc;
    if (!this.hasField || (s.fieldKey !== undefined && s.fieldKey === this.lastFieldKey)) {
      this.board.update(t, s.board ?? {});
      return;
    }
    this.lastFieldKey = s.fieldKey ?? '';
    this.field.update(t, (i, m: Marcher) => {
      const x = this.fx[i], z = this.fz[i];
      m.x = x;
      m.z = z;
      m.yaw = this.fyaw[i];
      f.front = 'white';
      f.back = 'white';
      f.up = 1;
      f.sky = 0;
      f.flip = 0;
      f.visible = true;
      s.field(i, x, z, f);
      m.visible = f.visible;
      m.up = f.up;
      m.sky = f.sky;
      m.flip = f.flip;
      m.color = KEY_LIN[f.front] ?? KEY_LIN.white;
      m.back = KEY_LIN[f.back] ?? KEY_LIN.white;
    });
    this.board.update(t, s.board ?? {});
  }
}

/** the key under which E's sections share one card section (ctx.shared) */
const SHARED_CARDS = 'sd-e/cards';

/** the field crowd's spacing (m): packed, so the cards read as one picture from the air */
export const FIELD_SPACING = 0.78;
const KEY_LIN: Record<string, [number, number, number]> = Object.fromEntries(
  Object.entries(CARD_HEX).map(([k, v]) => {
    const c = new THREE.Color().setStyle(v);
    return [k, [c.r, c.g, c.b]];
  }),
);

/** the field marchers' places: a jittered packed grid inside the track's inner kerb, all facing the far stand's way */
function fieldSpots(sp: number) {
  const xs: number[] = [];
  const zs: number[] = [];
  const ys: number[] = [];
  let k = 0;
  for (let x = -TRACK.rIn; x <= TRACK.rIn; x += sp)
    for (let z = -(TRACK.halfStraight + TRACK.rIn); z <= TRACK.halfStraight + TRACK.rIn; z += sp) {
      k++;
      const jx = x + (hash(k * 1.7) - 0.5) * sp * 0.55;
      const jz = z + (hash(k * 2.9) - 0.5) * sp * 0.55;
      const zz = Math.max(0, Math.abs(jz) - TRACK.halfStraight);
      if (Math.hypot(jx, zz) > TRACK.rIn - 0.7) continue;
      xs.push(jx);
      zs.push(jz);
      // loosely facing the nearest long stand, each a little off
      ys.push((jx > 0 ? Math.PI / 2 : -Math.PI / 2) + (hash(k * 5.3) - 0.5) * 1.2);
    }
  return { x: Float32Array.from(xs), z: Float32Array.from(zs), yaw: Float32Array.from(ys) };
}

