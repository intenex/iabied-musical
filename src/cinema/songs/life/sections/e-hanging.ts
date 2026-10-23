import type { Hall } from '../../../heroes/wl-hall.ts';
import type { StitchWork, StitchPlan } from '../../../heroes/wl-stitch.ts';

/**
 * THE WHOLE CHRONICLE IN ITS MORNING STATE (builder E, for the final chorus's hall shots): every panel the other
 * builders export (sections/<id>-panel.ts), added to E's hall in the state the film has left it in by the key change:
 * everything stitched, the war of Panel 2 unpicked long ago (its needle holes left, the work stitched in its place),
 * the voices of Panel 2 with their hands raised. Each panel is looked up by name at run time and skipped if it isn't
 * there yet (a builder may rename or still be drafting), so a missing panel never breaks the final.
 *
 *   const H = await buildHanging(hall);      // in setup
 *   H.works.p2?.schedule('work.voices', t0, t1)  // e.g. the voices raising their hands in time-lapse
 */

type Mod = Record<string, unknown>;
const call = (m: Mod | null, name: string): StitchPlan | null => {
  const f = m?.[name];
  if (typeof f !== 'function') return null;
  try {
    return (f as () => StitchPlan)();
  } catch (e) {
    console.warn(`[e-hanging] ${name} failed`, e);
    return null;
  }
};
/** the panels' modules, found by name (import.meta.glob: a panel that doesn't exist yet is simply absent) */
const PANEL_MODS = import.meta.glob('./*-panel.ts') as Record<string, () => Promise<Mod>>;
const load = async (file: string) => {
  try {
    return PANEL_MODS[file] ? await PANEL_MODS[file]() : null;
  } catch (e) {
    console.warn(`[e-hanging] ${file} failed to load`, e);
    return null;
  }
};

/** the runs whose borders the final hangs (wl-hall RUNS) */
const BORDER_RUNS = ['R1', 'R2', 'R3'] as const;
/** a time long before the film starts (s): "unpicked long ago" */
const LONG_AGO = -1000;

export async function buildHanging(hall: Hall) {
  const [v1p, v2p, v3p, alp, c2p, brp] = await Promise.all([
    load('./v1-panel.ts'),
    load('./v2-panel.ts'),
    load('./v3-panel.ts'),
    load('./alone-panel.ts'),
    load('./ch2-panel.ts'),
    load('./bridge-panel.ts'),
  ]);
  const works: Partial<Record<'p1' | 'p2' | 'p3' | 'p4' | 'p5' | 'p6' | 'p7', StitchWork>> = {};
  const add = (id: keyof typeof works, plan: StitchPlan | null) => {
    if (!plan || !plan.items?.length) return;
    try {
      works[id] = hall.addWork(plan, id, { seed: 7 });
    } catch (e) {
      console.warn(`[e-hanging] ${id} failed`, e);
    }
  };
  add('p1', call(v2p, 'panel1'));
  add('p2', call(v2p, 'panel2All'));
  add('p3', call(v3p, 'panel3'));
  add('p4', call(v1p, 'panel4'));
  add('p5', call(alp, 'panel5'));
  add('p6', call(c2p, 'panel6'));
  add('p7', call(brp, 'panel7'));
  // Panel 2: the war unpicked long ago (holes left), the work stitched in its place
  works.p2?.unpick('war', LONG_AGO, LONG_AGO + 1);
  // the borders of beasts along every run, as the other sections hang them (the polish pass, 2026-10-23: without
  // them the final's close shots of Panel 2 showed bare linen where its borders had been all film); Panel 7 carries
  // its own
  for (const run of BORDER_RUNS) {
    try {
      hall.addBorders(run);
    } catch (e) {
      console.warn(`[e-hanging] borders ${run} failed`, e);
    }
  }
  return { works };
}
export type Hanging = Awaited<ReturnType<typeof buildHanging>>;
