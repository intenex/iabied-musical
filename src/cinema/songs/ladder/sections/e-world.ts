import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { SHARED } from '../copy.ts';
import { E_HOOK3 } from '../copy.ts';
import { Night, CENTRE, STREET as STREET_Y } from '../../../heroes/ld-night.ts';
import { Street, STREET } from './e-street.ts';
import { ROOM_CELLS } from './e-rooms.ts';
import { Ladder, boom, type LadderState } from '../../../heroes/ld-ladder.ts';
import { Figure, climbAt, stepDownAt, type LadderLike } from '../../../heroes/ld-figures.ts';
import { EnamelPlate, NeonFlag, FLAGS, lampOn, signShopReady } from '../../../heroes/ld-signs.ts';
import type { ETimes } from './e-time.ts';

/**
 * THE WORLD LADDER for hook 3 and the outro (builder E): ld-night's 'centre' layout (one tower, the world lab's),
 * B's world ladder on it (`{ world: true, width }`: about five climbers abreast; until it lands, a normal Ladder
 * stands in and the climbers share its centre), C's climbers (the companies, lettered with SHARED.companies, and the
 * nations' leaders with sashes, medals and D's flags as pennants), D's flags on the stiles, D's enamel plates beside
 * rungs 5 and 7 (SHARED.plates.extrapolation, SHARED.plates.worldEarns). Each section builds its own (a THREE object
 * has one parent); the state is a pure function of E's word times (e-time.ts), so the outro carries on from hook 3's
 * last frame exactly.
 *
 *   const w = await World.create(ctx)
 *   w.ladderState(T, ft, o) → LadderState      hook 3's climb (rungs 1–7, plates, tags, ×5, the blackout)
 *   w.update(cin, sub, { lad, boom, cloud, steps, down, … })
 *   w.local(x, y, z)                             ladder-local metres → world (the camera works in these)
 */

/** B's world ladder: rail to rail (m); used when `world: true` lands (a normal ladder ignores it) */
export const WORLD_W = 7.5;
/** the climbers abreast on a rung: x along the rung (m, ladder-local), role, company index or flag design */
export const CREW: { x: number; role: 'climber' | 'leader'; co?: number; flag?: number }[] = [
  { x: -3.0, role: 'climber', co: 0 },
  { x: -1.5, role: 'leader', flag: 2 },
  { x: 0.0, role: 'climber', co: 3 },
  { x: 1.5, role: 'leader', flag: 7 },
  { x: 3.0, role: 'climber', co: 6 },
];
/** the payout plates' strike lag after their rung's word (s) */
export const PAYOUT_LAG = 0.3;
/** D's flags along the stiles: rungs that carry a flag on each side */
export const FLAG_RUNGS = [1, 2, 3, 4, 5, 6, 7];
/** enamel plate sizes (m) and where they hang (ladder-local, beside the PAYOUT plate's outer end) */
export const ENAMEL = {
  extra: { w: 2.3, h: 0.95, rung: 5 },
  earns: { w: 2.3, h: 0.95, rung: 7 },
  /** gap between a PAYOUT plate's outer end and its enamel plate (m) */
  gap: 0.35,
};

export class World {
  night!: Night;
  ladder!: Ladder;
  readonly crew: { fig: Figure; x: number; role: string; pennant?: NeonFlag; foot: LadderLike }[] = [];
  readonly flags: { f: NeonFlag; i: number; side: 'left' | 'right' }[] = [];
  extra!: EnamelPlate;
  earns!: EnamelPlate;
  world = false;

  /** the street canyon below (hook 3: facades only; the outro's coda brings its own with the rooms) */
  street?: Street;
  /** the street frame in the world (e-street.ts coords → world) */
  readonly streetAt = new THREE.Vector3(CENTRE.x, STREET_Y, CENTRE.south);

  static async create(ctx: SectionCtx, o: { street?: boolean } = {}) {
    const w = new World();
    await w.build(ctx, o);
    return w;
  }

  private async build(ctx: SectionCtx, o: { street?: boolean }) {
    const cin = ctx.cin;
    // the centre layout, with the canyon between the set roof and the tower's block left to E's street
    this.night = await Night.create(cin, { layout: 'centre', carve: [{ x0: -240, x1: 240, z0: CENTRE.south - 15, z1: CENTRE.parapetZ + 1 }], centreBuilding: false });
    ctx.group.add(this.night.group);
    if (o.street !== false) {
      this.street = new Street(Object.values(ROOM_CELLS), true);
      this.street.group.position.copy(this.streetAt);
      ctx.group.add(this.street.group);
    }
    void STREET;
    const opts = { env: cin.envMap, seed: 17, world: true, width: WORLD_W } as ConstructorParameters<typeof Ladder>[0] & { width?: number };
    this.ladder = new Ladder(opts);
    this.night.tower(0).ladderFrame.add(this.ladder.group);
    this.world = (this.ladder as unknown as { width?: number }).width! > 3;
    ctx.group.updateMatrixWorld(true);
    const L = this.ladder;
    // the crew: on a world ladder they stand abreast; on the stand-in they share the centre (one shows)
    for (const c of CREW) {
      const x = this.world ? c.x : 0;
      const foot: LadderLike = {
        rungFrame: (i: number) => (L as unknown as { rungFrame(i: number, x?: number): { pos: THREE.Vector3; quat: THREE.Quaternion } }).rungFrame(i, x),
        spacing: L.spacing,
        width: L.width,
        rungRadius: L.rungRadius,
      };
      const fig = new Figure({
        role: c.role,
        name: c.co !== undefined ? SHARED.companies[c.co].name : undefined,
        ladder: L,
        seed: 40 + this.crew.length,
        poses: ['stop', 'climbL', 'climbR', 'downL', 'downR'],
      });
      ctx.group.add(fig.group);
      let pennant: NeonFlag | undefined;
      if (c.flag !== undefined) {
        pennant = new NeonFlag({ design: c.flag, width: 0.55, seed: 60 + this.crew.length, light: 0.5, env: cin.envMap });
        ctx.group.add(pennant.group);
      }
      this.crew.push({ fig, x, role: c.role, pennant, foot });
      if (!this.world) break; // one figure on the stand-in ladder
    }
    // D's flags on the stiles, every nation along the rungs (as the bridge left them)
    let d = 0;
    for (const i of FLAG_RUNGS) {
      for (const side of ['left', 'right'] as const) {
        const f = new NeonFlag({ design: d % FLAGS.length, width: 0.8, seed: 80 + d, light: 0.6, env: cin.envMap });
        const fr = L.flagFrame(i, side);
        f.group.position.copy(fr.pos);
        f.group.quaternion.copy(fr.quat);
        ctx.group.add(f.group);
        this.flags.push({ f, i, side });
        d++;
      }
    }
    // the enamel plates: our arithmetic past rung 4, and what rung 7 pays
    await signShopReady();
    this.extra = await EnamelPlate.create({ id: 'ladder/hook3/extrapolation', style: 'caption', lines: [SHARED.plates.extrapolation], width: ENAMEL.extra.w, height: ENAMEL.extra.h, seed: 31, wear: 0.4, maxLines: 3, env: cin.envMap });
    this.earns = await EnamelPlate.create({ id: 'ladder/hook3/world-earns', style: 'caption', lines: [SHARED.plates.worldEarns], redLines: [0], width: ENAMEL.earns.w, height: ENAMEL.earns.h, seed: 32, wear: 0.4, maxLines: 2, env: cin.envMap });
    ctx.group.add(this.extra.group, this.earns.group);
    this.placePlates();
    void E_HOOK3;
  }

  /** the enamel plates hang just outside the outer end of their rung's PAYOUT plate */
  private placePlates() {
    const L = this.ladder;
    for (const [p, e] of [[this.extra, ENAMEL.extra], [this.earns, ENAMEL.earns]] as const) {
      const pf = L.plateFrame(e.rung, 'payout');
      const lx = -(pf.w / 2) - ENAMEL.gap - e.w / 2;
      const c = pf.center.clone().add(new THREE.Vector3(lx, 0, 0.02));
      p.group.position.copy(c);
    }
  }

  local(x: number, y: number, z: number) {
    return this.ladder.local(x, y, z);
  }

  /** hook 3's climb at frame time ft: rungs 2–4 on the "Climb"s, 5 on the 4th "Climb", 6 on "nobody", 7 on "ladder" */
  ladderState(T: ETimes, ft: number): LadderState & { boom: number } {
    const rungT = [-1e9, T.climb1, T.climb2, T.climb3, T.climb4, T.nobody1, T.ladder];
    const payout = [-1e9, T.fifty, T.twoFifty, T.trillion, T.climb4 + PAYOUT_LAG, T.nobody1 + PAYOUT_LAG, T.ladder + PAYOUT_LAG];
    const B = boom(ft, T.boom, T.nobody2, 17);
    return {
      frameT: ft,
      rungs: rungT,
      payout,
      top: rungT.map((r) => (r < -1e8 ? r : r + 0.22)),
      tags: rungT.map((r) => (r < -1e8 ? r : r + 0.12)),
      dollars: payout.map((p) => (p < -1e8 ? p : p + 0.35)),
      x5: T.chase,
      boom: B,
      keep: ft >= T.boomEnd + 0.6 ? 7 : -1,
    };
  }

  /** the crew's rung and pose: the companies step on "Climb", the nations follow on "(climb)" */
  crewPose(T: ETimes, ft: number, role: string, down?: { times: number[] }) {
    const steps = role === 'leader' ? [T.echo1, T.echo2, T.echo3, T.echo4, T.knows1, T.ends] : [T.climb1, T.climb2, T.climb3, T.climb4, T.nobody1, T.ladder];
    if (down && ft >= down.times[0]) return stepDownAt(ft, down.times, { from: 7, dwell: 0.3 });
    return climbAt(ft, steps, { from: 1, settle: 0.7 });
  }

  update(cin: SectionCtx['cin'], t: number, ft: number, o: { lad: LadderState; master: number; levelAbove?: number; levelBelow?: number; down?: { times: number[] }; T: ETimes; cloud: number; windows?: number; flags?: number; plates?: { extra: number; earns: number } }) {
    this.ladder.update(cin, t, o.lad);
    for (const c of this.crew) {
      const p = this.crewPose(o.T, ft, c.role, o.down);
      c.fig.update(cin, t, { ft, pose: p.pose, ladder: c.foot, rung: p.rung, master: o.master });
      if (c.pennant) {
        const s = c.fig.slot('shoulderL');
        c.pennant.group.position.copy(s).add(new THREE.Vector3(0.2, 0.25, 0.05));
        c.pennant.update(ft, { level: o.master, cin });
      }
    }
    for (const fl of this.flags) fl.f.update(ft, { level: o.master * (o.flags ?? 1) * (fl.i <= 2 ? (o.levelBelow ?? 1) : (o.levelAbove ?? 1)), cin });
    const pl = o.plates ?? { extra: 1, earns: 1 };
    this.extra.update(ft, { lamp: lampOn(ft, o.T.climb4 + 0.5) * pl.extra, level: o.master });
    this.earns.update(ft, { lamp: lampOn(ft, o.T.ladder + 0.7) * pl.earns, level: o.master });
    this.night.update(cin as never, t, { frameT: ft, cloudBase: o.cloud, blackout: 1 - o.master, windows: o.windows ?? 0.12 });
    this.street?.update({ t: ft, lit: (o.windows ?? 0.5) * (o.master), exposure: o.master });
  }
}
