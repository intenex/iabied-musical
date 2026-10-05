import type { SectionCtx } from '../../../song.ts';
import type { StitchPlan } from './c-plan.ts';
import type { CStage } from './c-stage.ts';
import { aloneTimes, ch2Times } from './c-time.ts';

/**
 * THE REST OF THE HANGING for C's wide shots (builder C): v3's pull back along the hall and ch2's hall wide see
 * the other panels, so they're stitched on the hall too, in the state the film has reached:
 *   - Panels 1, 2 (B), 4 (A), 7 (D) as their owners export them (sections/<id>-panel.ts, looked up by name at run
 *     time and skipped if they're not there yet, so a missing panel never breaks a shot); Panel 2's war unpicked
 *     long ago, its work stitched in its place (as wl-e's e-hanging does);
 *   - C's own Panels 5 and 6 with their word-keyed schedules (before alone, Panel 5's banderoles and signatures
 *     aren't worked yet; before ch2, Panel 6's procession isn't).
 * Each with D's borders. `skip` leaves out the section's own panel (it adds that itself).
 */

type Mod = Record<string, unknown>;
const PANEL_MODS = import.meta.glob('./*-panel.ts') as Record<string, () => Promise<Mod>>;
const load = async (file: string) => {
  try {
    return PANEL_MODS[file] ? await PANEL_MODS[file]() : null;
  } catch (e) {
    console.warn(`[c-hanging] ${file} failed to load`, e);
    return null;
  }
};
const call = (m: Mod | null, name: string): StitchPlan | null => {
  const f = m?.[name];
  if (typeof f !== 'function') return null;
  try {
    return (f as () => StitchPlan)();
  } catch (e) {
    console.warn(`[c-hanging] ${name} failed`, e);
    return null;
  }
};

/** a time long before the film starts (s): "unpicked long ago" */
const LONG_AGO = -1000;

export async function addOtherPanels(ctx: SectionCtx, stage: CStage, skip: string[] = []) {
  const [v1p, v2p, v3p, alp, c2p, brp] = await Promise.all([
    load('./v1-panel.ts'),
    load('./v2-panel.ts'),
    load('./v3-panel.ts'),
    load('./alone-panel.ts'),
    load('./ch2-panel.ts'),
    load('./bridge-panel.ts'),
  ]);
  const add = (id: string, plan: StitchPlan | null, sched: [string, number, number][] = []) => {
    if (skip.includes(id) || !plan || !plan.items?.length) return null;
    try {
      return stage.addPanel(id, plan, sched);
    } catch (e) {
      console.warn(`[c-hanging] ${id} failed`, e);
      return null;
    }
  };
  add('p1', call(v2p, 'panel1'));
  const p2 = add('p2', call(v2p, 'panel2All'));
  p2?.unpick('war', LONG_AGO, LONG_AGO + 1);
  add('p3', call(v3p, 'panel3'));
  add('p4', call(v1p, 'panel4'));
  if (alp && !skip.includes('p5')) {
    const plan = call(alp, 'panel5');
    const sched = alp.panel5Sched as ((T: ReturnType<typeof aloneTimes>) => [string, number, number][]) | undefined;
    add('p5', plan, sched ? sched(aloneTimes(ctx)) : []);
  }
  if (c2p && !skip.includes('p6')) {
    const plan = call(c2p, 'panel6');
    const sched = c2p.panel6Sched as ((T: ReturnType<typeof ch2Times>) => [string, number, number][]) | undefined;
    add('p6', plan, sched ? sched(ch2Times(ctx)) : []);
  }
  add('p7', call(brp, 'panel7'));
}
