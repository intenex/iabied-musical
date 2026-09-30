import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { HoleShot } from './bridge-hole.ts';
import { StopShot } from './bridge-stop.ts';
import { SeaShot } from './bridge-sea.ts';
import { TheatreShot } from './bridge-theatre.ts';
import { MaskShot } from './bridge-mask.ts';

/**
 * BRIDGE (148.47–172.53): STRANGE INSIDES. Monochrome night: bone, black and
 * a little blue. docs/storyboard-03.md.
 *   hole     the sentence attends to its period, which collapses into a black
 *            hole; words orbit in its accretion disk; the pangram is torn in
 *   stop     "(Stop.)": one ink dot on bone paper, perfectly still
 *   sea      a sailboat and a plane converge on one shore; x-ray of their cores
 *   theatre  a spotlight, a rack of porcelain masks, the actor stays sober
 *   mask     the friendly mask, held by the shoggoth; eyes open; it cracks
 */

interface Shot {
  group: THREE.Group;
}
let hole: HoleShot;
let stop: StopShot;
let sea: SeaShot;
let theatre: TheatreShot;
let mask: MaskShot;
let T = { stop: 159.58, sea: 160.55, theatre: 165.95, mask: 169.7, end: 172.53 };

function which(t: number) {
  if (t < T.stop) return 'hole';
  if (t < T.sea) return 'stop';
  if (t < T.theatre) return 'sea';
  if (t < T.mask) return 'theatre';
  return 'mask';
}

function show(ctx: SectionCtx, id: string) {
  const shots: Record<string, Shot | undefined> = { hole, stop, sea, theatre, mask };
  for (const [k, s] of Object.entries(shots)) if (s) s.group.visible = k === id;
  void ctx;
}

const section: CinemaSection = {
  // the singularity raymarch is cheap and loves samples (lensing, thin lines);
  // the mask product shot is a full-frame shoggoth raymarch: 6 keeps it in budget
  samples: (_ctx, t) => {
    const w = which(t);
    return w === 'hole' || w === 'stop' ? 16 : w === 'mask' && t < mask.tDoesnt ? 6 : 8;
  },
  async setup(ctx) {
    const lines = ctx.clock.linesIn('bridge');
    const at = (i: number, d: number) => lines[i]?.t0 ?? d;
    T = {
      stop: at(3, 159.58),
      sea: at(3, 159.58) + 0.97,
      theatre: at(6, 166.0) - 0.05,
      mask: at(8, 169.76) - 0.06,
      end: ctx.clock.range('bridge')[1],
    };
    hole = new HoleShot();
    await hole.setup(ctx);
    ctx.group.add(hole.group);
    stop = new StopShot();
    ctx.group.add(stop.group);
    sea = new SeaShot();
    sea.t0 = T.sea;
    await sea.setup(ctx);
    sea.tEnd = T.theatre;
    ctx.group.add(sea.group);
    theatre = new TheatreShot();
    theatre.t0 = T.theatre;
    theatre.setup(ctx);
    ctx.group.add(theatre.group);
    mask = new MaskShot();
    mask.t0 = T.mask;
    mask.setup(ctx);
    ctx.group.add(mask.group);
  },
  update(ctx, sub) {
    const id = which(sub.frameT);
    show(ctx, id);
    if (id === 'hole') hole.update(ctx, sub);
    else if (id === 'stop') stop.update(ctx, sub, T.stop);
    else if (id === 'sea') sea.update(ctx, sub);
    else if (id === 'theatre') theatre.update(ctx, sub);
    else mask.update(ctx, sub);
  },
  /**
   * Read-along lyrics. One placement per continuous shot (consecutive bridge
   * lines overlap in time, so a mid-shot change would move a line while it is
   * sung); looks change only at the hard cuts.
   */
  lyrics(ctx, t): LyricLook {
    const id = which(t);
    const portrait = ctx.cin.portrait;
    // the black hole: the sentence, the ring and the pangram are the hero type
    if (id === 'hole') return { place: portrait ? 0.84 : 0.87, mode: 'quiet', theme: 'night', scale: 1.15, width: portrait ? 0.86 : 0.66 };
    // (Stop.): dark ink on bone paper, under the dot; big while it's the only word
    if (id === 'stop') return { place: portrait ? 0.86 : 0.9, theme: 'paper', scale: 1.2, width: portrait ? 0.9 : 0.8 };
    // over the sea, under the machines
    if (id === 'sea') return { place: 'low', theme: 'night', width: portrait ? 0.86 : 0.7 };
    // in the dark beside the actor (16:9); low in 9:16 where there is no side
    if (id === 'theatre') return portrait ? { place: 'low', theme: 'night', width: 0.84 } : { place: 0.5, x: 0.2, align: 'center', theme: 'night', width: 0.3 };
    // the mask: under the product shot; the punchline a touch bigger
    return { place: 'low', theme: 'night', scale: t > mask.tDoesnt - 0.3 ? 1.12 : 1, width: portrait ? 0.84 : 0.6 };
  },
  hud(ctx, t) {
    const id = which(t);
    if (id === 'hole') hole.hud(ctx, t);
    else if (id === 'stop') stop.hud(ctx, t, T.stop);
    else if (id === 'sea') sea.hud(ctx, t);
    else if (id === 'theatre') theatre.hud(ctx, t);
    else mask.hud(ctx, t);
  },
};
export default section;
