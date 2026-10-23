import {sigmoid} from './model.ts';
import type {LightingRule} from './neuron-response-model.ts';

export type NeuronLightingValues=[number,number,number,number,number];
export type NeuronInputState={values:NeuronLightingValues;previous?:NeuronLightingValues;rememberedDaylightWeight:number};

export function createNeuronInputState(values:NeuronLightingValues):NeuronInputState{
  return {values:[...values],rememberedDaylightWeight:values[3]===0?-3:values[3]};
}

/** A single edit changes the parent rule; the comparison is a frozen previous calculation. */
export function changeNeuronInput(state:NeuronInputState,index:number,value:number):NeuronInputState{
  if(state.values[index]===value)return state;
  const values=[...state.values] as NeuronLightingValues;
  values[index]=value;
  return {values,previous:[...state.values],rememberedDaylightWeight:index===3&&value!==0?value:state.rememberedDaylightWeight};
}

/** Ignoring is exactly a zero weight. Restoring keeps the visitor's last nonzero weight. */
export function toggleNeuronDaylight(state:NeuronInputState):NeuronInputState{
  return changeNeuronInput(state,3,state.values[3]===0?state.rememberedDaylightWeight:0);
}

export function neuronLightingRule(values:NeuronLightingValues):LightingRule{
  const [presence,daylight,presenceWeight,daylightWeight,bias]=values;
  return {presence,daylight,presenceWeight,daylightWeight,bias};
}

export function neuronInputEffect(values:NeuronLightingValues){
  const rule=neuronLightingRule(values),push=rule.daylight*rule.daylightWeight;
  const other=rule.presence*rule.presenceWeight+rule.bias,total=rule.presence*rule.presenceWeight+push+rule.bias;
  return {reading:rule.daylight,weight:rule.daylightWeight,push,other,total,lamp:sigmoid(total)};
}
