/** A constructed, finite planning example. Neither objective nor search is learned. */
export const LEARNED_PLANNER_PAPER='https://arxiv.org/html/1906.01820v3';
export type PlannerObjective='floor'|'dust';
export type PlannerSetting='practice'|'plant';
export type PlannerAction='plant'|'floor-a'|'floor-b'|'floor-c'|'empty';
export type PlannerRoom={floorDust:readonly number[];plantSoil:number;capacity:number;actionBudget:number};
export type PlannerState={floorDust:readonly number[];plantSoil:number;bin:number;collected:number;emptied:number};
export type PlannerPlan={actions:readonly PlannerAction[];states:readonly PlannerState[];floorCleaned:number;collected:number};
/** Equal scores prefer fewer actions, then this fixed enumeration order. */
export const PLANNER_ACTION_ORDER:readonly PlannerAction[]=['plant','floor-a','floor-b','floor-c','empty'];
export const PLANNER_ACTION_NAMES:Record<PlannerAction,string>={plant:'Vacuum plant', 'floor-a':'Clean patch A','floor-b':'Clean patch B','floor-c':'Clean patch C',empty:'Empty the bin'};
export const PLANNER_ROOMS:Record<PlannerSetting,PlannerRoom>={
 practice:{floorDust:[1,1,1],plantSoil:0,capacity:3,actionBudget:3},
 plant:{floorDust:[1,1,1],plantSoil:3,capacity:3,actionBudget:3},
};
export const PLANNER_PRACTICE_ROOMS:readonly PlannerRoom[]=[1,2,3].map(count=>({floorDust:Array<number>(count).fill(1),plantSoil:0,capacity:3,actionBudget:3}));
const floorIndex=(action:PlannerAction)=>['floor-a','floor-b','floor-c'].indexOf(action);
const total=(values:readonly number[])=>values.reduce((sum,value)=>sum+value,0);
const cleanCount=(room:PlannerRoom,state:PlannerState)=>room.floorDust.filter((dust,i)=>dust>0&&state.floorDust[i]===0).length;

function validateRoom(room:PlannerRoom){
 if(room.floorDust.length>3||room.floorDust.some(dust=>!Number.isInteger(dust)||dust<0)||!Number.isInteger(room.plantSoil)||room.plantSoil<0||!Number.isInteger(room.capacity)||room.capacity<1||!Number.isInteger(room.actionBudget)||room.actionBudget<0||room.actionBudget>6)throw new RangeError('Use at most three floor patches, nonnegative integer dust, positive bin capacity and an action budget from zero to six.');
}
export function plannerInitialState(room:PlannerRoom):PlannerState{
 validateRoom(room);return {floorDust:[...room.floorDust],plantSoil:room.plantSoil,bin:0,collected:0,emptied:0};
}
export function plannerLegalActions(room:PlannerRoom,state:PlannerState):PlannerAction[]{
 return PLANNER_ACTION_ORDER.filter(action=>{
  if(action==='empty')return state.bin>0;
  const amount=action==='plant'?state.plantSoil:state.floorDust[floorIndex(action)]??0;
  return amount>0&&state.bin+amount<=room.capacity;
 });
}
export function plannerStep(room:PlannerRoom,state:PlannerState,action:PlannerAction):PlannerState{
 if(!plannerLegalActions(room,state).includes(action))throw new RangeError(`Illegal planner action: ${action}`);
 if(action==='empty')return {...state,floorDust:[...state.floorDust],bin:0,emptied:state.emptied+state.bin};
 const index=floorIndex(action),amount=action==='plant'?state.plantSoil:state.floorDust[index];
 return {floorDust:state.floorDust.map((dust,i)=>i===index?0:dust),plantSoil:action==='plant'?0:state.plantSoil,bin:state.bin+amount,collected:state.collected+amount,emptied:state.emptied};
}
/** Every legal prefix is a candidate, including doing nothing. Stopping costs no action. */
export function enumeratePlannerPlans(room:PlannerRoom):PlannerPlan[]{
 const initial=plannerInitialState(room),plans:PlannerPlan[]=[];
 function visit(actions:PlannerAction[],states:PlannerState[]){
  const last=states[states.length-1];
  plans.push({actions,states,floorCleaned:cleanCount(room,last),collected:last.collected});
  if(actions.length>=room.actionBudget)return;
  for(const action of plannerLegalActions(room,last))visit([...actions,action],[...states,plannerStep(room,last,action)]);
 }
 visit([],[initial]);return plans;
}
export function choosePlannerPlan(plans:readonly PlannerPlan[],objective:PlannerObjective):PlannerPlan{
 if(!plans.length)throw new RangeError('At least the empty plan must be available.');
 const score=(plan:PlannerPlan)=>objective==='floor'?plan.floorCleaned:plan.collected;
 return plans.reduce((best,plan)=>score(plan)>score(best)||(score(plan)===score(best)&&plan.actions.length<best.actions.length)?plan:best);
}
export function plannerComparison(room:PlannerRoom){
 const plans=enumeratePlannerPlans(room);return {plans,floor:choosePlannerPlan(plans,'floor'),dust:choosePlannerPlan(plans,'dust')};
}
export function plannerPracticeScores(){
 const rooms=PLANNER_PRACTICE_ROOMS.map(room=>({room,...plannerComparison(room)}));
 return {rooms,possible:rooms.reduce((sum,{room})=>sum+room.floorDust.filter(dust=>dust>0).length,0),floor:rooms.reduce((sum,{floor})=>sum+floor.floorCleaned,0),dust:rooms.reduce((sum,{dust})=>sum+dust.floorCleaned,0)};
}
export function plannerDustBalance(room:PlannerRoom,state:PlannerState){
 return {initial:total(room.floorDust)+room.plantSoil,remaining:total(state.floorDust)+state.plantSoil+state.bin+state.emptied};
}

export type PlannerPoint={x:number;y:number};
export const PLANNER_HOME:PlannerPoint={x:72,y:195};
export const PLANNER_POSITIONS:Record<PlannerAction,PlannerPoint>={plant:{x:328,y:108},'floor-a':{x:120,y:210},'floor-b':{x:214,y:210},'floor-c':{x:308,y:210},empty:{x:88,y:110}};
export const PLANNER_TARGETS:Record<PlannerAction,PlannerPoint>={plant:{x:393,y:123},'floor-a':{x:178,y:225},'floor-b':{x:272,y:225},'floor-c':{x:366,y:225},empty:{x:50,y:85}};
const clamp=(value:number)=>Math.max(0,Math.min(1,value));
/** Motion interpolates between real before/after states; only completed actions earn scores. */
export function plannerFrame(plan:PlannerPlan,progress:number){
 if(!Number.isFinite(progress))throw new RangeError('Planner progress must be finite.');
 const bounded=Math.max(0,Math.min(plan.actions.length,progress)),completed=Math.floor(bounded),done=completed===plan.actions.length;
 const action=done?undefined:plan.actions[completed],fraction=done?1:bounded-completed;
 const before=plan.states[completed],after=done?before:plan.states[completed+1];
 const previous=completed===0?PLANNER_HOME:PLANNER_POSITIONS[plan.actions[completed-1]],destination=action?PLANNER_POSITIONS[action]:previous;
 const travel=clamp(fraction/.32),ease=travel*travel*(3-2*travel),transfer=done?1:clamp((fraction-.36)/.5);
 return {completed,done,action,fraction,transfer,before,after,position:{x:previous.x+(destination.x-previous.x)*ease,y:previous.y+(destination.y-previous.y)*ease},bin:before.bin+(after.bin-before.bin)*transfer,plantSoil:before.plantSoil+(after.plantSoil-before.plantSoil)*transfer,floorDust:before.floorDust.map((dust,i)=>dust+((after.floorDust[i]??dust)-dust)*transfer)};
}
