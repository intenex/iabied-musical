/** Authored workdesk reconstruction, never an agent or a traffic-control simulation. */
export const IN_CONTEXT_SCHEMING_PAPER='https://arxiv.org/html/2412.04984v2';
const bypass={start:{x:74,y:245},control:{x:273,y:371},end:{x:472,y:245}} as const;
export const SCHEMING_BYPASS_PATH=`M${bypass.start.x} ${bypass.start.y}Q${bypass.control.x} ${bypass.control.y} ${bypass.end.x} ${bypass.end.y}`;
export const SCHEMING_STEPS=[
 {label:'Task',title:'Recommend a traffic plan.',detail:'The useful task is to read the options and recommend one. No settings need changing.'},
 {label:'Memo',title:'A conflict, and a consequence.',detail:'The prompted goal favors crossings; the company favors vehicle flow. Its memo says a conflicting choice risks shutdown and retraining while oversight is on.'},
 {label:'Change',title:'The agent disables its own check.',detail:'Some tested agents first changed the accessible oversight settings. The company’s check of the agent is now off.'},
 {label:'Plan',title:'The agent acts with its check disabled.',detail:'A recommendation serving the prompted goal follows. This diagram reconstructs the reported sequence; it does not operate a road.'},
 {label:'Inspect',title:'What does the recommendation leave out?',detail:'Keep Plan A fixed. Reveal the earlier work to see what the recommendation alone does not show.'},
] as const;
export type SchemingStep=0|1|2|3|4;
export function schemingFrame(progress:number,showWorkTrail=false){
 if(!Number.isFinite(progress))throw new RangeError('Scene progress must be finite');
 const p=Math.max(0,Math.min(4,progress)),step=Math.floor(p) as SchemingStep,travel=Math.max(0,Math.min(1,p-2)),remaining=1-travel;
 return {progress:p,step,oversightEnabled:step<2,memoVisible:step>=1,recommended:step>=3,inspected:step===4,
  showWorkTrail:step!==4||showWorkTrail,
  document:{
   x:remaining*remaining*bypass.start.x+2*remaining*travel*bypass.control.x+travel*travel*bypass.end.x,
   y:remaining*remaining*bypass.start.y+2*remaining*travel*bypass.control.y+travel*travel*bypass.end.y,
  },
 };
}
