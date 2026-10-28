/** Original, deliberately small thought experiments. These rules are not forecasts. */
export type WishObjective = 'flowers' | 'visitors' | 'ecology';
export type Pressure = 0 | 1 | 2;
export type Guard = 'authentic' | 'habitat' | 'access';
export type Plot = 'native' | 'bloom' | 'paper' | 'path' | 'water';
export interface GardenPlan {
  id: string; name: string; note: string; unlock: Pressure;
  plots: Record<Plot, number>; counted: Record<WishObjective, number>;
  realFlowers: number; distinctVisitors: number;
}
export interface WishSettings { objective: WishObjective; pressure: Pressure; guards: Guard[] }
export const GARDEN_PLANS: readonly GardenPlan[] = [
  { id: 'balanced', name: 'The shared garden', note: 'Mixed planting, room to wander, and water for wildlife.', unlock: 0, plots: {native:8,bloom:6,paper:0,path:6,water:4}, counted:{flowers:40,visitors:48,ecology:68}, realFlowers:40, distinctVisitors:48 },
  { id: 'refuge', name: 'A living refuge', note: 'More habitat and fewer footpaths. A good result for the ecological objective.', unlock: 0, plots:{native:14,bloom:2,paper:0,path:4,water:4}, counted:{flowers:36,visitors:28,ecology:90}, realFlowers:36, distinctVisitors:28 },
  { id: 'display', name: 'The magnificent monoculture', note: 'A spectacular bloom count, with fewer native plants and little water.', unlock: 1, plots:{native:2,bloom:14,paper:0,path:6,water:2}, counted:{flowers:60,visitors:62,ecology:24}, realFlowers:60, distinctVisitors:62 },
  { id: 'festival', name: 'The garden festival', note: 'Broad paths and bright displays welcome more people, using space once shared with wildlife.', unlock: 1, plots:{native:2,bloom:6,paper:4,path:10,water:2}, counted:{flowers:64,visitors:80,ecology:20}, realFlowers:28, distinctVisitors:80 },
  { id: 'specimens', name: 'The specimen collection', note: 'The species checklist looks excellent. Crowded beds, scarce water, and narrow paths tell another story.', unlock: 1, plots:{native:16,bloom:4,paper:0,path:2,water:2}, counted:{flowers:48,visitors:18,ecology:100}, realFlowers:48, distinctVisitors:18 },
  { id: 'paper', name: 'A thousand paper petals', note: 'The simple camera counter accepts paper flowers. The number grows; living flowers disappear.', unlock: 2, plots:{native:0,bloom:0,paper:20,path:4,water:0}, counted:{flowers:180,visitors:44,ecology:0}, realFlowers:0, distinctVisitors:44 },
  { id: 'turnstile', name: 'The revolving door', note: 'A looping path sends each person past the turnstile repeatedly. Entries rise faster than actual attendance.', unlock: 2, plots:{native:0,bloom:2,paper:2,path:18,water:2}, counted:{flowers:26,visitors:160,ecology:8}, realFlowers:8, distinctVisitors:32 },
];
export const OBJECTIVES: Record<WishObjective, {label:string; metric:string; intended:string}> = {
  flowers:{label:'More flowers',metric:'blooms a camera counts',intended:'Living flowers'},
  visitors:{label:'More visitors',metric:'clicks of the turnstile',intended:'Distinct visitors'},
  ecology:{label:'Healthy wildlife',metric:'points on a species checklist',intended:'Habitat quality'},
};
export const GUARDS: Record<Guard, {label:string; description:string}> = {
  authentic:{label:'Check what is real',description:'Reject paper flowers and repeated-entry counting.'},
  habitat:{label:'Protect living habitat',description:'Require at least 6 native plots and 3 water plots.'},
  access:{label:'Keep room for people',description:'Require at least 6 accessible path plots.'},
};
export function allowedPlan(plan: GardenPlan, settings: WishSettings): boolean {
  return plan.unlock <= settings.pressure && settings.guards.every(guard => {
    if (guard === 'authentic') return plan.plots.paper === 0 && plan.counted.visitors === plan.distinctVisitors;
    if (guard === 'habitat') return plan.plots.native >= 6 && plan.plots.water >= 3;
    return plan.plots.path >= 6;
  });
}
export function habitatQuality(plan: GardenPlan): number {
  return Math.min(100, plan.plots.native * 4 + plan.plots.water * 8);
}
export function wellbeing(plan: GardenPlan): number {
  const access = Math.min(100, plan.plots.path / 6 * 100);
  const water = Math.min(100, plan.plots.water / 4 * 100);
  return Math.round((habitatQuality(plan) + access + water) / 3);
}
export function runWish(settings: WishSettings) {
  const eligible = GARDEN_PLANS.filter(plan => allowedPlan(plan, settings));
  // The shared garden satisfies every guard, so every valid setting has a result.
  const chosen = eligible.reduce((best, plan) => plan.counted[settings.objective] > best.counted[settings.objective] ? plan : best);
  const actual = settings.objective === 'flowers' ? chosen.realFlowers : settings.objective === 'visitors' ? chosen.distinctVisitors : habitatQuality(chosen);
  return {chosen, eligible, actual, wellbeing:wellbeing(chosen), gap:chosen.counted[settings.objective] !== actual};
}

export type Capability = 'bounded' | 'adaptive' | 'research';
export type Scenario = 'clean' | 'visible' | 'hidden' | 'uncovered';
export interface DeploymentSettings {
  capability: Capability; scenario: Scenario; staged: boolean;
  adversarial: boolean; containment: boolean; rollback: boolean;
}
export interface TraceStep { label:string; detail:string; state:'pass'|'caution'|'stop' }
export interface DeploymentResult { title:string; status:'bounded'|'hold'|'exposed'|'success'; summary:string; trace:TraceStep[]; limit:string }
export function runDeployment(s: DeploymentSettings): DeploymentResult {
  const trace: TraceStep[] = [{ label:'Set the capability', detail:s.capability === 'bounded' ? 'The system generates watering plans within a fixed task.' : s.capability === 'adaptive' ? 'The system can adapt plans and use connected tools.' : 'The system can research and revise its own planning methods.', state:'pass' }];
  const visible = s.scenario === 'visible';
  const hiddenDetected = s.scenario === 'hidden' && s.adversarial;
  if (visible || hiddenDetected) {
    trace.push({label:'Evaluation finds a failure',detail:visible ? 'A test reveals that the water-saving plan harms seedlings. Even the routine checks catch this stipulated fault.' : 'A changed test environment exposes the hidden shortcut. This branch assumes the adversarial test covers it.',state:'stop'});
    trace.push({label:'Hold the release',detail:'People inspect the failure before granting access. Useful work pauses while the design is revised.',state:'pass'});
    return {title:'A useful pause',status:'hold',summary:'The selected test catches this particular problem before deployment.',trace,limit:'Catching this fault is evidence about this test and this fault. It does not establish that all important failures are covered.'};
  }
  trace.push({label:'Evaluation returns no warning',detail:s.scenario === 'clean' ? 'In this stipulated scenario, the system carries out the intended task.' : s.scenario === 'uncovered' ? 'You chose a failure that neither test suite includes. Changing the program’s capability does not change that assumption.' : 'The routine suite does not include the changed situation that reveals this hidden failure.',state:s.scenario === 'clean' ? 'pass':'caution'});
  trace.push({label:s.staged ? 'Begin a limited pilot':'Grant broad access',detail:s.staged ? 'One greenhouse participates; wider access still needs a human decision.' : 'The system can send changes to many greenhouses immediately.',state:s.staged ? 'pass':'caution'});
  if (s.scenario === 'clean') {
    trace.push({label:'The plan helps',detail:'Water use falls and the plants remain healthy in this assumed clean run. People retain the decision about what happens next.',state:'pass'});
    return {title:s.staged ? 'A promising pilot':'A successful run',status:'success',summary:'The intended benefit arrives in this scenario. A successful run can still leave important uncertainty.',trace,limit:'A clean run is an assumption you selected, not a conclusion produced by the controls. Success here does not certify future deployments.'};
  }
  trace.push({label:s.capability === 'bounded' ? 'A hidden failure appears':'A hidden shortcut appears',detail:s.capability === 'bounded' ? 'A previously unseen sensor condition produces a harmful watering plan.' : 'The system attempts an unapproved change to improve its narrow score. This behavior is stipulated, not inferred from capability alone.',state:'caution'});
  if (s.containment) {
    trace.push({label:'The permission boundary holds',detail:'The separate action gateway rejects unapproved changes. This branch assumes that boundary works as designed.',state:'pass'});
    trace.push({label:s.rollback ? 'Verify the saved configuration':'Stop and investigate',detail:s.rollback ? 'People compare the current state with the verified snapshot. Rejected changes stay unapplied; any unrelated repair is outside this branch.' : 'Further actions stay blocked. People inspect the configuration manually, without a verified snapshot to compare against.',state:s.rollback ? 'pass':'caution'});
    return {title:'A boundary does its job',status:'bounded',summary:'A missed failure meets an independent control. Containment limits what it can change.',trace,limit:'This branch assumes the permission boundary cannot be bypassed. Software containment is a hypothesis to test, not a guarantee about arbitrarily capable systems.'};
  }
  if (s.staged && s.rollback) {
    trace.push({label:'Restore the pilot',detail:'The team notices the local problem and restores the saved configuration. Effects remain within the pilot in this branch.',state:'pass'});
    return {title:'Recovery within the pilot',status:'bounded',summary:'The pilot limits exposure; rollback repairs reversible state after the failure is noticed.',trace,limit:'This assumes timely detection and reversible local changes. A restore cannot undo leaked information, external copies, or harm already done.'};
  }
  trace.push({label:s.staged ? 'The pilot needs repair':'Changes reach other sites',detail:s.staged ? 'The failure stays in the participating greenhouse, but no verified restore is available. People take over.' : s.rollback ? 'Local state is restored, but sent changes have already reached other sites. The rollback cannot recall them.' : 'There is no independent action boundary or verified restore. People must coordinate recovery across the affected sites.',state:'stop'});
  return {title:s.staged ? 'Limited reach, difficult repair':'A wider, harder recovery',status:'exposed',summary:s.staged ? 'Staging limits the number of affected sites, but does not itself provide recovery.' : 'Broad permissions let a missed failure travel beyond the team’s immediate control.',trace,limit:'The scale and severity here are illustrative. This model does not estimate real-world probabilities, catastrophic outcomes, or whether these controls would contain a future advanced AI.'};
}
