/** Display stages for the real encoder. No learned parameters or outputs are changed. */
export interface MemoryContribution { feature:number; strength:number; from:number[]; delta:number[]; to:number[] }
export interface MemoryFrame { terms:MemoryContribution[]; time:number; phase:'adding'|'stored'|'rebuilding'|'complete'; current:number|null; hidden:number[]; travel:number; outputFraction:number }
const clamp=(value:number)=>Math.max(0,Math.min(1,value));
export function memoryFrame(theta:ArrayLike<number>,input:number[],progress:number):MemoryFrame{
  let sum=[0,0];
  const terms=input.flatMap((strength,feature)=>{
    if(strength===0)return [];
    const from=sum,delta=[theta[feature]*strength,theta[5+feature]*strength];
    sum=from.map((value,axis)=>value+delta[axis]);
    return [{feature,strength,from,delta,to:sum}];
  });
  const time=clamp(progress)*(terms.length+2),index=Math.floor(time),term=terms[index],travel=clamp(time-index);
  const hidden=term?term.from.map((value,axis)=>value+term.delta[axis]*travel):sum;
  const phase=time<terms.length?'adding':time<terms.length+1?'stored':time<terms.length+2?'rebuilding':'complete';
  return {terms,time,phase,current:term?.feature??null,hidden,travel,outputFraction:clamp(time-terms.length-1)};
}
/** The dial is a bounded illustration. Its label always shows the actual signed value. */
export const memoryDialAngle=(value:number)=>Math.atan(value)*100/Math.PI;

export interface MemoryPoint { x:number; y:number }
export interface MemoryBox extends MemoryPoint { width:number; height:number }
export interface MemoryFlowAnchors { inputs:MemoryPoint[]; outputs:MemoryPoint[]; inputBottom:number; inputRight:number; inputEscapes:number[]; outputTop:number; outputLeft:number; captionBottom:number; machine:MemoryBox; vertical:boolean }
/** Circuit geometry follows rendered anchors; it never stands in for the encoder's coordinates. */
export function memoryFlowLayout({inputs,outputs,inputBottom,inputRight,inputEscapes,outputTop,outputLeft,captionBottom,machine,vertical}:MemoryFlowAnchors){
  const scale=machine.width/390,at=(x:number,y:number):MemoryPoint=>({x:machine.x+x*scale,y:machine.y+y*scale});
  const incomingPorts=vertical?[at(86,177),at(304,177)]:[at(86,177),at(236,177)];
  const outgoingPorts=vertical?[at(86,177),at(304,177)]:[at(154,177),at(304,177)];
  const inputJoin=vertical?{x:at(195,0).x,y:inputBottom+12}:{x:(inputRight+at(39,0).x)/2,y:at(0,177).y};
  const outputJoin=vertical?{x:at(195,0).x,y:outputTop-12}:{x:(outputLeft+at(351,0).x)/2,y:at(0,190).y};
  const inputLeads=inputs.map((from,feature)=>vertical?[from,{x:inputEscapes[feature],y:from.y},{x:inputEscapes[feature],y:inputJoin.y},inputJoin]:[from,{x:inputJoin.x,y:from.y},inputJoin]);
  const inputMemory=incomingPorts.map((port,axis)=>vertical?[inputJoin,{x:at(axis?380:10,0).x,y:inputJoin.y},{x:at(axis?380:10,0).x,y:at(0,158).y},{x:port.x,y:at(0,158).y},port]:[inputJoin,at(42,177),at(42,158),{x:port.x,y:at(0,158).y},port]);
  const outputMemory=outgoingPorts.map((port,axis)=>vertical?[port,{x:at(axis?348:42,0).x,y:port.y},{x:at(axis?348:42,0).x,y:Math.max(at(0,258).y,captionBottom+8)},{x:outputJoin.x,y:Math.max(at(0,258).y,captionBottom+8)},outputJoin]:[port,{x:port.x,y:at(0,190).y},at(351,190),outputJoin]);
  const outputLeads=outputs.map(to=>vertical?[outputJoin,{x:to.x,y:outputJoin.y},to]:[outputJoin,{x:outputJoin.x,y:to.y},to]);
  const incoming=inputLeads.map(lead=>inputMemory.map(branch=>[...lead,...branch.slice(1)]));
  const outgoing=outputLeads.map(lead=>outputMemory.map(branch=>[...branch,...lead.slice(1)]));
  return {inputLeads,inputMemory,outputMemory,outputLeads,incoming,outgoing,incomingPorts,outgoingPorts};
}
/** Arc-length travel gives an unbroken route from the actual source to the actual destination. */
export function pointAlongMemoryRoute(points:MemoryPoint[],progress:number):MemoryPoint{
  const lengths=points.slice(1).map((point,index)=>Math.hypot(point.x-points[index].x,point.y-points[index].y));
  let distance=clamp(progress)*lengths.reduce((sum,length)=>sum+length,0);
  for(let i=0;i<lengths.length;i++){
    if(distance<=lengths[i]&&lengths[i]>0){const fraction=distance/lengths[i];return {x:points[i].x+(points[i+1].x-points[i].x)*fraction,y:points[i].y+(points[i+1].y-points[i].y)*fraction};}
    distance-=lengths[i];
  }
  return points.at(-1)??{x:0,y:0};
}
