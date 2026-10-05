import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { Cinema, SubFrame } from '../../../cinema.ts';
import { Scoreboard, type BoardLight } from '../../../heroes/sd-board.ts';
import { SeatCard } from '../../../heroes/sd-seatcard.ts';
import { Stadium, SEATS, seatIndex, seatFrame, setExtraLights, type BankState, type PoseOpts, type ExtraLight } from '../../../heroes/sd-stadium.ts';
import { CardSection, type CardFrame } from '../../../heroes/sd-cards.ts';
import { SdPerson, type SdPose } from '../../../heroes/sd-people.ts';
import { C_SEATCARD } from '../copy.ts';
import { SD } from '../palette.ts';

/**
 * C's WORLD (builder C): the night stadium as pre1, v2, rules and pre2 use it, assembled from the owners' heroes:
 *   - THE STADIUM (A's sd-stadium.ts: the bowl, the floodlight banks, the seat map; one per film, attached here)
 *   - THE CARD SECTION (B's sd-cards.ts: a card in every seat, held by its fan; one per section)
 *   - THE SCOREBOARD (C's sd-board.ts, on A's mount)
 *   - THE SEAT CARD and YOUR HANDS (C's sd-seatcard.ts, at SEC 37 · ROW 12 · SEAT 9) when a section asks for it
 *   - THE PEOPLE (D's sd-people.ts) a section adds for its close shots
 * One per section; the section poses it every sub-frame with update(), after cin.shot().
 */

/** YOUR seat (A's seat map; C_SEATCARD's words) */
export const GAP = seatIndex(C_SEATCARD.sec, C_SEATCARD.row, C_SEATCARD.seat);

export interface CState {
  /** each floodlight bank's state (default all on) */
  banks?: (pylon: number, bank: number) => BankState;
  stadium?: Omit<PoseOpts, 'banks'>;
  cards: CardFrame;
  board?: BoardLight;
  /** the seat card's pose (only if built) */
  seat?: Parameters<SeatCard['update']>[1];
  /** each person's pose (by index into people) */
  people?: (i: number, p: SdPerson) => SdPose | null;
  /** extra lights (torches, the board's work lamps on the stands) */
  extra?: ExtraLight[];
}

export class CWorld {
  stadium!: Stadium;
  cards!: CardSection;
  board!: Scoreboard;
  seat?: SeatCard;
  people: SdPerson[] = [];

  static async create(ctx: SectionCtx, id: string, o: { seatCard?: boolean; front?: string } = {}) {
    const w = new CWorld();
    const { cin } = ctx;
    w.stadium = await Stadium.get(cin);
    w.stadium.attach(ctx.group);
    w.board = new Scoreboard({ id: `shut/${id}`, env: cin.envMap });
    await w.board.ready();
    ctx.group.add(w.board.group);
    // B's card section: one shared instance for the film, moved into the section on screen each update
    w.cards = CardSection.shared(cin);
    w.cards.attach(ctx.group);
    if (o.seatCard) {
      w.seat = new SeatCard({ id: `shut/${id}`, env: cin.envMap, words: C_SEATCARD, front: o.front ?? SD.cardSea });
      const sc = w.seat;
      // the hands mesh slowly on a busy machine: finish in prepare() (awaited before the first frame), not setup
      w.pending.push(
        sc.ready().then(() => {
          sc.place(seatFrame(GAP));
          ctx.group.add(sc.group);
        }),
      );
    }
    return w;
  }
  private pending: Promise<unknown>[] = [];
  /** await everything still loading (call from the section's prepare()) */
  async ready() {
    if (this.pending.length) await Promise.all(this.pending);
  }

  /** add D's people (role, options); they finish loading by ready() */
  addPeople(ctx: SectionCtx, list: { role: ConstructorParameters<typeof SdPerson>[0]; opts?: ConstructorParameters<typeof SdPerson>[1] }[]) {
    for (const p of list) {
      const person = new SdPerson(p.role, { env: ctx.cin.envMap, ...(p.opts ?? {}) });
      ctx.group.add(person.group);
      person.group.visible = false;
      this.people.push(person);
      this.pending.push(person.ready);
    }
  }

  /** pose everything for sub-frame time t (after cin.shot) */
  update(cin: Cinema, ctx: SectionCtx, sub: SubFrame, s: CState) {
    const t = sub.t;
    this.stadium.attach(ctx.group);
    this.stadium.pose(cin, t, { ...s.stadium, banks: s.banks });
    setExtraLights(s.extra ?? []);
    this.cards.attach(ctx.group);
    this.cards.update(cin, sub, s.cards);
    this.board.update(t, s.board ?? {});
    if (this.seat?.group.parent) {
      this.seat.group.visible = !!s.seat;
      if (s.seat) this.seat.update(t, s.seat);
    }
    this.people.forEach((p, i) => {
      const pose = s.people?.(i, p) ?? null;
      p.group.visible = !!pose;
      if (pose) p.update(t, pose);
    });
  }
}

/** every seat whose fan would be within r metres of any of the camera's points (hide them: cards.update's missing) */
export function seatsNear(points: THREE.Vector3[], r: number): number[] {
  const out: number[] = [];
  const P = SEATS.pos;
  for (let i = 0; i < SEATS.count; i++) {
    const x = P[i * 3], y = P[i * 3 + 1] + 0.6, z = P[i * 3 + 2];
    for (const q of points) {
      const dx = x - q.x, dy = y - q.y, dz = z - q.z;
      if (dx * dx + dy * dy + dz * dz < r * r) {
        out.push(i);
        break;
      }
    }
  }
  return out;
}

/** a world point a little in front of a seat's held card (for looks and focus) */
export function seatPoint(i: number, up = 0.75, fwd = 0.28) {
  const f = seatFrame(i);
  return f.pos.clone().addScaledVector(f.facing, fwd).add(new THREE.Vector3(0, up, 0));
}
