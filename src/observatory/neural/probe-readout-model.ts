import {causalRun,sigmoid,type Intervention} from './model.ts';

/** The probe learns from exactly the two existing ordinary sorter runs. */
export const PROBE_EXAMPLES=Object.freeze([
  Object.freeze({label:1,display:causalRun('clean').state[1],name:'A'}),
  Object.freeze({label:0,display:causalRun('corrupt').state[1],name:'B'}),
]);
export const PROBE_RATE=.6;
export const PROBE_LIMIT=80;
export type ProbeReader={weight:number;bias:number;updates:number};
export type ProbeEdit='original'|'display'|'routing';
export const createProbeReader=():ProbeReader=>({weight:0,bias:0,updates:0});

function valid(reader:ProbeReader){
  if(!Number.isFinite(reader.weight)||!Number.isFinite(reader.bias)||!Number.isInteger(reader.updates)||reader.updates<0||reader.updates>PROBE_LIMIT)throw new RangeError('A finite reader with 0–80 updates is required.');
}
export function probeRead(reader:ProbeReader,display:number){
  valid(reader);if(!Number.isFinite(display))throw new RangeError('A finite display value is required.');
  const logit=reader.weight*display+reader.bias;
  return {logit,p:sigmoid(logit)};
}
export function probeReaderMetrics(reader:ProbeReader){
  const rows=PROBE_EXAMPLES.map(example=>{
    const {logit,p}=probeRead(reader,example.display);
    const loss=Math.max(logit,0)-logit*example.label+Math.log1p(Math.exp(-Math.abs(logit)));
    return {...example,p,loss,correct:example.label===1?p>.5:p<.5};
  });
  return {rows,loss:rows.reduce((sum,row)=>sum+row.loss,0)/rows.length,correct:rows.filter(row=>row.correct).length};
}
export function probeReaderGradient(reader:ProbeReader){
  valid(reader);let weight=0,bias=0;
  for(const example of PROBE_EXAMPLES){const error=probeRead(reader,example.display).p-example.label;weight+=error*example.display/PROBE_EXAMPLES.length;bias+=error/PROBE_EXAMPLES.length;}
  return {weight,bias};
}
/** Explicit bounded synchronous updates; never edits the assigned sorter. */
export function trainProbeReader(reader:ProbeReader,count=1):ProbeReader{
  valid(reader);if(!Number.isInteger(count)||count<0||count>PROBE_LIMIT)throw new RangeError('Choose 0–80 reader updates.');
  let next={...reader};
  for(let i=0;i<count&&next.updates<PROBE_LIMIT;i++){const gradient=probeReaderGradient(next);next={weight:next.weight-PROBE_RATE*gradient.weight,bias:next.bias-PROBE_RATE*gradient.bias,updates:next.updates+1};}
  return next;
}
export function probeReadoutComparison(reader:ProbeReader,edit:ProbeEdit){
  if(!['original','display','routing'].includes(edit))throw new RangeError('Choose a supplied comparison.');
  const modes:Record<ProbeEdit,Intervention>={original:'corrupt',display:'patch-control',routing:'patch-cause'};
  const original=causalRun('corrupt'),current=causalRun(modes[edit]);
  const before=probeRead(reader,original.state[1]),after=probeRead(reader,current.state[1]);
  return {original,current,before,after,sorterChange:current.p-original.p,readerChange:after.p-before.p};
}
