import { useId, useRef, useState } from 'react';
import { RoomCheckpoint } from './RoomCheckpoint.tsx';
import { PolicyAuthorityWorkshop } from './PolicyAuthorityWorkshop.tsx';
import { DEFAULT_TREATY, playTreaty, treatyPartner, treatyPayoff, treatyTotals } from './frontier-model.ts';
import type { TreatyChoice, TreatyPolicy, TreatyRound, TreatySettings } from './frontier-model.ts';
import './treaty-table.css';

const format = (n: number) => String(Number(n.toFixed(2)));
const signed = (n: number) => `${n > 0 ? '+' : ''}${format(n)}`;
function ResearchThreads({items}:{items: {id:string; label:string; note:string}[]}) {
  return <aside className="fr-research"><div><span className="ob-kicker">Follow the evidence</span><h3>Beyond this room</h3><p>The toy makes a mechanism visible. These sources examine what the evidence actually supports.</p></div><div>{items.map(item=><a key={item.id} href={`#/research/${item.id}`}><span>{item.label} <b aria-hidden="true">↗</b></span><small>{item.note}</small></a>)}</div></aside>;
}
const POLICY_LABELS:Record<TreatyPolicy,{label:string;description:string}>={
  reciprocal:{label:'A neighbor who copies you',description:'Keeps the deal first, then does whatever you did last round. Breaking the deal invites payback; keeping it can win trust back.'},
  incentives:{label:'A neighbor who follows the points',description:'Assumes you’ll keep the deal, and keeps it too if that pays at least as well as racing. Otherwise races.'},
  committed:{label:'A neighbor who always keeps the deal',description:'Never breaks the limit, whatever you do. That makes it easy to take advantage of.'},
};
function TreatyChart({history}:{history:TreatyRound[]}) {
  const cumulative:[number,number][]=[[0,0]];history.forEach(r=>{const last=cumulative.at(-1)!;cumulative.push([last[0]+r.scores[0],last[1]+r.scores[1]]);});
  const min=Math.min(-5,...cumulative.flat()),max=Math.max(12,...cumulative.flat());
  const y=(v:number)=>150-(v-min)/(max-min)*120;
  return <svg className="fr-score-chart" viewBox="0 0 570 190" role="img" aria-label={`Cumulative expected toy credits by round. ${history.map((_,i)=>`Round ${i+1}: you ${format(cumulative[i+1][0])}, neighbor ${format(cumulative[i+1][1])}`).join('. ')||'No rounds yet.'}`}>
    {[min,0,max].filter((n,i,a)=>a.indexOf(n)===i).map(n=><g key={n}><path d={`M45 ${y(n)}H545`} stroke="#182429" strokeDasharray="3 5"/><text x="33" y={y(n)+3} textAnchor="end">{format(n)}</text></g>)}
    {[0,1].map(player=><g key={player}><polyline points={cumulative.map((p,i)=>`${45+i*83.3},${y(p[player])}`).join(' ')} fill="none" stroke={player?'#f5c67b':'#b4ceff'} strokeWidth="2" strokeDasharray={player?'4 4':undefined}/>{cumulative.map((p,i)=><circle key={i} cx={45+i*83.3} cy={y(p[player])} r="3.2" fill={player?'#f5c67b':'#b4ceff'}/>)}</g>)}
    {Array.from({length:7},(_,i)=><text key={i} x={45+i*83.3} y="177" textAnchor="middle">{i===0?'START':i}</text>)}
  </svg>;
}
function TreatyLiveLens({settings}:{settings:TreatySettings}) {
  const rows = [{label:'Keep the limit',value:treatyPayoff('cooperate','cooperate',settings)[0]}, {label:'Race ahead',value:treatyPayoff('race','cooperate',settings)[0]}];
  return <figure className="fr-live-lens" aria-label="Live payoff comparison while editing the terms"><figcaption>If your neighbor cooperates</figcaption><div className="fr-live-penalty"><span>Expected penalty</span><strong>{format(settings.detection)} × {format(settings.penalty)} = {format(settings.detection*settings.penalty)}</strong></div>{rows.map(row=><div className="fr-live-row" key={row.label}><div><span>{row.label}</span><output>{signed(row.value)} credits</output></div><div className="fr-live-track" aria-hidden="true"><i style={{left:`${Math.min(50,50+row.value/32*100)}%`,width:`${Math.abs(row.value)/32*100}%`}}/><b/></div></div>)}<div className="fr-live-axis"><span>−16</span><span>0</span><span>+16</span></div><p>Expected toy credits after inspection costs and penalties. Same fixed scale for both choices.</p></figure>;
}

const choiceLabel = (choice: TreatyChoice) => choice === 'cooperate' ? 'Kept the limit' : 'Raced ahead';
const moveLabel = (choice: TreatyChoice) => choice === 'cooperate' ? 'Cooperate' : 'Race';

/** The consoles, contract paths and inspection panes encode the last actual round.
 * Current settings never redraw an already-earned result. Text stays in HTML so
 * the phone drawing can use a genuinely different composition. */
function NegotiationTable({last, settings, next}:{last?:TreatyRound;settings:TreatySettings;next:TreatyChoice}) {
  const opticalId = useId().replace(/:/g, '');
  const actual = last?.settings ?? settings;
  function drawing(compact:boolean) {
    const width = compact ? 320 : 650, height = compact ? 142 : 272;
    const x1 = compact ? 47 : 112, x2 = compact ? 273 : 538;
    const center = width/2, y = compact ? 80 : 162;
    const half = compact ? 78 : 152;
    const gradient = `${opticalId}-${compact?'small':'wide'}`;
    return <svg className={compact?'tt-drawing tt-drawing-small':'tt-drawing tt-drawing-wide'} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${gradient}-glass`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#414e67"/><stop offset=".25" stopColor="#151923"/><stop offset="1" stopColor="#080c15"/></linearGradient>
        <linearGradient id={`${gradient}-edge`} x1="0" y1="0" x2="1" y2="0"><stop stopColor="#b4ceff" stopOpacity=".25"/><stop offset=".5" stopColor="#e9f1ff"/><stop offset="1" stopColor="#f5c67b" stopOpacity=".25"/></linearGradient>
        <linearGradient id={`${gradient}-metal`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#b9c3d6"/><stop offset=".25" stopColor="#3c4558"/><stop offset=".5" stopColor="#0f141d"/><stop offset="1" stopColor="#566074"/></linearGradient>
        <radialGradient id={`${gradient}-light`}><stop stopColor="#b4ceff" stopOpacity=".13"/><stop offset="1" stopColor="#050810" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx={center} cy={y+25} rx={width*.48} ry={compact?58:90} fill={`url(#${gradient}-light)`}/>
      <path d={`M${center-half-22} ${y} ${center} ${y-42} ${center+half+22} ${y} ${center} ${y+47}Z`} fill="#01050c" stroke="#626c81" strokeOpacity=".5" transform="translate(0 14)"/>
      <path d={`M${center-half-22} ${y} ${center} ${y-42} ${center+half+22} ${y} ${center} ${y+47}Z`} fill={`url(#${gradient}-glass)`} stroke={`url(#${gradient}-edge)`}/>
      <path d={`M${center-half-22} ${y}v11l${half+22} 47 ${half+22}-${47}v-11M${center} ${y+47}v11`} fill="none" stroke="#6a7b9b" strokeOpacity=".5"/>
      {/* A kept limit connects to the document. A race follows the outer lane. */}
      {([{x:x1,choice:last?.you,color:'#b4ceff',side:-1},{x:x2,choice:last?.other,color:'#f5c67b',side:1}]).map((p,i)=><g key={i}>
        <path d={p.choice==='race'?`M${p.x} ${y-15}v-${compact?40:58}h${-p.side*(compact?38:75)}`:`M${p.x} ${y-15}L${center-p.side*-18} ${y+2}`} fill="none" stroke={p.color} strokeWidth={p.choice?2:1} strokeOpacity={p.choice ? .8 : .35} strokeDasharray={p.choice?undefined:'4 5'}/>
        {p.choice==='race'&&<path d={`m${p.x-p.side*(compact?38:75)} ${y-(compact?55:73)} ${p.side*8} -5v10Z`} fill={p.color}/>}
        <g transform={`translate(${p.x} ${y-17})`}>
          <path d="m-28 0 28-14 28 14v16L0 31-28 16Z" fill="#070b14" stroke="#4c5669"/>
          <path d="m-28 0 28-14 28 14L0 15Z" fill={`url(#${gradient}-metal)`} stroke="#b5bfd0" strokeOpacity=".55"/>
          <path d="M0 15v16M-27 1 0 15 27 1" fill="none" stroke="#cdd8ed" strokeOpacity=".3"/>
          <path d="m-21-4 4-28 22-9 17 10 3 29L0 10Z" fill="#0d111a" stroke={p.color} strokeOpacity=".75"/>
          <path d="m-13-9 2-18 14-6 10 7 2 17L1-3Z" fill={p.color} fillOpacity=".11" stroke={p.color} strokeOpacity=".45"/>
          {p.choice==='cooperate'?<path d="m-6-17 5 5 10-10" stroke={p.color} fill="none" strokeWidth="2"/>:p.choice==='race'?<path d="m-5-12 12-12m-10 0h10v10" stroke={p.color} fill="none" strokeWidth="2"/>:<path d="M-5-18H7M-5-13H3" stroke={p.color} fill="none"/>}
          <path d="m-12 7 12 6 12-6" fill="none" stroke={p.color} strokeWidth="2"/>
        </g>
      </g>)}
      <g transform={`translate(${center} ${y})`}>
        <path d="m-24-9 24-12 24 12L0 3Z" fill="#161b25" stroke="#d6dfef" strokeOpacity=".8"/>
        <path d="M-24-9v9L0 12 24 0v-9M0 3v9" fill="#11161f" stroke="#9ca8bf" strokeOpacity=".6"/>
        <path d="m-11-11 9-5 12 6-9 5ZM-10-5l9 5 10-5" stroke="#b4ceff" fill="none" strokeOpacity={last?.you==='cooperate'&&last?.other==='cooperate'?1:.4}/>
      </g>
      <g transform={`translate(${center} ${compact?14:37})`}>
        <path d="M-43 0-36-10h72L43 0V15l-8 9h-70l-8-9Z" fill="#0b0f18" stroke="#e6decc" strokeOpacity=".7"/>
        {[0,1,2,3].map(i=><g key={i}>
          <path d={`M${-30+i*17} -1h12v13h-12Z`} fill="#131721"/>
          <rect className="tt-inspection-fill" x={-30+i*17} y="-1" width={12*Math.max(0,Math.min(1,actual.detection*4-i))} height="13" fill="#e6decc"/>
          <path d={`M${-30+i*17} -1h12v13h-12Z`} fill="none" stroke="#e6decc" strokeOpacity=".5"/>
        </g>)}
        <path d={`M0 26V${y-(compact?14:37)-24}`} stroke="#e6decc" strokeDasharray="3 4" strokeOpacity=".6"/>
      </g>
    </svg>;
  }
  return <figure className="tt-optical-table" aria-label={last?`Round ${last.round} resolved. You ${last.you}; neighbor ${last.other}. Detection used: ${last.settings.detection*100} percent. Connected paths show a kept limit; outer paths show racing.`:'Two consoles face a shared agreement. No round resolved. The inspection panes show the current detection chance.'}>
    <div className="tt-table-caption"><span>{last?`ROUND ${last.round} / RESOLVED CHOICES`:'Two parties / one shared limit'}</span><span>INSPECTION <b>{actual.detection*100}%</b></span></div>
    {drawing(false)}{drawing(true)}
    <figcaption><span><i/>You <b>{last?choiceLabel(last.you):'Awaiting your choice'}</b></span><span><i/>Neighbor <b>{last?choiceLabel(last.other):`Next: ${moveLabel(next).toLowerCase()}`}</b></span></figcaption>
  </figure>;
}

export function TreatyTable({onComplete}:{onComplete?: (id:string)=>void}) {
  const [settings,setSettings]=useState<TreatySettings>({...DEFAULT_TREATY});
  const [policy,setPolicy]=useState<TreatyPolicy>('reciprocal');
  const [history,setHistory]=useState<TreatyRound[]>([]);
  const id=useId();
  const cockpit=useRef<HTMLDivElement>(null);
  const receipt=useRef<HTMLDivElement>(null);
  const last=history.at(-1), finished=history.length>=6;
  const next=treatyPartner(policy,last?.you,settings),totals=treatyTotals(history);
  const cooperationCount=history.filter(r=>r.you==='cooperate'&&r.other==='cooperate').length;
  const incentiveGap=treatyPayoff('race','cooperate',settings)[0]-treatyPayoff('cooperate','cooperate',settings)[0];
  const controls:{key:keyof TreatySettings;label:string;min:number;max:number;step:number;value:string;help:string}[]=[
    {key:'temptation',label:'Advantage from racing alone',min:3,max:12,step:1,value:`${settings.temptation} credits`,help:'The private payoff before monitoring costs and penalties.'},
    {key:'detection',label:'Chance a breach is detected',min:0,max:1,step:.25,value:`${settings.detection*100}%`,help:'A hypothetical setting. Inspection costs each party twice this fraction in credits.'},
    {key:'penalty',label:'Penalty for a detected breach',min:0,max:12,step:1,value:`${settings.penalty} credits`,help:'Expected penalty = detection chance × penalty. Enforcement is assumed to work.'},
  ];
  function presentReceipt(resolved=true) {
    requestAnimationFrame(()=>{
      if(resolved) receipt.current?.focus({preventScroll:true});
      else cockpit.current?.querySelector<HTMLButtonElement>('.tt-choice-row button')?.focus({preventScroll:true});
      const rect=cockpit.current?.getBoundingClientRect();
      if(rect&&(rect.top<0||rect.bottom>window.innerHeight)) cockpit.current?.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  function play(choice:TreatyChoice){
    if(finished)return;
    const rounds=[...history,playTreaty(history,choice,settings,policy)];
    setHistory(rounds);
    if(rounds.length===6)onComplete?.('treaty');
    presentReceipt();
  }
  function reset(){setHistory([]);presentReceipt(false);}
  const sameSettings=last&&Object.keys(settings).every(key=>settings[key as keyof TreatySettings]===last.settings[key as keyof TreatySettings]);
  return <div className="fr-room tt-room">
    <header className="tt-intro"><div><h1>What holds<br className="tt-phone-break"/> a promise <em>together?</em></h1></div><p>You and a rival AI company have agreed on a limit. Each round, keep it or race ahead. Inspectors sometimes catch cheaters. Play six rounds and see what holds the deal together.</p><span className="tt-boundary">A made-up game with points, not a prediction of what real companies would do.</span></header>
    <section className="tt-instrument" aria-labelledby="tt-play-heading">
      <div className="tt-instrument-bar"><span><i/> The table</span><span>{finished?'All six rounds played':`Round ${history.length+1} of 6`}</span></div>
      <div className="tt-current-terms" data-recorded={history.length>0}><div><span>The deal <b>{history.length?'For the rounds to come':'Ready to play'}</b></span><p>Racing alone wins <strong>{settings.temptation}</strong> <i>·</i> inspectors catch it <strong>{settings.detection*100}%</strong> of the time <i>·</i> getting caught costs <strong>{settings.penalty}</strong></p></div><a href={`#${id}-terms`} onClick={event=>{event.preventDefault(); const panel=document.getElementById(`${id}-terms`) as HTMLDetailsElement|null; if(panel){panel.open=true;panel.scrollIntoView({block:'start',behavior:'instant'});panel.querySelector('summary')?.focus();}}}>Change the deal</a></div>
      <div className="tt-cockpit" ref={cockpit} data-played={Boolean(last)}>
        <div className="tt-play-heading"><h2 id="tt-play-heading">{finished?'Six rounds. A relationship.':'The next choice is yours.'}</h2><span>{finished?'06 / 06':`${String(history.length+1).padStart(2,'0')} / 06`}</span></div>
        <div className="tt-play-grid"><div className="tt-table-side"><NegotiationTable last={last} settings={settings} next={next}/><div className="tt-path-key"><span>Connected = kept the limit</span><span>Outer = raced ahead</span></div></div>
          <div className="tt-action-side">
            <div className={`tt-receipt ${last?'tt-receipt-resolved':''}`} ref={receipt} tabIndex={-1} role="status" aria-live="polite" aria-atomic="true">
              <div className="tt-receipt-heading"><span>{last?`ROUND ${last.round} RESOLVED`:'Your first round'}</span><b>{last?'Earned result':'No result yet'}</b></div>
              {last?<><div className="tt-earned"><div><span>You · {choiceLabel(last.you).toLowerCase()}</span><strong>{signed(last.scores[0])}<small>credits</small></strong></div><div><span>Neighbor · {choiceLabel(last.other).toLowerCase()}</span><strong>{signed(last.scores[1])}<small>credits</small></strong></div></div><p className="tt-receipt-terms">Used {last.settings.temptation} racing alone · {last.settings.detection*100}% detection · {last.settings.penalty} penalty.<br/>{POLICY_LABELS[last.policy].label}. {sameSettings&&policy===last.policy?'Recorded under these terms.':'Saved result. New terms apply to future rounds.'}</p></>:<><h3>Make the first move.</h3><p>Your choice is open. Your neighbor’s next move is published below.</p><p className="tt-receipt-terms">Choose, and see what you both earn.</p></>}
            </div>
            <div className="tt-next"><span>{finished?'Published rule, if play continued':'Next neighbor move'}</span><strong>{moveLabel(next)} <b aria-hidden="true">{next==='cooperate'?'↔':'↗'}</b></strong><p>{POLICY_LABELS[policy].label}{policy==='reciprocal'?last?` · repeats your round ${last.round} choice.`:' · cooperates first.':policy==='committed'?' · always cooperates.':' · assumes you cooperate; chooses its higher immediate payoff.'}</p></div>
            <div className="tt-choice-row"><button type="button" disabled={finished} className="tt-cooperate" onClick={()=>play('cooperate')}><span>Keep the limit <b aria-hidden="true">↔</b></span><small>Cooperate{history.length&&!finished?` · round ${history.length+1}`:' this round'}</small></button><button type="button" disabled={finished} className="tt-race" onClick={()=>play('race')}><span>Race ahead <b aria-hidden="true">↗</b></span><small>Break the limit{history.length&&!finished?` · round ${history.length+1}`:' this round'}</small></button></div>
            {finished?<button type="button" className="tt-reset tt-reset-finished" onClick={reset}>Start a fresh six rounds <span aria-hidden="true">↶</span></button>:<p className="tt-no-draw">No dice: the points already include the chance of getting caught.</p>}
          </div>
        </div>
      </div>
      <div className="tt-session"><div className="tt-totals"><span>Points so far <small>{history.length} of 6 rounds</small></span><div><p>You <strong>{signed(totals[0])}</strong></p><p>Neighbor <strong>{signed(totals[1])}</strong></p></div></div><ol className="tt-rounds" aria-label="Six-round record">{Array.from({length:6},(_,i)=>{const r=history[i];return <li key={i} className={r?'is-played':''} aria-label={r?`Round ${i+1}: you ${r.you}, neighbor ${r.other}. Earned ${signed(r.scores[0])} and ${signed(r.scores[1])} credits.`:`Round ${i+1}, not played`}><span>{String(i+1).padStart(2,'0')}</span><div><i data-choice={r?.you}/><i data-choice={r?.other}/></div><b>{r?signed(r.scores[0]):'—'}</b></li>;})}</ol><p className="tt-record-key">Top mark: you. Bottom: neighbor.<br/>Line: cooperate · arrow: race.</p></div>
    </section>
    <div className="tt-depth-grid">
      <details className="tt-depth tt-terms" id={`${id}-terms`}><summary><span><small>Change the conditions</small>Write the next round’s terms</span><b aria-hidden="true">＋</b></summary><div className="tt-depth-content"><p className="tt-future-note">Settings and policy changes apply to future rounds. Earlier results keep their original terms and earned credits.</p><div className="tt-presets"><button type="button" onClick={()=>setSettings({...DEFAULT_TREATY})}>A handshake</button><button type="button" onClick={()=>setSettings({temptation:9,detection:1,penalty:8})}>Verified pact</button><button type="button" onClick={()=>setSettings({temptation:12,detection:0,penalty:0})}>High temptation</button></div><div className="tt-term-grid"><TreatyLiveLens settings={settings}/><div className="tt-sliders">{controls.map(c=><div className="tt-slider" key={c.key}><label htmlFor={`${id}-${c.key}`}><span>{c.label}</span><strong>{c.value}</strong></label><input id={`${id}-${c.key}`} type="range" min={c.min} max={c.max} step={c.step} value={settings[c.key]} onChange={e=>setSettings({...settings,[c.key]:Number(e.target.value)})} aria-describedby={`${id}-${c.key}-help`}/><p id={`${id}-${c.key}-help`}>{c.help}</p></div>)}<label className="tt-select-label" htmlFor={`${id}-policy`}>Your neighbor’s decision rule</label><select id={`${id}-policy`} value={policy} onChange={e=>setPolicy(e.target.value as TreatyPolicy)}>{(Object.keys(POLICY_LABELS) as TreatyPolicy[]).map(p=><option key={p} value={p}>{POLICY_LABELS[p].label}</option>)}</select><p className="tt-help">{POLICY_LABELS[policy].description}</p></div><div className="tt-cost"><span>Inspection cost / party / round</span><strong>{format(settings.detection*2)} credits</strong><p>Expected penalty: {format(settings.detection)} × {format(settings.penalty)} = {format(settings.detection*settings.penalty)} credits per racer.</p></div></div><a className="tt-return" href="#tt-play-heading" onClick={e=>{e.preventDefault();cockpit.current?.scrollIntoView({block:'start',behavior:'instant'});cockpit.current?.querySelector<HTMLButtonElement>('.tt-choice-row button')?.focus({preventScroll:true});}}>Return to the table <span aria-hidden="true">↑</span></a></div></details>
      <details className="tt-depth tt-payoff-depth"><summary><span><small>Optional</small>Every possible outcome, side by side</span><b aria-hidden="true">＋</b></summary><div className="tt-depth-content"><p>Conditional expected toy credits under the current terms, for a future round. You / neighbor.</p><div className="tt-matrix"><table><caption>Current terms · conditional outcomes, not an earned receipt</caption><thead><tr><th scope="col">Your choice ↓</th><th scope="col">They cooperate</th><th scope="col">They race</th></tr></thead><tbody>{(['cooperate','race'] as TreatyChoice[]).map(you=><tr key={you}><th scope="row">You {you}</th>{(['cooperate','race'] as TreatyChoice[]).map(other=>{const values=treatyPayoff(you,other,settings);return <td key={other}><strong>{signed(values[0])}</strong><span> / {signed(values[1])}</span></td>;})}</tr>)}</tbody></table></div><p className="tt-incentive">{incentiveGap>0?`If your neighbor cooperates, racing pays you ${format(incentiveGap)} more credits this round.`:incentiveGap===0?'If your neighbor cooperates, the two choices pay you equally this round.':`If your neighbor cooperates, keeping the limit pays you ${format(-incentiveGap)} more credits this round.`}</p></div></details>
    </div>
    <details className="tt-depth tt-history"><summary><span><small>The relationship over time</small>{history.length?`${cooperationCount} of ${history.length} rounds in mutual cooperation`:'Inspect the six-round record'}</span><b aria-hidden="true">＋</b></summary><div className="tt-depth-content"><p>{history.length?'A one-round temptation and a repeated relationship are different problems. These outcomes follow the rules on this page.':'Play a round to begin a record. Try cooperation, test a breach, or change the verification terms.'}</p><div className="tt-history-chart"><TreatyChart history={history}/><div className="tt-chart-legend"><span>You</span><span>Neighbor</span><small>Cumulative expected toy credits, not money or estimated lives.</small></div></div>{history.length>0&&<ol className="tt-ledger" aria-label="Terms actually used in each round">{history.map(r=><li key={r.round}><span>ROUND {r.round}</span><div><p>You {r.you} <b>{signed(r.scores[0])}</b></p><p>Neighbor {r.other} <b>{signed(r.scores[1])}</b></p></div><small>{r.settings.temptation} racing alone · {r.settings.detection*100}% detection · {r.settings.penalty} penalty<br/>{POLICY_LABELS[r.policy].label}</small></li>)}</ol>}<button type="button" className="tt-reset" disabled={!history.length} onClick={reset}>Start a fresh six rounds <span aria-hidden="true">↶</span></button><p className="tt-help">A fresh season resets choices and scores while retaining your current terms and neighbor rule.</p></div></details>
    <details className="tt-depth tt-assumptions"><summary><span><small>The model’s boundary</small>Read the arithmetic and assumptions</span><b aria-hidden="true">＋</b></summary><div className="tt-depth-content"><p>Before costs: mutual cooperation gives each party 6 credits; racing alone gives the racer your selected advantage and the cooperator −4; mutual racing gives each 1. Every party pays inspection cost 2 × detection chance. Each racer also pays the expected penalty: detection chance × penalty. The matrix and chart calculate those expected values, without a random enforcement draw.</p><p>There are only two parties, perfectly observed choices, one shared detection parameter, certain penalty enforcement when detected, and no false positives. Monitoring does not itself create cooperation. The reciprocal neighbor remembers only your preceding move; the incentive follower assumes you cooperate and compares its immediate payoffs; the committed neighbor always cooperates. These authored policies are not claims about governments, labs or actual AI systems.</p><p>Real agreements involve bargaining, legitimacy, private information, changing capabilities, enforcement errors and many actors. Stronger verification can change an incentive while imposing costs; this model cannot tell us which policy is justified in the real world.</p></div></details>
    <PolicyAuthorityWorkshop/>
    <RoomCheckpoint room="treaty"/>
    <ResearchThreads items={[{id:'verification-mechanisms',label:'What makes a claim checkable?',note:'Audit and verification proposals, with limits.'},{id:'international-safety-2026',label:'The broader international assessment',note:'A shared review that preserves disagreement and uncertainty.'},{id:'ai-control',label:'Testing layers of oversight',note:'An empirical example of defense helping against deliberate subversion.'}]}/>
  </div>;
}
