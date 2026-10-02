import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { VOICES } from '../look.ts';
import { HcOffice, OFFICE, gradeOffice, drawSlate } from '../../../heroes/hc-office.ts';
import { PropositionCard, Envelope, Tally, LetterPile, flight, heapSlot, letterReady } from '../../../heroes/hc-letter.ts';
import { HcStamp, InkPrint, slam, inkMotion } from '../../../heroes/hc-stamp.ts';

/** WORK IN PROGRESS (builder A): a smoke test of the shared heroes; the real intro replaces it. */
interface S {
  office: HcOffice;
  card: PropositionCard;
  env: Envelope;
  tally: Tally;
  pile: LetterPile;
  stamp: HcStamp;
  print: InkPrint;
}
const st = new WeakMap<SectionCtx, S>();

const section: CinemaSection = {
  async setup(ctx) {
    await letterReady();
    const office = await HcOffice.create(ctx.cin);
    ctx.group.add(office.group);
    const card = new PropositionCard(ctx.cin, { number: 1, hope: 'It will need us', line: 'Oh, surely it will need us, for we run the power plants!', note: '(true, for now)' });
    ctx.group.add(card.group);
    const env = new Envelope(ctx.cin, { number: 1 });
    ctx.group.add(env.group);
    const tally = new Tally(ctx.cin);
    ctx.group.add(tally.group);
    const pile = new LetterPile(ctx.cin, { count: 40, kind: 'envelope', copes: ['IT WILL LOVE US', 'IT WILL BE GRATEFUL'] });
    ctx.group.add(pile.mesh);
    const stamp = await HcStamp.create(ctx.cin);
    ctx.group.add(stamp.group);
    const print = new InkPrint(ctx.cin, ['SEE:', 'HORSES']);
    card.faceAnchor.add(print.mesh);
    print.mesh.position.set(0.04, -0.02, 0);
    print.mesh.rotation.z = 0.12;
    st.set(ctx, { office, card, env, tally, pile, stamp, print });
  },
  update(ctx, sub: SubFrame) {
    const s = st.get(ctx)!;
    const t = sub.t;
    s.office.set({ t, limelight: 1, dame: { pose: 'mc', x: -0.6 }, flap: 0 }, sub);
    s.card.set({ pos: OFFICE.slots.card, yaw: 0.05, printed: (t - 2) * 3, note: 1 });
    const mouth = s.office.tubeMouth();
    const f = flight(t, 1.0, mouth, { pos: OFFICE.slots.tray.clone().setY(0.012), yaw: -0.1 });
    s.env.set(f);
    s.tally.set({ pos: OFFICE.slots.tally, received: 1 });
    for (let i = 0; i < s.pile.count; i++) s.pile.pose(i, heapSlot(i, new THREE.Vector3(-0.1, 0, 0.28), { radius: 0.06 }));
    s.pile.commit();
    const sl = slam(t, 2.4);
    s.stamp.set({ pos: new THREE.Vector3(0.16, 0.002, 0.08), yaw: 0.12, ...sl });
    s.print.set(inkMotion(t, 2.4));
    const P = ctx.cin.portrait;
    ctx.cin.shot(P ? { x: 0.1, y: 0.75, z: 1.5 } : { x: 0.05, y: 0.45, z: 1.15 }, { x: 0.05, y: 0.15, z: -0.3 }, { fov: P ? 55 : 42, aperture: 0.004, focus: 1.2 });
    gradeOffice(ctx.cin);
  },
  hud(ctx) {
    drawSlate(ctx.cin, 1);
  },
  lyrics: () => ({ ...VOICES }),
};
export default section;
