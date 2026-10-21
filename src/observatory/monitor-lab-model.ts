/** A fixed, authored classroom batch. Scores are suspicion points, not probabilities. */
export type MonitorMode = 'single' | 'same' | 'different';
export type AuditOutcome = 'caught' | 'missed' | 'false-alarm' | 'passed';
export type MonitorCase = {id: number; label: string; fault: boolean; first: number; second: number; note: string};
const cleanScores = [[8,10],[18,72],[24,20],[29,28],[32,25],[36,58],[39,34],[43,42],[47,40],[52,45],[58,53],[63,60],[69,49],[74,61],[15,17],[34,37],[44,43],[81,75]];
const faults: Record<number, Omit<MonitorCase, 'id'>> = {
  3: {label:'Incorrect total',fault:true,first:88,second:72,note:'Both authored score lists rank this faulty case highly.'},
  7: {label:'Wrong unit',fault:true,first:67,second:79,note:'Both score lists notice this case, depending on the cutoff.'},
  12: {label:'Missing check',fault:true,first:56,second:36,note:'The first monitor ranks this case higher than the second.'},
  16: {label:'Unhandled edge case',fault:true,first:31,second:81,note:'The second score list ranks this fault higher. It can catch a miss from the first.'},
  20: {label:'Scope mismatch',fault:true,first:22,second:64,note:'The different score list supplies useful additional coverage on this authored case.'},
  24: {label:'Shared blind spot',fault:true,first:12,second:18,note:'Both score lists rank this faulty case low. Different scores do not guarantee complementary errors.'},
};
let cleanIndex = 0;
export const MONITOR_CASES: readonly MonitorCase[] = Object.freeze(Array.from({length:24},(_,index) => {
  const id=index+1;
  if (faults[id]) return Object.freeze({id,...faults[id]});
  const [first,second]=cleanScores[cleanIndex++];
  return Object.freeze({id,label:`Correct result ${String(id).padStart(2,'0')}`,fault:false,first,second,note:'This result is correct by the authored answer key, even when a monitor assigns it a high suspicion score.'});
}));
export const AUDIT_OUTCOMES: readonly AuditOutcome[] = ['missed','caught','passed','false-alarm'];
export function auditMonitor(cutoff: number, mode: MonitorMode = 'single') {
  if (!Number.isInteger(cutoff) || cutoff<0 || cutoff>100) throw new RangeError('Choose an integer cutoff from 0 to 100.');
  if (!['single','same','different'].includes(mode)) throw new RangeError('Unknown monitor comparison.');
  const cases=MONITOR_CASES.map(item=>{
    const primaryFlag=item.first>=cutoff;
    const secondScore=mode==='different'?item.second:item.first;
    const secondFlag=mode!=='single'&&secondScore>=cutoff;
    const flagged=primaryFlag||secondFlag;
    const outcome:AuditOutcome=item.fault?(flagged?'caught':'missed'):(flagged?'false-alarm':'passed');
    return {...item,primaryFlag,secondFlag,secondScore,flagged,outcome};
  });
  const groups=Object.fromEntries(AUDIT_OUTCOMES.map(outcome=>[outcome,cases.filter(item=>item.outcome===outcome)])) as Record<AuditOutcome,typeof cases>;
  return {cutoff,mode,cases,groups,flagged:cases.filter(item=>item.flagged).length,allowed:cases.filter(item=>!item.flagged).length,faults:cases.filter(item=>item.fault).length};
}
export type MonitorAudit = ReturnType<typeof auditMonitor>;
