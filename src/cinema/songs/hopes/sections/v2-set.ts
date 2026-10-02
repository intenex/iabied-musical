import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { Theatre, THEATRE } from '../../../heroes/hc-theatre.ts';
import { HcOffice, OFFICE } from '../../../heroes/hc-office.ts';
import { HcStamp } from '../../../heroes/hc-stamp.ts';
import { letterReady } from '../../../heroes/hc-letter.ts';

/**
 * Builder B's set for v2 and v3: builder A's office (desk, lamp key, the
 * MACHINE door's blue spill) with the Theatre of Proofs standing on the back
 * of the desk, the proposition card lying on the blotter in front of it, and
 * the debunker's stamp.
 */

export const SET = {
  /** the theatre's foot on the desk (office frame), its scale and yaw */
  theatreAt: OFFICE.theatre.pos.clone(),
  theatreScale: OFFICE.theatre.scale,
  theatreYaw: 0.0,
  /** where the proposition card lies (on the blotter) */
  cardAt: OFFICE.slots.card.clone(),
  cardYaw: -0.05,
  /** the tally beside the card */
  tallyAt: OFFICE.slots.tally.clone(),
};

export interface BSet {
  office: HcOffice;
  theatre: Theatre;
  stamp: HcStamp;
}

export async function buildSet(ctx: SectionCtx, o: { slots?: number } = {}): Promise<BSet> {
  await letterReady();
  const office = await HcOffice.create(ctx.cin, { dust: 700 });
  ctx.group.add(office.group);
  const theatre = await Theatre.create({ env: ctx.cin.envMap, slots: o.slots ?? 3 });
  theatre.root.position.copy(SET.theatreAt);
  theatre.root.scale.setScalar(SET.theatreScale);
  theatre.root.rotation.y = SET.theatreYaw;
  ctx.group.add(theatre.root);
  const stamp = await HcStamp.create(ctx.cin);
  ctx.group.add(stamp.group);
  return { office, theatre, stamp };
}

export { THEATRE, OFFICE };
