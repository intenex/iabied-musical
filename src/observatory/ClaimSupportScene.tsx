import {useId, useState} from 'react';
import {ARGUMENT_CLAIMS} from './content.ts';
import './claim-support-scene.css';

type Claim = (typeof ARGUMENT_CLAIMS)[number];

/** A picture of the editorial map's direct links, not a logical solver or a probability model. */
export function ClaimSupportScene({from,to,aside,onSelect}:{from:Claim;to:Claim;aside:boolean;onSelect:(id:string)=>void}) {
  const id=useId().replace(/:/g,''),[replay,setReplay]=useState(0);
  const others=to.dependsOn.filter(key=>key!==from.id).map(key=>ARGUMENT_CLAIMS.find(claim=>claim.id===key)!).filter(Boolean);
  const sourceNumber=ARGUMENT_CLAIMS.indexOf(from)+1,targetNumber=ARGUMENT_CLAIMS.indexOf(to)+1;
  const slots=others.map((claim,i)=>({claim,y:others.length===1?183:139+i*91/Math.max(1,others.length-1)}));
  return <div className="cs-support" data-aside={aside} data-remaining={others.length}>
    <div className="cs-caption cs-source" data-claim={from.id}><span>Claim {String(sourceNumber).padStart(2,'0')} · {aside?'set aside':'one supporting claim'}</span><p>{from.summary}</p></div>
    <div className="cs-instrument">
      <svg key={`${from.id}-${to.id}-${aside}-${replay}`} viewBox="0 0 360 270" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
        <title id={`${id}-title`}>{aside?'One support set aside':'Follow one line of support'}</title>
        <desc id={`${id}-desc`}>Claim {sourceNumber} {aside?'is disconnected from':'connects to'} claim {targetNumber} in this illustration. {others.length} other {others.length===1?'claim remains':'claims remain'} connected. Connections describe this companion’s reading of the book, not independent evidence or proof.</desc>
        <defs><linearGradient id={`${id}-wire`}><stop stopColor="#c2bcb0"/><stop offset=".55" stopColor="#e6e3dd"/><stop offset="1" stopColor="#bcd1f9"/></linearGradient><radialGradient id={`${id}-halo`}><stop stopColor="#a3b7dc" stopOpacity=".19"/><stop offset="1" stopColor="#a3b7dc" stopOpacity="0"/></radialGradient><linearGradient id={`${id}-glass`} x2=".7" y2="1"><stop stopColor="#cbd3e2" stopOpacity=".3"/><stop offset=".5" stopColor="#1a1e28" stopOpacity=".5"/><stop offset="1" stopColor="#070b13"/></linearGradient></defs>
        <ellipse cx="242" cy="143" rx="114" ry="101" fill={`url(#${id}-halo)`}/>
        <path d="M18 240 170 255 343 225" stroke="#b4b0a7" strokeOpacity=".13" fill="none"/>
        {slots.map(({claim,y})=><g key={claim.id} className="cs-other-route"><path d={`M61 ${y}C120 ${y} 126 144 186 144H257`} stroke="#a4b3cf" strokeWidth="1.4" fill="none"/><circle cx="51" cy={y} r="9" fill="#121620" stroke="#aebad1"/><circle cx="51" cy={y} r="2.5" fill="#d0dcf2"/><path className="cs-signal cs-other-signal" d={`M61 ${y}C120 ${y} 126 144 186 144H257`} pathLength="100" fill="none" stroke="#edf4ff" strokeWidth="2.5"/></g>)}
        <g className="cs-selected-route"><path d={aside?'M78 65C131 65 139 84 155 99':'M78 65C151 65 131 144 186 144H257'} fill="none" stroke={aside?'#e6b58e':`url(#${id}-wire)`} strokeWidth="3"/>{!aside&&<path className="cs-signal cs-selected-signal" d="M78 65C151 65 131 144 186 144H257" pathLength="100" fill="none" stroke="#fff5e8" strokeWidth="5"/>}<circle cx="51" cy="65" r="26" fill={`url(#${id}-glass)`} stroke={aside?'#e6b58e':'#cac5b8'} strokeWidth="1.5"/><path d="m51 48 14 8v17l-14 8-14-8V56Z" fill="#d2cdc211" stroke={aside?'#e6b58e':'#cac5b8'}/><text x="51" y="69" textAnchor="middle" fill="#efede8" fontSize="18">{String(sourceNumber).padStart(2,'0')}</text></g>
        {aside&&<g className="cs-break" transform="translate(165 109)"><circle r="13" fill="#110f18" stroke="#e4b28c"/><path d="M-5 0H5" stroke="#efc5a5" strokeWidth="2"/></g>}
        <g className="cs-junction"><circle cx="191" cy="144" r="10" fill="#151a23" stroke="#b7caed"/><circle cx="191" cy="144" r="3" fill="#edf4ff"/></g>
        <g className="cs-receiver" transform="translate(283 144)"><path d="M0-38 33-19v38L0 38-33 19v-38Z" fill={`url(#${id}-glass)`} stroke="#c8d3e7" strokeWidth="1.5"/><path d="M-22-12 0-25 22-12v25L0 26-22 13Z" fill="#cfdbf011" stroke="#d5e7ec" strokeWidth=".7"/><text textAnchor="middle" y="6" fontSize="22" fill="#f0f5ff">{String(targetNumber).padStart(2,'0')}</text></g>
      </svg>
      <p className="cs-route-key">{others.length?`${others.length} other ${others.length===1?'claim is':'claims are'} still linked here.`:'No other claim is linked here.'}</p>
      <button type="button" className="cs-replay" onClick={()=>setReplay(v=>v+1)}>Trace the connections <span aria-hidden="true">↻</span></button>
    </div>
    <div className="cs-caption cs-target" data-claim={to.id}><span>Claim {String(targetNumber).padStart(2,'0')} · {aside?'needs another look':'uses this reasoning'}</span><p>{to.summary}</p><small>{aside?'Still a claim to examine—not a verdict of “false”.':'The arrow does not establish that this is true.'}</small></div>
    <div className="cs-other-supports">{others.length>0?<details><summary>Which other claims are still connected? <span>{others.length}</span></summary><p>These are other links in this map. They may overlap or depend on the claim you set aside; they are not independent proofs.</p><div>{others.map(claim=><button key={claim.id} type="button" onClick={()=>onSelect(claim.id)}><span>{String(ARGUMENT_CLAIMS.indexOf(claim)+1).padStart(2,'0')}</span>{claim.title}<b aria-hidden="true">↗</b></button>)}</div></details>:<p>No other supporting claim is linked here. That is a limit of this map, not proof that no other argument exists.</p>}</div>
  </div>;
}
