import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { SHARED } from '../copy.ts';
import { E_HOOK3 } from '../copy.ts';
import { Night, CENTRE, STREET as STREET_Y } from '../../../heroes/ld-night.ts';
import { Street, STREET } from './e-street.ts';
import { ROOM_CELLS } from './e-rooms.ts';
import { Ladder, boom, boomBack, boomAmbient, BACK, type LadderState } from '../../../heroes/ld-ladder.ts';
import { ldSurface, Transformer, NIGHT, NeonSign, neonFrame, strike } from '../../../heroes/ld-neon.ts';
import { loadCanvasFonts, CF } from '../../../heroes/ic-studio.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { LD } from '../palette.ts';
import { E_OUTRO } from '../copy.ts';
import { Figure, climbAt, stepDownAt, type LadderLike } from '../../../heroes/ld-figures.ts';
import { EnamelPlate, NeonFlag, FLAGS, lampOn, signShopReady, WorldRing } from '../../../heroes/ld-signs.ts';
import type { ETimes } from './e-time.ts';
import { checkClimber } from './c-row.ts';
import { FlagSpinner } from './d-lab.ts';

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
/** the world ladder's overall neon gain in hook 3 (the plates bloom into each other above ~0.9) */
export const PLATE_GAIN = 0.85;
/** D's flag spinner (d-lab.ts), the bridge's and hook 3's: standing on rung 1 in front of the crew, between the first
 *  two climbers' legs (ladder-local x, z out from the rung), still on design 0 after the bridge. `w` keeps a flag
 *  turned face-on inside the gap between their legs (mv-sweep-3: at 0.95 m it sat across both climbers' legs in the
 *  bridge's flag shot, 146-150) */
export const SPINNER = { w: 0.92, x: -2.25, z: 0.42, designs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 0] };
/** the payout plates' strike lag after their rung's word (s) */
export const PAYOUT_LAG = 0.3;
/** D's flags along the stiles: rungs that carry a flag on each side */
/**
 * A leader's pennant ON ITS STAFF (the bridge, hook 3, the outro). Sweep 7: the flag hung in the air up and out
 * beside his head with nothing holding it (a sign floating, the user's named fault). Now a neon staff rests on his
 * left shoulder (`foot` m up it, so it rises from behind the shoulder's outline) and leans out `lean` rad; the flag
 * flies outward from its top, mirrored so its hoist is on the staff (the design keeps its hoist side). Measured on the
 * leader's poses (figure frame, m): clear of his raised fist in climbL (≥ 0.27), his arm out to the rail in climbR
 * and the down poses (≥ 0.13 under the flag), his head (≥ 0.13) and the next climber's hands; `z` puts the staff
 * just behind the figure's tubes and well in front of the rungs (their front is 0.0435 behind the figure's plane).
 */
export const PENNANT = { w: 0.55, lean: 0.56, len: 0.86, foot: 0.06, tip: 0.035, gap: 0.009, z: -0.012, staffR: 0.0064 };

/** "Climb down.": each of the crew starts down this long after the one before (s), each leading with his own side
 *  (sweep 9: 0.07 → 0.05, so the last of the five is down before the tilt, outro.ts TILT.lead) */
const DOWN_STAGGER = 0.05;

/** a leader's flag on its staff: `place(fig)` after the figure's update, then `update(ft, …)` */
export class Pennant {
  /** origin at the leader's left shoulder (the figure's `shoulderL` slot), the figure's frame */
  readonly group = new THREE.Group();
  readonly flag: NeonFlag;
  private readonly staff = new NeonSign({ minPx: 1.2 });
  private readonly ids: number[] = [];
  private readonly seed: number;

  constructor(o: { design: number; seed: number; env?: THREE.Texture; light?: number }) {
    const P = PENNANT;
    this.seed = o.seed;
    const mast = new THREE.Group();
    mast.rotation.z = P.lean;
    this.group.add(mast);
    this.flag = new NeonFlag({ design: o.design, width: P.w, seed: o.seed, light: o.light ?? 0.5, env: o.env, pole: false });
    this.flag.group.scale.x = -1;
    this.flag.group.position.set(-(P.w / 2 + P.gap), P.len - P.tip - this.flag.height / 2, P.z + 0.004);
    mast.add(this.flag.group);
    this.ids.push(this.staff.tube2(neonFrame({ x: 0, y: 0, z: P.z - 0.02 }), [[0, P.foot], [0, P.len]], { gas: 'climber', radius: P.staffR, mount: 0.02, standoffs: 0.5, seed: o.seed * 31 + 5 }));
    this.staff.build();
    mast.add(this.staff.group);
  }

  /** stand it on the figure's left shoulder (after fig.update) */
  place(fig: Figure) {
    this.group.position.copy(fig.slot('shoulderL'));
    this.group.quaternion.copy(fig.group.quaternion);
  }

  /** `on`: strike at that time (the bridge); `level`: the master (hook 3's circuits) */
  update(cin: { pxH: number }, ft: number, u: { level?: number; on?: number }) {
    this.flag.update(ft, { level: u.level, on: u.on, cin });
    this.staff.set(this.ids, u.on != null ? strike(ft, u.on - 0.05, this.seed * 7 + 3) : 1);
    this.staff.update(cin, { master: u.level ?? 1 });
  }
}
/** the flags on the world ladder's stiles: their width (m; they fit between the stile and the plates, clear of the
 *  outer climbers' fists on the stile) */
export const STILE_FLAG_W = 0.56;
export const FLAG_RUNGS = [1, 2, 3, 4, 5, 6, 7];
/**
 * The enamel plates (ladder-local; B's world ladder wraps PAYOUT 5–7 round the plates' outer corner at x ≈ −7.5, the
 * leading digits on a side panel facing −x), stacked on a bracket over rung 7's corner and turned half-way between
 * the front and the side so they read from the same three-quarter view as the whole wrapped number: what rung 7 pays
 * right over its number, and above it the caveat that rungs 5–7 are our arithmetic (both read in the rung-7 hold).
 */
/** the world-earns plate's lamp is a small one under it, hidden by its own glare (no room for a caged lamp over it: the caveat plate is there; with none the plate took only the numbers' gold, and its words sank into it) */
const EARNS_LAMP_SCALE = 0.3;
export const ENAMEL = {
  earns: { w: 2.2, h: 0.92, pos: [-7.75, 8.1, 0.32] as [number, number, number], yaw: -Math.PI / 4 },
  extra: { w: 2.2, h: 0.86, pos: [-7.75, 9.12, 0.32] as [number, number, number], yaw: -Math.PI / 4 },
};
/**
 * THE POWER (the outro's tilt down passes it): a rack of transformers on the tower's roof beside its foot, their
 * conduits running along the roof, over the parapet and down the facade into a louvred vent on the top floor, where a
 * cold rung-blue light hums: the AI chips that power the ladder (No. 18 rings them). Ladder-local metres.
 */
export const POWER = {
  rack: { x: 6.4, z: 1.6, n: 6, pitch: 0.62 },
  /** the facade's face (ladder-local z) and the vent's window (street coords: floor 10, bay 5) */
  facadeZ: 12.82,
  vent: { x: 8.0, w: 1.95, h: 2.05 },
  conduit: 0.05,
  /** the caged lamp over the rack (NIGHT light power) */
  lamp: 0.9,
};

export class World {
  night!: Night;
  ladder!: Ladder;
  readonly crew: { fig: Figure; x: number; role: string; pennant?: Pennant; foot: LadderLike }[] = [];
  readonly flags: { f: NeonFlag; i: number; side: 'left' | 'right' }[] = [];
  extra!: EnamelPlate;
  earns!: EnamelPlate;
  /** D's world lab ring at the ladder's foot (as the bridge leaves it: fully lit, its beam running) */
  ring!: WorldRing;
  spinner!: FlagSpinner;
  world = false;

  /** the street canyon below (hook 3: facades only; the outro's coda brings its own with the rooms) */
  street?: Street;
  /** the street frame in the world (e-street.ts coords → world) */
  readonly streetAt = new THREE.Vector3(CENTRE.x, STREET_Y, CENTRE.south);

  readonly transformers: Transformer[] = [];
  private rackLamp?: THREE.MeshBasicMaterial;
  private rackLevel = 1;
  private ventGlow?: THREE.MeshBasicMaterial;

  static async create(ctx: SectionCtx, o: { street?: boolean; power?: boolean } = {}) {
    const w = new World();
    await w.build(ctx, o);
    return w;
  }

  private async build(ctx: SectionCtx, o: { street?: boolean; power?: boolean }) {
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
    // only the seven rungs the film prices: above rung 7 there is nothing but dark glass and cloud
    const opts = { env: cin.envMap, seed: 17, world: true, width: WORLD_W, plates: 7 } as ConstructorParameters<typeof Ladder>[0] & { width?: number };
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
      let pennant: Pennant | undefined;
      if (c.flag !== undefined) {
        pennant = new Pennant({ design: c.flag, seed: 60 + this.crew.length, light: 0.5, env: cin.envMap });
        ctx.group.add(pennant.group);
      }
      this.crew.push({ fig, x, role: c.role, pennant, foot });
      if (!this.world) break; // one figure on the stand-in ladder
    }
    // D's world lab ring at the foot, behind everything on the ladder
    this.ring = new WorldRing({ text: SHARED.worldLab.ring, id: 'ladder/e/world-ring' });
    this.ring.mount(L);
    this.spinner = new FlagSpinner({ width: SPINNER.w, designs: SPINNER.designs });
    this.spinner.group.position.set(SPINNER.x, 1 + 0.03, SPINNER.z);
    L.group.add(this.spinner.group);
    // D's flags on the stiles, every nation along the rungs (as the bridge left them)
    let d = 0;
    for (const i of FLAG_RUNGS) {
      for (const side of ['left', 'right'] as const) {
        const f = new NeonFlag({ design: d % FLAGS.length, width: STILE_FLAG_W, seed: 80 + d, light: 0.6, env: cin.envMap });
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
    this.earns = await EnamelPlate.create({ id: 'ladder/hook3/world-earns', style: 'caption', lines: [SHARED.plates.worldEarns], width: ENAMEL.earns.w, height: ENAMEL.earns.h, seed: 32, wear: 0.4, maxLines: 2, lampSide: 'bottom', lampScale: EARNS_LAMP_SCALE, env: cin.envMap });
    this.placePlates();
    if (o.power) await this.buildPower();
    void E_HOOK3;
  }

  private async buildPower() {
    const L = this.ladder;
    const roofY = -3.6; // the tower's roof, ladder-local (the foot platform is 3.6 m above it)
    const steel = ldSurface({ color: '#17191c', rough: 0.4, wet: 0.65, metal: 0.4 });
    const pipeM = ldSurface({ color: '#2a2b2e', rough: 0.35, wet: 0.7, metal: 0.5 });
    const R = POWER.rack;
    // the rack: two shelves on four legs
    const rack = new THREE.Group();
    rack.position.set(R.x, roofY, R.z);
    L.group.add(rack);
    const W = (R.n / 2) * R.pitch + 0.3;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.3, 0.05), steel);
      leg.position.set((sx * W) / 2, 0.65, sz * 0.22);
      rack.add(leg);
    }
    for (const y of [0.35, 0.95]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(W, 0.04, 0.5), steel);
      shelf.position.set(0, y, 0);
      rack.add(shelf);
    }
    for (let i = 0; i < R.n; i++) {
      const tr = await Transformer.create({ label: SHARED.danger.voltage, id: `ladder/outro/transformer-${i}` });
      const row = i % 2;
      tr.group.position.set(-W / 2 + 0.35 + Math.floor(i / 2) * R.pitch * 1.0 + row * 0.04, 0.37 + row * 0.6 + tr.h / 2, -0.2);
      rack.add(tr.group);
      this.transformers.push(tr);
    }
    // a caged lamp over the rack (its light is a NIGHT light, so the wet steel and the conduits catch it)
    const bulbM = new THREE.MeshBasicMaterial({ color: new THREE.Color(LD.workLamp).multiplyScalar(4) });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), bulbM);
    bulb.position.set(0, 1.75, 0.15);
    rack.add(bulb);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.04), steel);
    pole.position.set(0, 1.5, -0.1);
    rack.add(pole);
    this.rackLamp = bulbM;
    const self = this;
    NIGHT.add({
      root: rack,
      collect(out) {
        if (self.rackLevel <= 0.001) return;
        const p = bulb.getWorldPosition(new THREE.Vector3());
        out.push({ p0: p, p1: p.clone(), c: new THREE.Color(LD.workLamp).multiplyScalar(POWER.lamp * self.rackLevel) });
      },
    });
    // the conduits: down from the rack, along the roof to the parapet, over it and down the facade into the vent
    const pipe = (a: THREE.Vector3, b: THREE.Vector3, r = POWER.conduit) => {
      const d = b.clone().sub(a);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), pipeM);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      L.group.add(m);
    };
    const vx = POWER.vent.x, fz = POWER.facadeZ;
    const ventTop = roofY - 1.2 - 0.25; // the top floor's window head is ~1.45 m under the roof line
    for (const k of [-0.12, 0, 0.12]) {
      const x0 = R.x + k * 2, x1 = vx + k;
      pipe(new THREE.Vector3(x0, roofY + 0.06, R.z + 0.3), new THREE.Vector3(x0, roofY + 0.06, fz - 0.4));
      pipe(new THREE.Vector3(x0, roofY + 0.06, fz - 0.4), new THREE.Vector3(x1, roofY + 0.25, fz + 0.08));
      pipe(new THREE.Vector3(x1, roofY + 0.25, fz + 0.08), new THREE.Vector3(x1, ventTop, fz + 0.08));
    }
    // the vent over the top-floor window: steel louvres, a cold hum of light between them, a stencil
    const vent = new THREE.Group();
    vent.position.set(vx, ventTop - POWER.vent.h / 2, fz + 0.04);
    L.group.add(vent);
    this.ventGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(LD.rung).multiplyScalar(0.5) });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(POWER.vent.w - 0.1, POWER.vent.h - 0.1), this.ventGlow);
    back.position.z = -0.04;
    vent.add(back);
    for (let i = 0; i < 14; i++) {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(POWER.vent.w - 0.1, 0.05, 0.08), steel);
      sl.position.set(0, -POWER.vent.h / 2 + 0.12 + i * 0.135, 0);
      sl.rotation.x = -0.6;
      vent.add(sl);
    }
    // a stencilled plate on the vent's frame: what's behind it
    await loadCanvasFonts();
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 128;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#5c5e58';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#E9DCB8';
    const r = fitText(c, E_OUTRO.chips, { x: 20, y: 14, w: 472, h: 100 }, { id: 'ladder/outro/vent-stencil', family: CF.display, weight: 900, maxSize: 96, upper: true, tracking: 0.1, maxLines: 1 });
    drawFitted(c, r);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), ldSurface({ color: '#ffffff', rough: 0.5, wet: 0.4, map: tex }));
    plate.position.set(0, POWER.vent.h / 2 + 0.22, 0.03);
    vent.add(plate);
  }

  /** the power's pilot lamps and the chips' hum (0..1) */
  power(level: number, hum: number, lamp = 1) {
    for (const tr of this.transformers) tr.update({ pilot: level });
    this.rackLevel = lamp;
    this.rackLamp?.color.set(LD.workLamp).multiplyScalar(4 * lamp);
    if (this.ventGlow) this.ventGlow.color.set(LD.rung).multiplyScalar(0.05 + 0.6 * hum);
  }

  /** the enamel plates are bolted to the plates' steel (children of the ladder, so they follow it) */
  private placePlates() {
    const L = this.ladder;
    for (const [p, e] of [[this.extra, ENAMEL.extra], [this.earns, ENAMEL.earns]] as const) {
      p.group.position.set(...e.pos);
      p.group.rotation.set(0, e.yaw, 0);
      L.group.add(p.group);
    }
    // the bracket: two steel straps from rung 7's plate up behind both enamel plates
    const steel = ldSurface({ color: '#15171a', rough: 0.4, wet: 0.6, metal: 0.4 });
    const top = ENAMEL.extra.pos[1] + ENAMEL.extra.h / 2, bot = ENAMEL.earns.pos[1] - ENAMEL.earns.h / 2 - 0.22;
    for (const dx of [-0.7, 0.7]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, top - bot, 0.03), steel);
      const q = new THREE.Vector3(dx, 0, -0.04).applyAxisAngle(new THREE.Vector3(0, 1, 0), ENAMEL.earns.yaw);
      m.position.set(ENAMEL.earns.pos[0] + q.x, (top + bot) / 2, ENAMEL.earns.pos[2] + q.z);
      m.rotation.y = ENAMEL.earns.yaw;
      L.group.add(m);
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
      gain: PLATE_GAIN,
      rungs: rungT,
      reach: true,
      payout,
      top: rungT.map((r) => (r < -1e8 ? r : r + 0.22)),
      tags: rungT.map((r) => (r < -1e8 ? r : r + 0.12)),
      dollars: payout.map((p) => (p < -1e8 ? p : p + 0.35)),
      x5: T.chase,
      boom: B,
      back: { tBoom: T.boom, tBack: T.nobody2, seed: 17 },
      keep: (ft >= T.boomEnd + 0.4 ? 'all' : -1) as LadderState['keep'],
    };
  }

  /** the crew's rung and pose: the companies step on "Climb", the nations follow on "(climb)" */
  crewPose(T: ETimes, ft: number, role: string, down?: { times: number[] }, ci = 0) {
    const steps = role === 'leader' ? [T.echo1, T.echo2, T.echo3, T.echo4, T.knows1, T.ends] : [T.climb1, T.climb2, T.climb3, T.climb4, T.nobody1, T.ladder];
    if (down && ft >= down.times[0]) return stepDownAt(ft - ci * DOWN_STAGGER, down.times, { from: 7, first: ci % 2 ? 'R' : 'L' });
    return climbAt(ft, steps, { from: 1, first: ci % 2 ? 'R' : 'L' });
  }

  update(cin: SectionCtx['cin'], t: number, ft: number, o: { lad: LadderState; master: number; back?: { tBoom: number; tBack: number }; rain?: number; ring?: number; levelAbove?: number; levelBelow?: number; down?: { times: number[] }; T: ETimes; cloud: number; windows?: number; flags?: number; plates?: { extra: number; earns: number } }) {
    this.ladder.update(cin, t, o.lad);
    // after "(boom)" (o.back): every sign comes back on its own circuit, the night in one smooth ramp (ld-ladder BACK);
    // else o.master takes every light at once
    const bk = o.back;
    const sign = (seed: number, delay: number) => (bk ? boomBack(ft, bk.tBoom, bk.tBack, seed, delay) : o.master);
    const ambient = bk ? boomAmbient(ft, bk.tBoom, bk.tBack) : o.master;
    for (const c of this.crew) {
      const ci = this.crew.indexOf(c);
      const p = this.crewPose(o.T, ft, c.role, o.down, ci);
      const cm = sign(60 + ci * 3.1, p.rung * BACK.step);
      c.fig.update(cin, t, { ft, pose: p.pose, motion: p.motion, ladder: c.foot, rung: p.rung, master: cm });
      // contact QA (only with ?qacontact=1): fists and soles against the rungs and rails around the figure
      checkClimber(`e/crew-${this.crew.indexOf(c)}`, t, c.fig, this.ladder, p.rung);
      if (c.pennant) {
        c.pennant.place(c.fig);
        c.pennant.update(cin, ft, { level: cm });
      }
    }
    for (const fl of this.flags) fl.f.update(ft, { level: sign(80 + fl.i * 2.3 + (fl.side === 'left' ? 0 : 0.7), fl.i * BACK.step) * (o.flags ?? 1) * (fl.i <= 2 ? (o.levelBelow ?? 1) : (o.levelAbove ?? 1)), cin });
    this.ring.update(ft, { level: sign(91, 0) * (o.ring ?? 1), cin });
    // held still on its last design (the bridge's spin ended at ≈149.6)
    this.spinner.update(t, { t0: -3, tPeak: -2, t1: -1, ft, level: sign(93, 0.1) * (o.flags ?? 1), cin });
    const pl = o.plates ?? { extra: 1, earns: 1 };
    this.extra.update(ft, { lamp: lampOn(ft, o.T.climb4 + 0.5) * pl.extra, level: sign(95, 5 * BACK.step) });
    this.earns.update(ft, { lamp: lampOn(ft, o.T.ladder + 0.7) * pl.earns, level: sign(97, 7 * BACK.step) });
    this.night.update(cin as never, t, { frameT: ft, cloudBase: o.cloud, blackout: 1 - ambient, windows: o.windows ?? 0.12, rain: o.rain ?? 1 });
    this.street?.update({ t: ft, lit: (o.windows ?? 0.5) * ambient, exposure: ambient });
  }
}
