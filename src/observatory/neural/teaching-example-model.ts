import {forward,trainStep,type Network,type Point,type Task} from './model.ts';

/** Editing evidence is a copy operation, never a model update. */
export function replaceTeachingExample(data:Point[],index:number,point:Point):Point[] {
  if(!Number.isInteger(index)||index<0||index>=data.length)throw new Error('Unknown teaching example');
  if(!Number.isFinite(point.x)||!Number.isFinite(point.y)||Math.abs(point.x)>1||Math.abs(point.y)>1||(point.label!==0&&point.label!==1))throw new Error('Teaching examples require bounded coordinates and a binary label');
  const current=data[index];
  if(current.x===point.x&&current.y===point.y&&current.label===point.label)return data;
  return data.map((p,i)=>i===index?{...point}:p);
}
export function teachingRule(task:Task,x:number,y:number):number|null {
  if(task==='shortcut')return Math.abs(x)<1e-12?null:Number(x>0);
  if(task==='xor')return Math.abs(x*y)<1e-12?null:Number(x*y>0);
  return Math.abs(x+y-.05)<1e-12?null:Number(x+y>.05);
}
export function changedTeachingExamples(data:Point[],original:Point[]):number {
  return data.filter((p,i)=>p.x!==original[i].x||p.y!==original[i].y||p.label!==original[i].label).length;
}
/** Two counterfactual full-batch updates start from identical current weights. */
export function teachingUpdateComparison(network:Network,data:Point[],original:Point[],rate:number,point:Point) {
  const edited=trainStep(network,data,rate),unmodified=trainStep(network,original,rate);
  return {before:forward(network,point.x,point.y).p,edited:forward(edited,point.x,point.y).p,unmodified:forward(unmodified,point.x,point.y).p};
}
