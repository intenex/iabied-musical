// Shared by the screening room and its print checks. The picture has
// its own report and seven cuts. The first frame in a movie is zero,
// while a Blender timeline starts at one.
export type CueTimes={groove:number,lift:number,button:number};
type Timing={id:string,duration:number,medley:{name:string,t0:number}[]};
type Report={cuts:number[],cues:CueTimes,frames:number,silent?:boolean};

export function curtainEdit(timing:Timing){
  const mark=(name:string)=>timing.medley.find(m=>m.name===name)?.t0??NaN;
  const groove=mark('groove'),lift=mark('lift'),button=mark('button');
  if(timing.id!=='book-20'||!(35.6<groove&&groove+20.6<lift&&lift+8<button&&button<timing.duration))
    throw Error('Check the curtain-call timing');
  const frame=(t:number)=>Math.max(0,Math.ceil(t*30-1e-5));
  const frames=frame(timing.duration);
  const starts=[0,21.3,26.4,groove,groove+6.4,groove+12.6,groove+18.6].map(frame);
  const names=[
    ['The open door','Felix'],
    ['From the window','Ada'],
    ['Along the façade','June & Felix'],
    ['Side by side','June & Felix'],
    ['On the pavement','Ada'],
    ['A toast','Mr Okafor'],
    ['Above the roofs','The company']
  ];
  const shots=starts.map((start,i)=>{
    const end=starts[i+1]??frames;
    return {id:'20',in:start,out:end,first:start+1,last:end,framing:names[i][0],lead:names[i][1]};
  });
  function verify(p:Report){
    const c=p.cues;
    if(!p.silent||p.frames!==frames||c?.groove!==groove||c.lift!==lift||c.button!==button||
       p.cuts?.length!==starts.length||!starts.every((k,i)=>p.cuts[i]===k))
      throw Error('The curtain-call print does not follow the current edit');
  }
  // Keep the long unbroken rise as one camera shot. Smaller moments
  // inside it are convenient separate destinations for the viewer.
  const markers:[number,string,string][]=[
    [0,'Felix','He crosses the kitchen to open the door.'],
    [4.19,'June','One last wave from the breakfast table.'],
    [5.45,'Ada','The red shoes cross the threshold.'],
    [9.54,'Felix','The camera slips through the window.'],
    [17.39,'Mr Okafor','Downstairs, the coffee is still hot.'],
    [21.3,'Ada','She stops at the kerb and looks up.'],
    [26.4,'The bakery','A view up the street from behind Ada.'],
    [32.49,'The bay','Two hands rise above the sill.'],
    [35.58,'June & Felix','They turn to each other.'],
    [groove,'June & Felix','A greeting for the audience.'],
    [groove+6.4,'Ada','She holds one strap and waves.'],
    [groove+12.6,'Mr Okafor','He raises the blue mug.'],
    [groove+18.6,'The company','Both windows in the morning light.'],
    [lift,'The roof','The camera climbs above the plane trees.'],
    [lift+7.6,'The swifts','Three birds bank over the mural.'],
    [lift+14.6,'The river','A ferry crosses between the wharves.'],
    [button,'Sunrise','The last light on the bridge.']
  ];
  const ticks=markers.filter(([time])=>time<timing.duration).sort(([a],[b])=>a-b);
  const lines=ticks.map(([time,speaker,text],i)=>({
    a:frame(time)/30,b:frame(ticks[i+1]?.[0]??timing.duration)/30,speaker,text
  }));
  return {frames,shots,verify,lines};
}
