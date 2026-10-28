import {useId} from 'react';

/** Qualitative authored method illustrations. No positions, lengths or counts are study measurements. */
const C = {blue:'#aec8f8', mint:'#bed0f3', amber:'#edbd76', rose:'#ec98a8', muted:'#5c677c', paper:'#e5e8da', dark:'#0d111a', panel:'#131721'};
const labelStyle = {fontFamily:'var(--ob-sans, sans-serif)', fontSize:22, fill:C.paper};

function Link({d,color=C.blue,dashed=false,width=3}:{d:string;color?:string;dashed?:boolean;width?:number}) {
  return <path className="rv-optical-signal" d={d} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dashed?'7 7':undefined} strokeLinecap="round" strokeLinejoin="round"/>;
}
function Label({x,y,children}:{x:number;y:number;children:string}) {
  return <text x={x} y={y} textAnchor="middle" style={labelStyle}>{children}</text>;
}
function Arrow({x,y,color=C.blue}:{x:number;y:number;color?:string}) {
  return <path d={`m${x-9} ${y-7} 9 7-9 7`} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>;
}
function Frame({x,y,width,height,color=C.muted,dashed=false}:{x:number;y:number;width:number;height:number;color?:string;dashed?:boolean}) {
  const id=`rv-frame-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  return <g className="rv-optical-frame"><defs><linearGradient id={id} x1="0" y1="0" x2=".4" y2="1"><stop stopColor="#1e232c"/><stop offset=".2" stopColor="#131720"/><stop offset="1" stopColor="#070b14"/></linearGradient></defs><rect x={x} y={y+3} width={width} height={height} rx="11" fill="#02050b"/><rect x={x} y={y} width={width} height={height} rx="9" fill={`url(#${id})`} stroke={color} strokeWidth="2" strokeDasharray={dashed?'6 6':undefined}/><path d={`M${x+10} ${y+5}H${x+width-10}`} stroke="#f0eada" strokeOpacity=".24" strokeWidth="1" strokeLinecap="round"/></g>;
}

// This arbitrary tile pattern is a teaching diagram, never an Othello position or legal-move calculation.
const BOARD_MARKS = [[1,2,0],[1,4,1],[2,3,1],[2,4,1],[3,2,1],[3,3,0],[3,4,1],[4,3,1],[4,4,0],[5,2,0],[5,4,1],[6,5,0]] as const;
function OthelloScene({step}:{step:number}) {
  const changed=step>0;
  return <g>
    <g data-channel="0">
      <Frame x={25} y={49} width={111} height={147} color={C.blue}/>
      {[0,1,2,3].map(row=><g key={row} transform={`translate(45 ${74+row*31})`}>
        <circle r="6" fill={row%2?C.paper:C.blue}/><Link d="M15 0H42" color={C.blue}/><Arrow x={44} y={0}/><circle cx="65" r="6" fill={row%2?C.blue:C.paper}/>
      </g>)}
      <Link d="M137 123H185"/><Arrow x={185} y={123}/><Label x={80} y={232}>Moves</Label>
    </g>
    <g data-channel="1">
      <rect x="197" y="43" width="160" height="160" rx="3" fill={C.panel} stroke={C.blue} strokeWidth="2"/>
      {Array.from({length:7},(_,i)=><g key={i} stroke={C.muted} strokeWidth="1"><path d={`M${217+i*20} 43V203`}/><path d={`M197 ${63+i*20}H357`}/></g>)}
      {changed&&<rect x="255" y="81" width="24" height="24" rx="3" fill={C.amber} fillOpacity=".18" stroke={C.amber} strokeWidth="3"/>}
      {BOARD_MARKS.map(([row,col,white],i)=><circle key={i} cx={207+col*20} cy={53+row*20} r="7" fill={row===2&&col===3&&changed?C.dark:white?C.paper:C.dark} stroke={row===2&&col===3&&changed?C.amber:white?C.paper:C.blue} strokeWidth={row===2&&col===3&&changed?3:1.5}/>)}
      {step===1&&<><Link d="M267 26V66" color={C.amber} width={4}/><path d="m260 58 7 10 7-10" fill="none" stroke={C.amber} strokeWidth="3"/></>}
      {step===2&&<rect x="189" y="35" width="176" height="176" rx="7" fill="none" stroke={C.amber} strokeWidth="2" strokeDasharray="4 6"/>}
      <Label x={277} y={232}>State</Label>
    </g>
    <g data-channel="2">
      <Link d="M365 123H409" color={step===2?C.mint:C.muted} dashed={step<2}/><Arrow x={409} y={123} color={step===2?C.mint:C.muted}/>
      <Frame x={421} y={62} width={112} height={135} color={step===2?C.mint:C.muted}/>
      {[0,1,2,3].map(i=><circle key={i} cx={451+i%2*49} cy={99+Math.floor(i/2)*58} r="13" fill={C.dark} stroke={i===(step===2?3:0)?(step===2?C.mint:C.blue):C.muted} strokeWidth={i===(step===2?3:0)?4:1.5}/>)}
      {step===2&&<Link d="M451 99Q495 109 500 139" color={C.amber} dashed/>}
      <Label x={477} y={232}>Candidates</Label>
    </g>
  </g>;
}

function RomeScene({step}:{step:number}) {
  return <g>
    <g data-channel="0">
      {step<2?<>
        <Frame x={25} y={37} width={119} height={64} color={C.blue}/><Label x={84} y={78}>Clean</Label>
        <Frame x={25} y={144} width={119} height={64} color={C.rose} dashed/><Label x={84} y={185}>Corrupt</Label>
        <Link d="M145 176Q187 176 220 143" color={C.rose} dashed={step===0}/><Arrow x={220} y={143} color={C.rose}/>
      </>:<>
        <Frame x={25} y={78} width={119} height={92} color={C.blue}/><Label x={84} y={132}>Subject</Label>
        <Link d="M145 128H218"/><Arrow x={219} y={128}/>
      </>}
    </g>
    <g data-channel="1">
      <Frame x={226} y={89} width={108} height={76} color={step===1?C.mint:step===2?C.amber:C.muted}/>
      {[0,1,2,3,4,5].map(i=><rect key={i} x={242+i%3*27} y={106+Math.floor(i/3)*30} width="18" height="15" rx="2" fill={step===2&&i===4?C.amber:step===1&&i===1?C.mint:C.muted} fillOpacity={step===2&&i===4||step===1&&i===1?1:.4}/>) }
      {step<2&&<Link d="M145 69Q205 30 268 91" color={step===1?C.mint:C.muted} dashed={step===0} width={step===1?5:2}/>}
      {step===1&&<circle cx="280" cy="113" r="26" fill="none" stroke={C.mint} strokeWidth="2" strokeDasharray="3 5"/>}
      {step===2&&<><path d="M242 176v12h76v-12" fill="none" stroke={C.amber} strokeWidth="3"/><Label x={280} y={225}>Weight edit</Label></>}
      {step<2&&<Label x={280} y={225}>{step===1?'Restore':'Trace'}</Label>}
    </g>
    <g data-channel="2">
      {step<2?<>
        <Link d="M335 128H410" color={step===1?C.mint:C.muted} dashed={step===0}/><Arrow x={410} y={128} color={step===1?C.mint:C.muted}/>
        <Frame x={423} y={87} width={109} height={79} color={step===1?C.mint:C.muted}/>
        <path d="M445 114h64m-64 25h43" stroke={step===1?C.blue:C.rose} strokeWidth="7" strokeLinecap="round"/>
        <Label x={477} y={225}>Prediction</Label>
      </>:<>
        <Link d="M335 116Q375 66 408 66" color={C.amber}/><Arrow x={409} y={66} color={C.amber}/>
        <Link d="M335 140Q375 185 408 185" color={C.blue}/><Arrow x={409} y={185}/>
        <Frame x={419} y={29} width={119} height={71} color={C.amber}/><path d="M440 51h76m-76 22h49" stroke={C.amber} strokeWidth="5" strokeLinecap="round"/>
        <Frame x={419} y={151} width={119} height={65} color={C.blue}/><path d="M440 173h58m-58 21h76" stroke={C.blue} strokeWidth="5" strokeLinecap="round"/>
        <Label x={478} y={127}>Paraphrase</Label><Label x={478} y={244}>Neighbor</Label>
      </>}
    </g>
  </g>;
}

function SAEProbe({x,active}:{x:number;active:boolean}) {
  return <g>
    {[0,1,2].map(i=><g key={i}>
      <rect x={x} y={91+i*31} width="25" height="12" rx="2" fill={C.blue} fillOpacity=".65"/>
      <rect x={x+69} y={91+i*31} width="25" height="12" rx="2" fill={active?C.mint:C.muted} fillOpacity={active?.85:.45}/>
    </g>)}
    <Link d={`M${x+33} 127H${x+60}`} color={active?C.mint:C.muted}/><Arrow x={x+60} y={127} color={active?C.mint:C.muted}/>
  </g>;
}
function SaeScene({step}:{step:number}) {
  return <g>
    <g data-channel="0">
      <Frame x={19} y={53} width={155} height={150} color={step===0?C.mint:C.muted}/><SAEProbe x={48} active={step===0}/>
      {step===0&&<path d="M34 39h125" stroke={C.mint} strokeWidth="5" strokeLinecap="round"/>}
      <Label x={96} y={236}>Reconstruct</Label>
    </g>
    <g data-channel="1">
      <Frame x={202} y={53} width={155} height={150} color={step===1?C.amber:C.muted}/>
      {[0,1,2,3,4,5].map(i=><circle key={i} cx={227+i%3*30} cy={96+Math.floor(i/3)*57} r="9" fill={i%2?C.blue:C.amber} fillOpacity={step===1?1:.4}/>)}
      {step===1&&<><path d="M214 96a13 13 0 1 0 26 0a13 13 0 1 0-26 0m60 0a13 13 0 1 0 26 0a13 13 0 1 0-26 0m-30 57a13 13 0 1 0 26 0a13 13 0 1 0-26 0" fill="none" stroke={C.paper} strokeWidth="2"/><Link d="M306 94H337M306 153H337" color={C.amber}/></>}
      <path d="m330 116 11 13-11 13-11-13Z" fill={C.amber} fillOpacity={step===1?1:.3}/><Label x={279} y={236}>Concepts</Label>
    </g>
    <g data-channel="2">
      <Frame x={385} y={53} width={155} height={150} color={step===2?C.mint:C.muted}/>
      <circle cx="410" cy="129" r="9" fill={C.blue}/>
      {[0,1,2].map(i=><g key={i}>
        <Link d={`M420 129Q443 ${88+i*41} 460 ${88+i*41}`} color={i===1?C.amber:C.blue} dashed={step===2&&i===1}/>
        <Link d={`M477 ${88+i*41}H514`} color={step===2&&i===1?C.muted:i===1?C.amber:C.blue} dashed={step===2&&i===1}/>
        <circle cx="518" cy={88+i*41} r="7" fill={step===2&&i===1?C.dark:C.blue} stroke={C.blue} strokeWidth="2"/>
      </g>)}
      <path d={step===2?'M460 129l15-20':'M460 129h17'} fill="none" stroke={C.amber} strokeWidth="5" strokeLinecap="round"/>
      {step===2&&<circle cx="468" cy="129" r="24" fill="none" stroke={C.mint} strokeWidth="2"/>}
      <Label x={462} y={236}>Intervene</Label>
    </g>
  </g>;
}

function AuditScene({step}:{step:number}) {
  return <g>
    <g data-channel="0">
      <Frame x={26} y={48} width={114} height={153} color={step===2?C.amber:C.muted} dashed={step<2}/>
      {step<2?<g>
        <rect x="40" y="65" width="86" height="119" rx="6" fill={C.panel}/>
        <path d="M68 107q0-18 17-18t17 17q0 11-16 18v16m0 17v2" fill="none" stroke={C.paper} strokeWidth="5" strokeLinecap="round"/>
      </g>:<g transform="translate(83 124)">
        <path d="m0-27 24 27-24 27-24-27Z" fill={C.amber} fillOpacity=".16" stroke={C.amber} strokeWidth="4"/>
        <path d="M-42-45h84m-84 90h84" stroke={C.amber} strokeWidth="3"/>
      </g>}
      <Label x={83} y={236}>Target</Label>
    </g>
    <g data-channel="1">
      <circle cx="278" cy="130" r="39" fill={C.dark} stroke={C.blue} strokeWidth="2"/>
      <circle cx="273" cy="125" r="17" fill="none" stroke={C.blue} strokeWidth="4"/><path d="m286 138 15 15" stroke={C.blue} strokeWidth="6" strokeLinecap="round"/>
      <Link d="M238 130H154" color={C.blue}/>
      {step>0?<>
        <Frame x={207} y={25} width={143} height={47} color={C.mint}/>
        {[0,1,2].map(i=><g key={i}><rect x={223+i*39} y={37} width="24" height="20" rx="4" fill="none" stroke={i===1?C.amber:C.mint} strokeWidth="2"/><path d={`M${229+i*39} 44h12m-12 6h8`} stroke={i===1?C.amber:C.mint} strokeWidth="2"/></g>)}
        <Link d="M278 74V90" color={C.mint} width={4}/><Link d="M221 68Q165 58 147 85M221 58Q171 18 119 44" color={C.mint} dashed/>
        <Link d="M237 148Q188 192 145 171" color={C.amber} dashed/>
      </>:<><Frame x={252} y={30} width={52} height={42} color={C.muted}/><path d="M263 44h30m-30 13h19" stroke={C.muted} strokeWidth="3"/><Link d="M278 74V90" color={C.muted} dashed/></>}
      <Label x={278} y={236}>Investigate</Label>
    </g>
    <g data-channel="2">
      <Link d="M319 130H407" color={step===2?C.mint:C.muted} dashed={step<2}/><Arrow x={408} y={130} color={step===2?C.mint:C.muted}/>
      <Frame x={421} y={58} width={112} height={143} color={step===2?C.mint:C.muted}/>
      {[0,1,2].map(i=><g key={i} transform={`translate(445 ${87+i*42})`}>
        {i===0?<path d="m0-9 8 9-8 9-8-9Z" fill="none" stroke={step===2?C.amber:C.muted} strokeWidth="2.5"/>:i===1?<circle r="8" fill="none" stroke={C.blue} strokeWidth="2"/>:<rect x="-7" y="-7" width="14" height="14" fill="none" stroke={C.blue} strokeWidth="2"/>}
        <path d="M19 0H67" stroke={step===2&&i===0?C.amber:C.muted} strokeWidth="4" strokeLinecap="round"/>
      </g>)}
      <Label x={477} y={236}>Diagnoses</Label>
    </g>
  </g>;
}

/** SVG <g> content for the ResearchVisual stage; long descriptions stay in its accessible HTML controls. */
export function MethodsResearchScene({studyId,step}:{studyId:string;step:number}) {
  const phase=Number.isFinite(step)?Math.max(0,Math.min(2,Math.trunc(step))):0;
  const Scene=studyId==='othello-world-model'?OthelloScene:studyId==='rome-editing'?RomeScene:studyId==='saebench'?SaeScene:studyId==='auditbench'?AuditScene:null;
  return Scene?<g data-methods-scene={studyId} data-methods-state={phase}><Scene step={phase}/></g>:null;
}
