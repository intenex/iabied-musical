import {useId, useState, type CSSProperties} from 'react';
import './doubt-navigator.css';

const questions = [
  {id:'shutdown',topic:'Keeping control',question:'Why not just switch it off?',hint:'Look at what makes a shutdown work—or fail.',evidence:'Containment tests that include capable attackers and operator mistakes.',color:'#9bcfd4'},
  {id:'moral-learning',topic:'Understanding people',question:'Would a smarter AI learn to care?',hint:'Separate understanding our wishes from pursuing them.',evidence:'Care for people that holds up in unfamiliar, costly tradeoffs.',color:'#c1b3df'},
  {id:'layered-control',topic:'Safety checks',question:'Could enough safeguards stop it?',hint:'Try two checks. Find out what each can see.',evidence:'Stronger attacks against checks using separate information.',color:'#cdbd96'},
  {id:'distributed-defense',topic:'Human defenses',question:'Could a whole civilization defend itself?',hint:'Consider defenders, resources and real-world obstacles.',evidence:'Realistic exercises with bounded attackers and distributed defenders.',color:'#aac4e4'},
  {id:'certainty',topic:'How sure can we be?',question:'How can anyone be so certain?',hint:'Examine the jump from a possible danger to the book’s title.',evidence:'Competing explanations and forecasts checked over time.',color:'#d9af9c'},
  {id:'benefits',topic:'Reasons for hope',question:'What about everything AI could improve?',hint:'Weigh the benefits too. Inspect a real scientific example.',evidence:'Specific benefits and risks compared with safer development paths.',color:'#add1ac'},
] as const;

type QuestionId = (typeof questions)[number]['id'];

/** A question picture, not a simulated result or a quantitative claim. */
function QuestionPicture({id}: {id: QuestionId}) {
  // The frame highlights the part to investigate; it does not mark a passed test.
  const frames: Record<QuestionId, [number, number, number, number]> = {
    shutdown: [59, 12, 48, 48], 'moral-learning': [137, 32, 54, 34],
    'layered-control': [57, 18, 92, 24], 'distributed-defense': [88, 18, 36, 36],
    certainty: [190, 12, 48, 48], benefits: [63, 11, 37, 50],
  };
  const [x,y,width,height] = frames[id];
  return <svg className="dn-picture" viewBox="0 0 240 72" aria-hidden="true" focusable="false">
    {id === 'shutdown' && <>
      <path className="dn-wire" d="M21 36h47m30 0h43m38 0h40"/>
      <circle cx="83" cy="36" r="16"/><path className="dn-switch" d="M83 25v11m-7-6a10 10 0 1 0 14 0"/>
      <rect x="143" y="18" width="34" height="36" rx="7"/><path d="M151 29h18m-18 7h18m-18 7h10"/>
      <circle className="dn-end" cx="221" cy="36" r="5"/><circle className="dn-origin" cx="19" cy="36" r="5"/>
    </>}
    {id === 'moral-learning' && <>
      <path className="dn-wire" d="M30 36h40m0 0 27-20h35m-62 20 27 20h35"/><circle cx="25" cy="36" r="14"/><path d="m18 35 5 5 10-10"/>
      <path d="M143 8h41v20h-41zM151 14h25m-25 7h17"/><path d="M152 49c-8-10 6-17 12-6 6-11 20-4 12 6l-12 13Z"/>
      <path className="dn-open-link" d="M200 20v25"/><text x="198" y="63">?</text>
    </>}
    {id === 'layered-control' && <>
      <path className="dn-wire" d="M19 36h202"/><path d="m68 12 16 6v20c0 10-16 20-16 20S52 48 52 38V18Zm70 0 16 6v20c0 10-16 20-16 20s-16-10-16-20V18Z"/>
      <path className="dn-open-link" d="M68 28h70"/><circle cx="68" cy="30" r="4"/><circle cx="138" cy="30" r="4"/>
      <path d="M188 25h22v23h-22zm6 8h10m-10 7h7"/><circle className="dn-origin" cx="19" cy="36" r="4"/>
    </>}
    {id === 'distributed-defense' && <>
      <path className="dn-wire" d="m48 18 41 18-41 18m41-18h42m0 0 42-18m-42 18 42 18m-42-18h73"/>
      {[ [35,18], [35,54], [106,36], [186,18], [186,54], [218,36] ].map(([x,y]) => <g key={`${x}-${y}`}><circle cx={x} cy={y} r="9"/><path d={`M${x-3} ${y}h6m-3-3v6`}/></g>)}
    </>}
    {id === 'certainty' && <>
      <path className="dn-wire" d="M34 36h40m20 0h40m20 0h40"/>
      {[24,84,144].map(x=><g key={x}><rect x={x-10} y="22" width="20" height="28" rx="3"/><path d={`M${x-4} 31h8m-8 9h5`}/></g>)}
      <circle className="dn-open-link" cx="214" cy="36" r="20"/><text x="209" y="42">?</text>
    </>}
    {id === 'benefits' && <>
      <path className="dn-wire" d="M21 36h55m0 0 35-19h75m-110 19 35 19h75"/><circle className="dn-origin" cx="19" cy="36" r="5"/>
      <path d="M198 7v20m-10-10h20M188 48h20v15h-20zM193 43h10v5"/>
      <path className="dn-open-link" d="M77 18v36"/>
    </>}
    <g transform={`translate(${x} ${y})`}><g className="dn-evidence-focus">
      <rect width={width} height={height} rx="4"/>
      <path d={`M0 9V0h9m${width-18} 0h9v9M0 ${height-9}v9h9m${width-18} 0h9v-9`}/>
    </g></g>
  </svg>;
}

/** Reading routes only: choosing an objection is neither an assessment nor a recorded belief. */
export function DoubtNavigator({onSelect,onBrowse}:{onSelect:(id:string)=>void;onBrowse:()=>void}) {
  const [showEvidence, setShowEvidence] = useState(false);
  const id = `dn-${useId().replace(/:/g,'')}`;
  return <section className="dn-start" aria-labelledby={`${id}-title`} data-lens={showEvidence ? 'evidence' : 'questions'}>
    <div className="dn-intro"><div><h2 id={`${id}-title`}>Start where you disagree.</h2><p>Pick one question. You can change your mind—or keep your doubt.</p></div>
    <div className="dn-lens"><p id={`${id}-lens`} role="status">{showEvidence ? 'Evidence that could change the picture. Open a question to inspect the case and its limits.' : 'Six ways into the disagreement. Open any question to explore.'}</p><button type="button" aria-pressed={showEvidence} aria-describedby={`${id}-lens`} onClick={()=>setShowEvidence(value=>!value)}><span className="dn-lens-icon" aria-hidden="true">{showEvidence ? '−' : '+'}</span>{showEvidence ? 'Return to question hints' : 'Show evidence to look for'}</button></div></div>
    <div className="dn-questions">{questions.map((item,index)=><button type="button" key={item.id} onClick={()=>onSelect(item.id)} style={{'--dn-accent':item.color} as CSSProperties} data-objection={item.id}>
      <span className="dn-topic"><i aria-hidden="true">{String(index+1).padStart(2,'0')}</i>{item.topic}</span><strong>{item.question}</strong><QuestionPicture id={item.id}/><span className="dn-hint">{showEvidence && <span className="dn-evidence-label">Look for</span>}{showEvidence ? item.evidence : item.hint}</span><span className="dn-enter" aria-hidden="true">↗</span>
    </button>)}</div>
    <button type="button" className="dn-another" onClick={onBrowse}>I have a different question <span aria-hidden="true">↓</span></button>
    <p className="dn-privacy">Choosing a question does not record a belief or earn a score.</p>
  </section>;
}
