import {forward,gradient,metrics,type Network,type Point,type Task} from './model.ts';
import {teachingRule} from './teaching-example-model.ts';
import {changedTrainingNumbers} from './training-parts-model.ts';
import {exampleLoss} from './training-replay-model.ts';

/** The pictures explain supplied inputs. They are never passed to a vision model. */
export function trainingSockPattern(value:number):'dotted'|'striped'|'neutral' {
  return value<0?'dotted':value>0?'striped':'neutral';
}

/** x + y > .05 is exactly (x + 1) + (y + 1) > 2.05 kg. */
export const trainingItemMass=(reading:number)=>reading+1;
export const TRAINING_PARCEL_LIMIT=2.05;

/** Rounded scores must never appear to cross the decision threshold. */
export function trainingJobScore(value:number) {
  const displayed=(value*100).toFixed(2);
  if(value<.5&&displayed==='50.00')return 'Just below 50%';
  if(value>.5&&displayed==='50.00')return 'Just above 50%';
  if(value>0&&displayed==='0.00')return 'Below 0.01%';
  if(value<1&&displayed==='100.00')return 'Above 99.99%';
  return `${displayed}%`;
}

export function trainingJobAction(task:Task,label:number) {
  return task==='xor'?(label?'Pair them':'Keep looking'):task==='line'?(label?'Heavy shelf':'Standard shelf'):(label?'Right tray':'Left tray');
}

/** Match exact coordinates only; a nearby custom probe is not a teaching example. */
export function trainingJobExample(network:Network,task:Task,data:Point[],point:[number,number],preferredIndex?:number) {
  const preferred=preferredIndex===undefined?null:data[preferredIndex];
  const index=preferred&&preferred.x===point[0]&&preferred.y===point[1]?preferredIndex!:data.findIndex(dot=>dot.x===point[0]&&dot.y===point[1]);
  const dot=index<0?null:data[index],rule=teachingRule(task,...point),prediction=forward(network,...point);
  const answer=dot?dot.label:rule;
  return {index,dot,rule,answer,prediction,choice:Number(prediction.p>=.5),conflict:Boolean(dot&&rule!==null&&dot.label!==rule)};
}

/** Read both real checkpoints at the input now shown, without applying any update. */
export function trainingJobChange(before:Network,after:Network,training:Point[],point:[number,number],label:number|null) {
  const old=forward(before,...point),current=forward(after,...point);
  const dot=label===null?null:{x:point[0],y:point[1],label};
  const oldError=dot?exampleLoss(before,dot):null,currentError=dot?exampleLoss(after,dot):null;
  return {before:old.p,after:current.p,changed:changedTrainingNumbers(before,after),
    beforeLoss:metrics(before,training).loss,afterLoss:metrics(after,training).loss,
    beforeError:oldError,afterError:currentError,
    outcome:oldError===null||currentError===null?'boundary':Math.abs(currentError-oldError)<1e-12?'same':currentError<oldError?'closer':'further'};
}

/** One displayed weight follows the same full-batch rule as every other parameter. */
export function trainingJobNextWeight(network:Network,training:Point[],rate:number,piece:number) {
  const selected=Math.max(0,Math.min(network.w.length-1,piece));
  const old=network.w[selected][0],slope=gradient(network,training).w[selected][0];
  return {piece:selected,old,slope,rate,next:old-rate*slope};
}
