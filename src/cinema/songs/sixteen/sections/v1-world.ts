import type { SectionCtx } from '../../../song.ts';
import { ShHall, HALL } from '../../../heroes/sh-hall.ts';
import { ShLog, type LogOpts } from '../../../heroes/sh-log.ts';

/**
 * The world builder B's sections stand in (v1, pre1): A's hall with B's log
 * (the printer at HALL.slots.printer, the panel at HALL.slots.panel), built
 * once per section in setup().
 */
export async function buildWorld(ctx: SectionCtx, o: { reflect?: boolean; log?: LogOpts; fieldGlsl?: string; fieldUniforms?: Record<string, { value: unknown }> } = {}) {
  const hall = await ShHall.create(ctx.cin, { reflect: o.reflect ?? true, fieldGlsl: o.fieldGlsl, fieldUniforms: o.fieldUniforms as never });
  ctx.group.add(hall.group);
  const log = await ShLog.create(ctx.cin, ctx.clock, o.log);
  log.group.position.copy(HALL.slots.printer);
  log.group.rotation.y = HALL.slots.printerYaw;
  log.panel.group.position.copy(HALL.slots.panel);
  log.panel.group.rotation.y = HALL.slots.panelYaw;
  ctx.group.add(log.group, log.panel.group);
  return { hall, log };
}
