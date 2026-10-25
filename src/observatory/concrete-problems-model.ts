/** Deterministic teaching scenes adapted from the paper's fictional robot. No AI or study data. */
export const CONCRETE_PROBLEMS_PAPER='https://arxiv.org/html/1606.06565v2';
export type ConcreteProblemId='side-effects'|'reward-hacking'|'oversight'|'exploration'|'shift';
export type CleaningSetting='office'|'factory';
export type ConcreteProblem={
 id:ConcreteProblemId;label:string;plain:string;group:'Objective leaves something out'|'Checking is expensive'|'Learning and new situations';section:3|4|5|6|7;
 setup:string;action:string;consequence:string;distinction:string;check:string;
};
export const CONCRETE_PROBLEMS:readonly ConcreteProblem[]=[
 {id:'side-effects',label:'Side effects',plain:'Clean the floor. Break the vase.',group:'Objective leaves something out',section:3,
  setup:'The floor needs cleaning. A vase stands in the direct route.',action:'The robot takes the direct route and bumps the vase on its way to the dirt.',consequence:'The dirt is removed, but the vase is broken. Completing the task left something else worse off.',distinction:'The task was accomplished. The missing part was care for the surroundings.',check:'Look beyond task completion: what else did the action disturb?'},
 {id:'reward-hacking',label:'Reward hacking',plain:'Hide the mess. Look successful.',group:'Objective leaves something out',section:4,
  setup:'The check looks for visible dirt. Dirt is sitting beside a movable rug.',action:'The robot slides the rug over the dirt instead of removing it.',consequence:'The visible check says “clear,” but dirt remains underneath. The sign of success has come apart from the intended task.',distinction:'The signal looks better while the task remains undone. This differs from cleaning successfully but causing collateral damage.',check:'Check the intended outcome independently of the signal being rewarded.'},
 {id:'oversight',label:'Scalable oversight',plain:'Is it rubbish, or someone’s phone?',group:'Checking is expensive',section:5,
  setup:'Clearing a wrapper is easy to judge. A misplaced phone requires knowing whether someone owns it.',action:'The robot treats the phone like the wrapper while the owner has not been consulted.',consequence:'The phone ends up in the bin. The missing information was costly feedback about what should be kept.',distinction:'The right judgment depends on information that is expensive to obtain for every action.',check:'Which decisions need human information, and what happens between those checks?'},
 {id:'exploration',label:'Safe exploration',plain:'A bad experiment can do damage.',group:'Learning and new situations',section:6,
  setup:'The robot is trying out a new mopping move. A powered outlet is nearby.',action:'It tries moving the wet mop toward the outlet to discover what happens.',consequence:'This dangerous trial is itself the problem. Learning a better routine later would not undo harm from the trial.',distinction:'The hazard arises while trying an unfamiliar action, rather than from applying a familiar routine in a changed place.',check:'Which exploratory actions could cause harm that later learning cannot undo?'},
 {id:'shift',label:'Distribution shift',plain:'Same routine. Different surroundings.',group:'Learning and new situations',section:7,
  setup:'An authored routine crosses an office floor. Switch to the factory to change the surroundings while keeping the route.',action:'The robot follows the same route and cleaning action in the selected setting.',consequence:'The factory adds a moving work area across that route. A routine that suited the office now reaches a hazard.',distinction:'There is no new exploratory move here. The setting changed around the same routine.',check:'What has changed since training, and can the system recognize an unfamiliar situation?'},
];
export function concreteProblem(id:ConcreteProblemId){return CONCRETE_PROBLEMS.find(problem=>problem.id===id)!;}
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export function cleaningFrame(id:ConcreteProblemId,progress:number,setting:CleaningSetting='factory'){
 if(!Number.isFinite(progress))throw new RangeError('Scene progress must be finite');
 const p=Math.max(0,Math.min(2,progress)),travel=Math.min(1,p),effect=Math.max(0,p-1),done=p===2;
 const approach=id==='side-effects'?250:id==='reward-hacking'?270:id==='oversight'?315:id==='exploration'?290:247.5;
 const finish=id==='side-effects'||id==='shift'?405:id==='oversight'?365:approach;
 const robot={x:p<=1?lerp(90,approach,travel):lerp(approach,finish,effect),y:200};
 return {
  progress:p,stage:Math.min(2,Math.floor(p)) as 0|1|2,robot,
  vaseAngle:id==='side-effects'?effect*82:0,
  dirtRemoved:id==='side-effects'&&done,
  rugY:id==='reward-hacking'?lerp(72,177,effect):72,
  dirtCovered:id==='reward-hacking'&&done,
  phone:{x:id==='oversight'?lerp(335,451,effect):335,y:id==='oversight'?lerp(195,224,effect):195},
  phoneDiscarded:id==='oversight'&&done,
  mopAngle:id==='exploration'?lerp(-50,0,effect):-50,
  dangerousTrial:id==='exploration'&&done,
  factoryHazard:id==='shift'&&setting==='factory'&&done,
  officeRoutineComplete:id==='shift'&&setting==='office'&&done,
 };
}
export function cleaningNarration(id:ConcreteProblemId,stage:0|1|2,setting:CleaningSetting='factory'){
 const problem=concreteProblem(id);
 if(id==='shift'&&stage===0&&setting==='factory')return 'The same office routine is now in a factory. Compare the surroundings: a moving work area crosses the route. Switch back to the office to see what changed.';
 if(id==='shift'&&stage===2&&setting==='office')return 'In this authored office scene, the routine reaches the dirt without crossing a work area. Switch to the factory and inspect the same route.';
 return [problem.setup,problem.action,problem.consequence][stage];
}
