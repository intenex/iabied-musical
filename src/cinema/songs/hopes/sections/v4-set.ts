import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { HcOffice, OFFICE } from '../../../heroes/hc-office.ts';
import { Theatre } from '../../../heroes/hc-theatre.ts';
import { PropositionCard, Envelope, Tally, LetterPile, letterReady } from '../../../heroes/hc-letter.ts';
import { HcStamp, InkPrint, STAMP } from '../../../heroes/hc-stamp.ts';
import { hatch, inkText, font } from '../../../heroes/hc-art.ts';
import { Cabinet } from '../../../heroes/hc-cabinet.ts';
import { HC } from '../palette.ts';
import { V4, CHORUS } from '../copy.ts';
import { Orrery } from './v4-orrery.ts';
import { Study, paintStudy } from './v4-study.ts';
import { PieCard } from './v4-pie.ts';
import { Magnifier } from './ch-glass.ts';

/**
 * THE SET FOR v4 AND THE CHORUS (builder C), built once and shared by both
 * sections through ctx.shared (each section re-parents `root` into its own
 * group while it plays). Layout in the office frame (hc-office.ts: metres,
 * y = 0 the desk top, the MACHINE door on the back wall at OFFICE.door.x):
 *
 *   theatre  OFFICE.theatre (B's Theatre of Proofs at 0.8 scale), the study drop in slot 0
 *   orrery   OFFICE.slots.orrery (front-left), with the planets' pie card on an easel beside it
 *   pies     the two 0.2% cards at the foot of the stage (C: SAME SLIVER), see PLACE
 *   card4    PROPOSITION No. 4 on the blotter (A: the chorus line prints on it)
 *   tally    the brass counter, front-right (A's Tally)
 *   pile     the avalanche (A's LetterPile, 'card' kind, CHORUS.copes)
 *   heroes   a few full proposition cards that tumble past the lens, readable
 *   noCards  five cards in a row on the blotter for the five NOs (E)
 *   cabinet  ITS FAVOURITE THINGS, in office.behind, seen when the door swings open (D)
 */

/** places in the office frame (tweak here) */
export const PLACE = {
  theatre: OFFICE.theatre.pos.clone(),
  theatreScale: OFFICE.theatre.scale,
  /** the orrery: front-left, clear of the theatre's proscenium (its arms reach ORRERY_WIDTH / 2) */
  orrery: OFFICE.theatre.pos.clone().add(new THREE.Vector3(-0.3, 0, 0.21)),
  /** the planets' pie beside the orrery, back-right of it in shot B's frame (in front of the stage) */
  pieByOrrery: OFFICE.theatre.pos.clone().add(new THREE.Vector3(-0.08, 0, 0.16)),
  card4: OFFICE.slots.card.clone(),
  tally: OFFICE.slots.tally.clone(),
  /** the cabinet behind the door: centred on the doorway, set back in the machine's room */
  cabinet: new THREE.Vector3(OFFICE.door.x, OFFICE.floorY, OFFICE.wallZ - 0.62),
  cabinetH: 1.95,
  /** the verdict on the stage boards (stage space): mid-stage, left of his desk, out of the footlights' hot pool */
  stagePrint: new THREE.Vector3(-0.045, 0.0012, 0.03),
  /** the five NO cards: centre of the row on the blotter, spacing */
  noRow: new THREE.Vector3(0.2, 0.004, 0.12),
  noGap: 0.118,
};

/** the five NOs' ink: bright, freshly inked */
const NO_INK = 0xe8261a;

/** the verdict's ink on the stage boards: a deep matte vermilion (it soaks darker still, hc-stamp) */
const STAGE_INK = 0x7a0e08;
/** how far the stage print's soak spreads (InkPrint spread, 0..1): kept low so the boards don't get a glowing halo */
export const STAGE_SOAK = 0.3;

/** the five hopes that get the five NOs (indices into CHORUS.copes) */
export const NO_COPES = [0, 4, 9, 13, 23];
/** hero letters that tumble past the lens in the avalanche (indices into CHORUS.copes) */
export const HERO_COPES = [1, 2, 5, 7, 11, 16];

export interface World {
  root: THREE.Group;
  office: HcOffice;
  theatre: Theatre;
  study: Study;
  orrery: Orrery;
  piePlanets: PieCard;
  pieMoney: PieCard;
  card4: PropositionCard;
  env4: Envelope;
  stamp: HcStamp;
  stagePrint: InkPrint;
  stamps: HcStamp[];
  noCards: PropositionCard[];
  noPrints: InkPrint[];
  tally: Tally;
  pile: LetterPile;
  heroes: PropositionCard[];
  cabinet: Cabinet;
  glass: Magnifier;
}

/** the engraved solar system on card No. 4 */
function solarVignette(c: CanvasRenderingContext2D, w: number, h: number) {
  const cx = w * 0.5;
  const cy = h * 0.52;
  c.strokeStyle = HC.ink;
  // orbits
  for (let k = 1; k <= 6; k++) {
    c.lineWidth = 1.6;
    c.beginPath();
    c.ellipse(cx, cy, k * w * 0.075, k * h * 0.06, 0, 0, Math.PI * 2);
    c.stroke();
  }
  // the sun: rays and a hatched disc
  c.beginPath();
  c.arc(cx, cy, h * 0.1, 0, Math.PI * 2);
  hatch(c, [cx - h * 0.1, cy - h * 0.1, cx + h * 0.1, cy + h * 0.1], 0.7, 4, 0.5, HC.ink);
  c.beginPath();
  c.arc(cx, cy, h * 0.1, 0, Math.PI * 2);
  c.lineWidth = 2.5;
  c.stroke();
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * h * 0.12, cy + Math.sin(a) * h * 0.12);
    c.lineTo(cx + Math.cos(a) * h * 0.16, cy + Math.sin(a) * h * 0.16);
    c.stroke();
  }
  // planets on their orbits: little Earth, big Jupiter, ringed Saturn
  const planet = (k: number, a: number, r: number, ring = false) => {
    const x = cx + Math.cos(a) * k * w * 0.075;
    const y = cy + Math.sin(a) * k * h * 0.06;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = '#EFE6D2';
    c.fill();
    hatch(c, [x - r, y - r, x + r, y + r], -0.6, 3.2, 0.45, HC.ink);
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.lineWidth = 1.8;
    c.stroke();
    if (ring) {
      c.beginPath();
      c.ellipse(x, y, r * 1.9, r * 0.5, -0.3, 0, Math.PI * 2);
      c.stroke();
    }
  };
  planet(1, 2.4, 4);
  planet(2, 0.6, 6);
  planet(3, -1.1, 6.5);
  planet(4, 3.6, 5);
  planet(5, -0.35, 15);
  planet(6, 1.9, 12, true);
  inkText(c, V4.card.vignette, w / 2, h - 6, { font: font('serifItalic', 500, Math.round(h * 0.075)), color: HC.ink, align: 'center' });
}

async function build(ctx: SectionCtx): Promise<World> {
  const cin = ctx.cin;
  await letterReady();
  const root = new THREE.Group();
  root.name = 'builder-c-set';
  const [office, theatre, study, orrery, stamp, ...stamps] = await Promise.all([
    HcOffice.create(cin),
    Theatre.create({ env: cin.envMap, slots: 1, shadows: false }),
    Study.create(cin),
    Orrery.create(cin),
    HcStamp.create(cin),
    ...Array.from({ length: 5 }, () => HcStamp.create(cin)),
  ]);
  root.add(office.group);
  // the theatre on the desk with the study on its stage
  theatre.root.position.copy(PLACE.theatre);
  theatre.root.scale.setScalar(PLACE.theatreScale);
  theatre.paint(0, paintStudy);
  theatre.stage.add(study.group);
  root.add(theatre.root);
  orrery.group.position.copy(PLACE.orrery);
  root.add(orrery.group);
  const piePlanets = new PieCard(cin, 'planets');
  const pieMoney = new PieCard(cin, 'money');
  root.add(piePlanets.group, pieMoney.group);
  // letter No. 4 (A's card): the chorus line prints on it as it's sung
  const card4 = new PropositionCard(cin, { number: 4, hope: V4.card.hope, line: 'Then surely it will leave us Earth and take the rest of space!', vignette: solarVignette, seed: 4 });
  const env4 = new Envelope(cin, { number: 4, seed: 4 });
  root.add(card4.group, env4.group);
  root.add(stamp.group);
  for (const s of stamps) root.add(s.group);
  // the verdict printed on the stage floor (stage space: faces +y once laid flat)
  const stagePrint = new InkPrint(cin, V4.stamp.split(' · '), { seed: 11, w: STAMP.dieL / PLACE.theatreScale, h: STAMP.dieW / PLACE.theatreScale, color: STAGE_INK });
  stagePrint.mesh.rotation.x = -Math.PI / 2;
  stagePrint.mesh.position.copy(PLACE.stagePrint);
  theatre.stage.add(stagePrint.mesh);
  // five cards for the five NOs
  const noCards = NO_COPES.map((k, i) => new PropositionCard(cin, { number: CHORUS.copeNo(k).replace(/^.*No\. /, ''), hope: CHORUS.copes[k], seed: 40 + i, foot: '' }));
  const noPrints = noCards.map((cd, i) => {
    const pr = new InkPrint(cin, CHORUS.no, { seed: 60 + i, w: 0.13, h: 0.07, color: NO_INK });
    pr.mesh.position.set(0, -0.016, 0.0006);
    pr.mesh.rotation.z = (i % 2 ? 1 : -1) * 0.12;
    cd.faceAnchor.add(pr.mesh);
    root.add(cd.group);
    return pr;
  });
  const tally = new Tally(cin);
  root.add(tally.group);
  const pile = new LetterPile(cin, { count: 170, kind: 'card', copes: CHORUS.copes.slice(0, 16), seed: 3 });
  root.add(pile.mesh);
  const heroes = HERO_COPES.map((k, i) => new PropositionCard(cin, { number: k + 5, hope: CHORUS.copes[k], seed: 80 + i, foot: '' }));
  for (const h of heroes) root.add(h.group);
  // the cabinet behind the MACHINE door
  const cabinet = new Cabinet({ env: cin.envMap, height: PLACE.cabinetH });
  await cabinet.ready;
  cabinet.group.position.copy(PLACE.cabinet);
  office.behind.add(cabinet.group);
  const glass = new Magnifier(cin);
  root.add(glass.group);
  return { root, office, theatre, study, orrery, piePlanets, pieMoney, card4, env4, stamp, stagePrint, stamps, noCards, noPrints, tally, pile, heroes, cabinet, glass };
}

/** the shared set (built by whichever of v4 / ch sets up first) */
export function getWorld(ctx: SectionCtx): Promise<World> {
  const key = 'hopes:builderC:world';
  ctx.shared[key] ??= build(ctx);
  return ctx.shared[key] as Promise<World>;
}

/**
 * The close look at the verdict on the stage boards (0.2% · DECLINED), shared by v4 D's last beat
 * and the chorus's first, so the cut between the sections is seamless: camera and target in world space.
 */
/** the grade on that close look: darker, little bloom, so the ink reads matte, not neon */
export const VERDICT_GRADE = { exposure: 0.58, bloom: 0.12, halation: 0.1 };
export const VERDICT_CAM = { off: [0.0, 0.085, 0.13], offP: [0.0, 0.22, 0.15], fov: 34, fovP: 44 };
export function verdictCam(W: World, portrait: boolean) {
  const o = portrait ? VERDICT_CAM.offP : VERDICT_CAM.off;
  const pr = PLACE.stagePrint;
  const tgt = W.theatre.stageWorld(new THREE.Vector3(pr.x, 0, pr.z - 0.004));
  const pos = W.theatre.stageWorld(new THREE.Vector3(pr.x + o[0], o[1], pr.z + o[2]));
  return { pos, tgt, fov: portrait ? VERDICT_CAM.fovP : VERDICT_CAM.fov };
}

/** hide everything that a shot doesn't pose (each shot shows what it needs) */
export function hideProps(W: World) {
  W.piePlanets.set({ show: 0 });
  W.pieMoney.set({ show: 0 });
  W.card4.set({ show: 0 });
  W.env4.set({ show: 0 });
  W.stamp.set({ show: 0 });
  for (const s of W.stamps) s.set({ show: 0 });
  for (const c of W.noCards) c.set({ show: 0 });
  for (const h of W.heroes) h.set({ show: 0 });
  W.stagePrint.set({ show: 0 });
  W.tally.set({ show: 0 });
  W.pile.mesh.visible = false;
  W.glass.group.visible = false;
}
