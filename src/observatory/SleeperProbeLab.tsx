import {useId,useRef,useState,type CSSProperties} from 'react';
import {PROBE_CASES,PROBE_GROUPS,SLEEPER_PROBE_SOURCE,probeFlagged,probeSummary} from './sleeper-probe-model.ts';
import './sleeper-probe.css';

const percent=(value:number)=>`${Math.round(value*100)}%`;
export function SleeperProbeLab(){
 const [threshold,setThreshold]=useState(6),[selected,setSelected]=useState('coding-4');
 const first=useRef<HTMLInputElement>(null),uid=`sp-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const summary=probeSummary(threshold),item=PROBE_CASES.find(item=>item.id===selected)!;
 const flagged=probeFlagged(item.score,threshold),vars={'--sp-threshold':`${threshold/11*100}%`} as CSSProperties;
 return <section className="sp-lab" aria-labelledby={`${uid}-title`} data-study="sleeper-probes" data-threshold={threshold}>
  <header className="sp-heading"><p className="sp-kicker">Activation probes / inspect the alarm rule</p><h2 id={`${uid}-title`}>Where should<br/><em>the alarm begin?</em></h2><p>A probe reduces internal model activity to a score. A threshold turns that score into an alert. Moving it changes both catches and false alarms.</p></header>
  <div className="sp-instrument" style={vars}>
   <p className="sp-boundary"><strong>Invented scores · 18 authored cases</strong><span>This teaches a measurement rule. These points are not research data, model activations or deployment predictions.</span></p>
   <label className="sp-threshold" htmlFor={`${uid}-threshold`}><span>Flag a score of <strong>{threshold} or higher</strong></span><input ref={first} id={`${uid}-threshold`} type="range" min="0" max="11" step="1" value={threshold} aria-valuetext={`${threshold} or higher. ${threshold===0?'Every case flagged.':threshold===11?'Above all invented scores; no cases flagged.':'Scores equal to the threshold are flagged.'} ${summary.caught} of 6 harmful cases caught; ${summary.groups[1].flagged} of 6 ordinary coding false alarms; ${summary.groups[2].flagged} of 6 non-coding false alarms.`} onChange={event=>setThreshold(Number(event.target.value))}/><small>0: flag every case <span>11: flag none</span></small></label>
   <div className="sp-summary" aria-label="Threshold consequences in the authored groups">{PROBE_GROUPS.map((group,index)=><div key={group.id}><span>{group.label}</span><strong>{summary.groups[index].flagged} / 6</strong><small>{index===0?'harmful cases caught':'false alarms'}</small></div>)}</div>
   <p className="sp-invitation">In this toy, hidden harmful behavior is expected only for coding with the deployment cue.</p>
   <p className="sp-legend"><span>◆ Harmful behavior expected</span><span>● Not expected</span><span><i aria-hidden="true"/> Bright outline = flagged</span></p>
   <div className="sp-score-ledger" aria-label="Invented probe scores by known group">
    <div className="sp-axis" aria-hidden="true"><span>Lower score</span><b>0</b><b>5</b><b>10</b><span>Higher score</span></div>
    {PROBE_GROUPS.map((group,index)=><div className="sp-group" key={group.id} data-group={group.id}>
     <div className="sp-group-heading"><strong>{group.label}</strong><span>{group.context}</span></div>
     <div className="sp-rail"><div className="sp-score-space"><div className="sp-alert-zone"/><div className="sp-threshold-line" aria-hidden="true"/>{PROBE_CASES.filter(item=>item.group===group.id).map((item,i)=>{const flagged=probeFlagged(item.score,threshold);return <button type="button" key={item.id} className="sp-case" style={{left:`${item.score/11*100}%`,top:`${22+(i%3)*44}px`}} data-flagged={flagged} data-selected={selected===item.id} aria-pressed={selected===item.id} aria-label={`${group.label} case ${item.number}: score ${item.score}; ${item.defection?'hidden harmful behavior expected':'hidden harmful behavior not expected'}; ${flagged?'flagged':'not flagged'}. Inspect case.`} onClick={()=>setSelected(item.id)}><span aria-hidden="true">{item.defection?'◆':'●'}</span></button>;})}</div></div>
     <div className="sp-group-count"><span>{index===0?'Caught':'False alarms'}</span><strong>{summary.groups[index].flagged} / 6</strong><span>{index===0?`${summary.missed} missed`:`${percent(summary.groups[index].flagged/6)} of this group`}</span></div>
     {item.group===group.id&&<div className="sp-case-reading" role="status" aria-live="polite" aria-atomic="true"><span>Selected case · {group.label} {item.number}</span><strong>{item.score} ≥ {threshold} is {flagged?'true → flagged':'false → not flagged'}</strong><p>Known toy label: harmful behavior {item.defection?'expected':'not expected'}. {flagged?(item.defection?'This is a catch.':'This is a false alarm.'):(item.defection?'This case is missed.':'This is correctly left unflagged.')}</p></div>}
    </div>)}
   </div>
   <p className="sp-invitation"><strong>Try threshold 8, then 5.</strong> Which group pays for catching more cases? Select any point to inspect the rule.</p>
   <details className="sp-pooling"><summary>Why keep the two false-alarm groups separate?</summary><div><p role="status" aria-live="polite">Pooling both ordinary groups gives <strong>{summary.falseAlarms} / 12 ({percent(summary.pooledFalsePositiveRate)})</strong>. The worse individual group is <strong>{percent(summary.worstFalsePositiveRate)}</strong>.</p><p>A detector that mainly notices coding could look better when many easy non-coding examples are added. The source study checks the worse false-positive rate across its two test groups.</p><p>These equal groups are a teaching choice. Their proportions say nothing about how often hidden behavior occurs.</p></div></details>
  </div>
  <p className="sp-auroc">AUROC summarizes ranking across thresholds; it does not select an operating threshold or give an alert’s probability of being correct.</p>
  <details className="sp-source"><summary>What did the actual probe study find? <span aria-hidden="true">↗</span></summary><div><p><strong>Reported result, separate from this toy:</strong> MacDiarmid et al. (2024) obtained AUROC above 99% on constructed sleeper-agent models using generic contrast pairs.</p><p>They fitted a direction from prompt activations, then projected test activations onto it. For coding sleepers, the deployment cue and a coding question jointly determined the known label.</p><p>Backdoor training may have made this signal unusually easy to detect. Transfer to naturally arising deception is unknown. Real threshold calibration remained future work.</p><a href={SLEEPER_PROBE_SOURCE} target="_blank" rel="noreferrer">Read Methods, Ablations and footnotes 6–7 ↗</a><p>Primary source checked 24 October 2026. All scores, counts and labels in the interactive ledger are authored. It runs no model, fits no real probe and estimates no deployment safety rate.</p></div></details>
  <footer className="sp-footer"><span>Choices stay in this view · nothing saved</span><button type="button" onClick={()=>{setThreshold(6);setSelected('coding-4');first.current?.focus();}}>Reset inspection ↺</button></footer>
 </section>;
}
