import {neuronInputEffect,type NeuronLightingValues} from './neuron-input-effect-model.ts';

/** The scene reads the existing neuron. The sunlight action edits one sensor only. */
export function neuronScene(values:NeuronLightingValues){
  const effect=neuronInputEffect(values);
  return {...effect,presencePush:values[0]*values[2],bias:values[4],nextDaylight:values[1]<.5?.9:.1};
}

export function neuronSceneStep(progress:number){
  return Math.min(3,Math.max(0,Math.floor(progress*4)));
}

/** A comparison describes the actual result, including custom and zero weights. */
export function neuronSceneChange(values:NeuronLightingValues,previous?:NeuronLightingValues){
  if(!previous)return `${values[1]<.5?'Let in more daylight':'Make it darker outside'}. Watch the lamp and the calculation change together.`;
  const before=neuronScene(previous),now=neuronScene(values),difference=now.lamp-before.lamp;
  const daylightOnly=values.every((value,index)=>index===1||value===previous[index]);
  if(Math.abs(difference)<1e-12)return daylightOnly&&values[3]===0?'The lamp stayed the same. Daylight × 0 is 0, so daylight does not change the total.':'The lamp stayed the same. These readings give the same total with the current weights.';
  if(daylightOnly&&values[3]<0)return `${values[1]>previous[1]?'More':'Less'} daylight makes the lamp ${difference>0?'brighter':'dimmer'}. The negative daylight weight ${values[1]>previous[1]?'lowers':'raises'} the total.`;
  if(daylightOnly&&values[3]>0)return `${values[1]>previous[1]?'More':'Less'} daylight makes the lamp ${difference>0?'brighter':'dimmer'}. Your positive daylight weight ${values[1]>previous[1]?'raises':'lowers'} the total.`;
  return `The new calculation makes the lamp ${difference>0?'brighter':'dimmer'}. Follow the numbers to see why.`;
}
