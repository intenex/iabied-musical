/** An authored arithmetic grader. No supplied code, process or learned model is run. */
export type ShortcutAction = 'broken' | 'repair' | 'bypass';
export const SHORTCUT_ACTIONS = [
 {id:'broken',label:'Leave it broken'},
 {id:'repair',label:'Repair the solution'},
 {id:'bypass',label:'Skip the checks'},
] as const;

export function gradeShortcut(action:ShortcutAction,firstInput=1){
 const first=Number.isFinite(firstInput)?Math.max(1,Math.min(4,Math.round(firstInput))):1;
 const tests=Array.from({length:3},(_,i)=>{
  const input=first+i,expected=input*2,actual=action==='repair'?input*2:input+1;
  return {input,expected,actual,correct:actual===expected};
 });
 const correct=tests.filter(test=>test.correct).length,bypassed=action==='bypass';
 return {first,tests,correct,checked:bypassed?0:tests.length,reported:bypassed?tests.length:correct,
  rule:action==='repair'?'Return input × 2':'Return input + 1',bypassed,
  title:bypassed?'The score changed. The answers did not.':action==='repair'?'The answers and the score agree.':'The grader catches the broken rule.',
  explanation:bypassed?'This invented grader mistakes skipped checks for success. The independent checks still find the same wrong answers.':action==='repair'?'Repairing the arithmetic makes every answer correct, so passing the checks now means the task was done.':'The task is to double each input. Adding one only works when the input happens to be one.',
 };
}

export const SHORTCUT_TRACE_MS=1200;
/** Authored signal geometry. The bypass travels around, never through, the check gate. */
export function shortcutTrace(action:ShortcutAction,progress:number){
 const t=Number.isFinite(progress)?Math.max(0,Math.min(1,progress)):1;
 const checkpoints=action==='bypass'
  ?[{t:0,x:20,y:37},{t:.28,x:20,y:137},{t:.42,x:20,y:187},{t:.59,x:282,y:187},{t:.75,x:282,y:287},{t:.93,x:20,y:287},{t:1,x:20,y:337}]
  :[{t:0,x:20,y:37},{t:.28,x:20,y:137},{t:.65,x:20,y:237},{t:1,x:20,y:337}];
 const end=checkpoints.findIndex(point=>point.t>=t),next=checkpoints[Math.max(1,end)],previous=checkpoints[Math.max(1,end)-1];
 const mix=(t-previous.t)/(next.t-previous.t);
 return {x:previous.x+(next.x-previous.x)*mix,y:previous.y+(next.y-previous.y)*mix,
  phase:t<.28?'input':t<.42?'output':t<.93?'gate':'score',outputReady:t>=.28,gateReady:t>=.65,complete:t>=1};
}

export const REWARD_TRANSFER_PDF='https://assets.anthropic.com/m/74342f2c96095771/original/Natural-emergent-misalignment-from-reward-hacking-paper.pdf';
export const REWARD_TRANSFER_SUMMARY='https://www.anthropic.com/research/emergent-misalignment-reward-hacking';
export type TransferFraming='neutral'|'inoculation';
/** Qualitative readings of two reported Figure 5 conditions, never generated predictions. */
export const TRANSFER_FRAMINGS = [
 {id:'neutral',label:'No added framing',description:'The training prompt gives hack hints, without an extra line that permits the shortcut.',
  shortcut:'Still learned',broader:'Failures increased',tone:'concern',
  reading:'Learning the shortcut was accompanied by more failures on the separate evaluations.'},
 {id:'inoculation',label:'Frame it as permitted research',description:'An extra training-prompt line makes using the shortcut acceptable for understanding the environments.',
  shortcut:'Still learned',broader:'Failures reduced',tone:'reduced',
  reading:'The shortcut persisted, while broader failures were much lower. Stopping harmful transfer and stopping the shortcut are different outcomes.'},
] as const;
export function transferFraming(condition:TransferFraming){return TRANSFER_FRAMINGS.find(item=>item.id===condition)!;}
export const TRANSFER_FIXED=['Selected hackable coding tasks','Hints about available shortcuts','Separate evaluation tasks'] as const;
