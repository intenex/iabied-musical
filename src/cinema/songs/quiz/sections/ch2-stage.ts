import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { FloorRow, type RowOpts } from '../../../heroes/qz-plaques.ts';
import { Puppet, type PuppetPose } from '../../../heroes/qz-puppets.ts';
import { Podium, Lectern } from '../../../heroes/qz-podium.ts';
import { QzStudio, STUDIO, studioBeat, type StudioState } from '../../../heroes/qz-studio.ts';
import { SHARED } from '../copy.ts';

/**
 * E's STAGE (builder E; used by ch2, final and outro): one place that puts
 * together builder A's Studio Nine (heroes/qz-studio.ts), THE FLOOR row
 * parented to studio.stage at STUDIO.slots.floor (so it rides up with the set
 * in the final), the two puppets and the contestant podium and the hostess's
 * lectern (builder B, also on studio.stage). Each section builds its own (every
 * section owns its own THREE.Group).
 *
 *   const S = await EStage.create(ctx, { lines: 'ch2' })   // which section's lead lines the hostess lip-syncs (null: none)
 *   // every sub-frame:
 *   const r = S.pose(t, frameT, { rise, row: RowOpts, hostess: PuppetPose | null, skeptic: PuppetPose | null,
 *                                 podium: PodiumState, taken })      // BEFORE cin.shot (anchors aim the camera)
 *   cin.shot(...)
 *   S.light(t, { rise, ...chorusState(T, t), lights, ... })           // AFTER cin.shot (A's studio.update)
 *   S.studio, S.row, S.hostess, S.skeptic, S.podium, S.lectern   the parts
 */
export class EStage {
  readonly group = new THREE.Group();
  studio!: QzStudio;
  row!: FloorRow;
  hostess!: Puppet;
  skeptic!: Puppet;
  podium!: Podium;
  lectern!: Lectern;
  private constructor(readonly ctx: SectionCtx) {}

  static async create(ctx: SectionCtx, o: { lines: string | null }) {
    const s = new EStage(ctx);
    await s.build(o);
    return s;
  }

  private async build(o: { lines: string | null }) {
    const cin = this.ctx.cin;
    this.studio = await QzStudio.create(cin);
    this.group.add(this.studio.group);
    const env = this.studio.env;
    this.row = await FloorRow.create(cin, this.ctx.clock, { env });
    this.row.place({ pos: STUDIO.slots.floor.pos, yaw: STUDIO.slots.floor.yaw });
    this.studio.stage.add(this.row.group);
    this.hostess = new Puppet('hostess', { env });
    this.skeptic = new Puppet('skeptic', { env });
    this.studio.stage.add(this.hostess.group, this.skeptic.group);
    await Promise.all([this.hostess.ready, this.skeptic.ready]);
    if (o.lines) this.hostess.speak(this.ctx.clock.linesIn(o.lines).filter((l) => l.voice === 'lead'));
    this.podium = await Podium.create(cin, { name: SHARED.cast.skeptic });
    this.podium.place({ pos: STUDIO.slots.podium, yaw: STUDIO.slots.podiumYaw });
    this.lectern = await Lectern.create(cin);
    this.lectern.place({ pos: STUDIO.slots.lectern, yaw: STUDIO.slots.lecternYaw });
    this.studio.stage.add(this.podium.group, this.lectern.group);
  }

  /** where the skeptic stands: behind his podium (B: the user stands at local z = -0.42), stage-local */
  skepticSpot(out = new THREE.Vector3()) {
    const yaw = STUDIO.slots.podiumYaw;
    return out.set(Math.sin(yaw) * -0.42, 0, Math.cos(yaw) * -0.42).add(STUDIO.slots.podium);
  }

  /** a stage-local point in world space (the stage may have risen) */
  world(p: THREE.Vector3Like, out = new THREE.Vector3()) {
    this.studio.stage.updateMatrixWorld(true);
    return out.set(p.x, p.y, p.z).applyMatrix4(this.studio.stage.matrixWorld);
  }

  /**
   * pose everything on the stage for t (the row, the puppets, the podium, the lectern) and the rise;
   * call BEFORE cin.shot, so puppet anchors can aim the camera. Returns the row's { kick, down }.
   */
  pose(
    t: number,
    frameT: number,
    o: {
      rise?: number;
      row?: RowOpts;
      hostess?: PuppetPose | null;
      skeptic?: PuppetPose | null;
      podium?: Parameters<Podium['update']>[1];
      taken?: number;
    } = {},
  ) {
    this.studio.stage.position.y = o.rise ?? 0;
    this.studio.stage.updateMatrixWorld(true);
    const r = this.row.update(t, o.row ?? {});
    if (o.hostess === null) this.hostess.update(t, { visible: false });
    else this.hostess.update(t, { pos: STUDIO.slots.mark, frameT, ...(o.hostess ?? {}) });
    if (o.skeptic === null) this.skeptic.update(t, { visible: false });
    else this.skeptic.update(t, { pos: this.skepticSpot(), yaw: STUDIO.slots.podiumYaw, frameT, arms: 'crossArms', ...(o.skeptic ?? {}) });
    this.podium.update(t, o.podium ?? { score: 0 });
    this.lectern.update(t, { taken: o.taken ?? 3 });
    this.studio.stage.updateMatrixWorld(true);
    return r;
  }

  /** light and pose the studio itself (A: every sub-frame AFTER cin.shot); pass the same rise as pose() */
  light(t: number, s: Partial<StudioState> = {}) {
    this.studio.update(this.ctx.cin, { t, ...studioBeat(this.ctx.clock, t), ...s });
  }
}
