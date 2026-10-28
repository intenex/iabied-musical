import {useId,useState} from 'react';
import {sigmoid} from './model.ts';
import {neuronDaylightResponse,type DaylightResponse,type LightingRule} from './neuron-response-model.ts';
import './neuron-response.css';

const number=(value:number,places=2)=>(Math.abs(value)<.5*10**-places?0:value).toFixed(places).replace('-','−');
const signed=(value:number,places=2)=>`${value>=0?'+':''}${number(value,places)}`;
const percent=(value:number)=>`${number(value*100,1)}%`;
const daylightPercent=(value:number)=>`${number(value*100,0)}%`;

function LampPair({response,label}:{response:DaylightResponse;label:string}){
  const id=useId().replace(/:/g,'');
  return <div className="nr-lamp-pair" role="group" aria-label={`${label}: lamp ${percent(response.lamp[0])} to ${percent(response.lamp[1])}`}>
    <svg viewBox="0 0 180 68" aria-hidden="true"><defs><radialGradient id={`${id}-halo`}><stop stopColor="#ffe1a1" stopOpacity=".85"/><stop offset="1" stopColor="#ffe1a1" stopOpacity="0"/></radialGradient></defs>{response.lamp.map((value,i)=><g key={i} transform={`translate(${i*100},0)`}><ellipse cx="40" cy="43" rx="39" ry="25" fill={`url(#${id}-halo)`} opacity={value}/><path d="M40 0V16M25 16H55L64 33H16Z" stroke="#b9c8c5" fill="#4b5361" strokeWidth="1.5"/><ellipse cx="40" cy="33" rx="23" ry="3.5" fill="#ffe1a1" opacity={value}/><path d="M19 35L6 66H74L61 35Z" fill="#ffe1a1" opacity={value*.3}/><path d="M8 66H72" stroke="#adc1c54d"/></g>)}<path d="M82 31H97m-5-4 5 4-5 4" fill="none" stroke="#b4c9ce" strokeWidth="1.5"/></svg>
    <div><span>{percent(response.lamp[0])}</span><span>{percent(response.lamp[1])}</span></div>
  </div>;
}

/** Optional finite-response lens. It reads the room's actual rule and changes no saved state. */
export function NeuronResponseCurve({rule,onExample}:{rule:LightingRule;onExample:()=>void}){
  const [otherDaylight,setOtherDaylight]=useState(0);
  const id=useId(),result=neuronDaylightResponse(rule,otherDaylight),{domain}=result;
  const tickPlaces=domain[1]-domain[0]<.1?2:1;
  const x=(value:number)=>44+(value-domain[0])/(domain[1]-domain[0])*284;
  const y=(value:number)=>132-value*106;
  const curve=Array.from({length:101},(_,i)=>{const total=domain[0]+i/100*(domain[1]-domain[0]);return `${i?'L':'M'}${x(total)},${y(sigmoid(total))}`;}).join(' ');
  const cases=[{label:'Current room',response:result.room},{label:'Other daylight',response:result.other}];
  const sameStart=Math.abs(result.room.daylight[0]-result.other.daylight[0])<1e-9;
  const sameChange=Math.abs(result.room.change-result.other.change)<1e-9;
  return <section className="nr-response" aria-labelledby={`${id}-heading`} data-nudge={result.nudge} data-room-response={result.room.change} data-other-response={result.other.change} data-other-daylight={result.comparison}>
    <header><p className="nn-detail-kicker">Test the bend · weights frozen</p><h4 id={`${id}-heading`}>Same daylight change. Different lamp response?</h4><p>Compare this room with another starting daylight. Apply the same {signed(result.nudge*100,0)} point change to each.</p><button type="button" onClick={()=>{setOtherDaylight(.1);onExample();}}>Try middle versus edge <span aria-hidden="true">↗</span></button></header>
    <div className="nr-shared-push"><span>Same push into the bend</span><strong>{signed(result.weightedChange,2)}</strong><small>{number(rule.daylightWeight)} weight × {signed(result.nudge)}</small></div>
    <div className="nr-case-headings">{cases.map(({label,response},i)=><div key={label} data-case={i}><strong><i aria-hidden="true"/>{label}</strong><span>Daylight <b>{daylightPercent(response.daylight[0])} → {daylightPercent(response.daylight[1])}</b></span></div>)}</div>
    <figure className="nr-curve"><svg viewBox="0 0 360 164" role="img" aria-label={`The same sigmoid bend, lamp command from zero to one. Total axis ${number(domain[0])} to ${number(domain[1])}, covering this rule's daylight range. Current room totals ${number(result.room.total[0],3)} to ${number(result.room.total[1],3)}; other daylight totals ${number(result.other.total[0],3)} to ${number(result.other.total[1],3)}. Ring is before; solid point is after.`}>
      <path d="M44 26V132H328M44 79H328" fill="none" stroke="#adb6c745" strokeDasharray="3 4"/><path d={curve} fill="none" stroke="#c7dad2" strokeWidth="3"/>
      {cases.map(({label,response},i)=><g key={label} className={`nr-curve-case nr-curve-case-${i}`}><path d={`M${x(response.total[0])} ${y(response.lamp[0])}H${x(response.total[1])}V${y(response.lamp[1])}`} fill="none" strokeWidth="2" strokeDasharray={i?'3 2':undefined}/><path d={`M${x(response.total[0])} ${y(response.lamp[0])}L${x(response.total[1])} ${y(response.lamp[1])}`} fill="none" strokeWidth="5" opacity=".5"/><circle cx={x(response.total[0])} cy={y(response.lamp[0])} r={i?7:5} fill="#0a0f18" strokeWidth="2"/><path d={`M${x(response.total[1])} ${y(response.lamp[1])-5}l5 5-5 5-5-5Z`} stroke="#0a0f18" strokeWidth="1.2"/></g>)}
      <text x="35" y="31" textAnchor="end">1</text><text x="35" y="84" textAnchor="end">½</text><text x="35" y="137" textAnchor="end">0</text><text x="44" y="157">{number(domain[0],tickPlaces)}</text><text x="186" y="157" textAnchor="middle">total →</text><text x="328" y="157" textAnchor="end">{number(domain[1],tickPlaces)}</text>
    </svg><figcaption>Ring → solid point · horizontal = same total change · vertical = lamp change</figcaption></figure>
    <div className="nr-results">{cases.map(({label,response},i)=><div key={label} className="nr-result" data-case={i}><LampPair response={response} label={label}/><div className="nr-delta"><span>Lamp change</span><output>{signed(response.change*100,2)}<small> points</small></output><div className="nr-delta-track" aria-hidden="true"><i style={{width:`${Math.min(100,Math.abs(response.change)*1000)}%`}}/></div></div></div>)}</div>
    <p className="nr-scale-note">Change size: a shared 0–10 point scale. Light halos use the actual commands.</p>
    <label className="nr-other-control" htmlFor={`${id}-daylight`}><span>Other starting daylight <output>{daylightPercent(result.comparison)}</output></span><input id={`${id}-daylight`} aria-label="Other starting daylight" type="range" min={result.minimum} max={result.maximum} step=".05" value={result.comparison} onChange={event=>setOtherDaylight(Number(event.target.value))}/></label>
    <p className="nr-reading" role="status">{rule.daylightWeight===0?'Zero daylight weight: both incoming changes are zero, so both lamps stay unchanged.':sameStart?'The same starting daylight gives exactly the same response. Move the other starting reading to compare.':sameChange?'These two intervals have the same response. Different starting points can cross equally steep parts of this symmetric bend.':'The flatter part of the bend changes the lamp less, even with the same incoming push.'}</p>
    <p className="nr-rule-receipt">Shared hand-set rule: presence {number(rule.presence,0)} × {number(rule.presenceWeight)}; daylight weight {number(rule.daylightWeight)}; bias {number(rule.bias)}. The example button changes this room’s settings. Nothing is trained.</p>
  </section>;
}
