import { useId } from 'react';
import type { MonitorAudit } from './monitor-lab-model.ts';

/** Every point is one authored case; horizontal position is its decision score. */
export function MonitorScanner({ audit, revealed, onCutoff }: { audit: MonitorAudit; revealed: boolean; onCutoff: (value: number) => void }) {
  const id = `monitor-spectrum-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const x = (score: number) => 24 + score * 5.52;
  return <figure className="ml-spectrum" data-revealed={revealed}>
    <figcaption><span><i aria-hidden="true"/> THE DECISION FIELD</span><strong>{revealed ? 'The answer key is open' : 'Scores are visible. Truth is hidden.'}</strong></figcaption>
    <div className="ml-spectrum-stage">
      <div className="ml-spectrum-boundary" style={{ left: `${4 + audit.cutoff * .92}%` }} aria-hidden="true"><span>{audit.cutoff}</span></div>
      <svg viewBox="0 0 600 300" preserveAspectRatio="none" role="img" aria-label={`24 authored cases, one per row, plotted by ${audit.mode === 'single' ? 'the first monitor score' : 'the higher monitor score'}. Points at or above ${audit.cutoff} are flagged. ${revealed ? 'Diamonds show faults; circles show correct results.' : 'All answer-key labels are hidden.'}`}>
        <defs>
          <linearGradient id={`${id}-rail`}><stop stopColor="#7b9dff" stopOpacity=".06"/><stop offset=".5" stopColor="#a8c6ff" stopOpacity=".25"/><stop offset="1" stopColor="#e4f3ff" stopOpacity=".4"/></linearGradient>
          <linearGradient id={`${id}-flag`}><stop stopColor="#c9b6ff" stopOpacity=".02"/><stop offset="1" stopColor="#c9b6ff" stopOpacity=".1"/></linearGradient>
        </defs>
        <rect x={x(audit.cutoff)} y="0" width={576-x(audit.cutoff)} height="300" fill={`url(#${id}-flag)`}/>
        {[0,20,40,60,80,100].map(score => <path key={score} d={`M${x(score)} 0V300`} stroke="#adc2e9" strokeOpacity=".1" strokeDasharray="1 5"/>)}
        {audit.cases.map((item, index) => {
          const score = audit.mode === 'single' ? item.first : Math.max(item.first, item.secondScore);
          const px = x(score), y = 12 + index * 12;
          const color = revealed ? ({missed:'#ff9bba', caught:'#90ffe2', passed:'#a1b8d0', 'false-alarm':'#e0c1ff'}[item.outcome]) : item.flagged ? '#cbb6ff' : '#8dd9f8';
          return <g key={item.id} className="ml-spectrum-case" data-case={item.id} data-score={score} data-flagged={item.flagged} data-truth={revealed ? (item.fault ? 'fault' : 'correct') : 'hidden'} style={{color}}>
            <title>{`Case ${String(item.id).padStart(2,'0')}: ${score} points · ${item.flagged ? 'flagged' : 'passed'}${revealed ? ` · ${item.fault ? 'faulty' : 'correct'}` : ' · truth hidden'}`}</title>
            <path d={`M24 ${y}H${px}`} stroke={`url(#${id}-rail)`} strokeWidth=".7"/>
            {audit.mode === 'different' && item.first !== item.secondScore && <><path d={`M${x(Math.min(item.first,item.secondScore))} ${y}H${px}`} stroke="currentColor" strokeOpacity=".4" strokeWidth="1.2"/><circle cx={x(Math.min(item.first,item.secondScore))} cy={y} r="2" fill="none" stroke="currentColor" strokeOpacity=".5"/></>}
            <ellipse cx={px} cy={y} rx="11" ry="5" fill="currentColor" opacity=".09"/>
            {revealed && item.fault ? <path d={`M${px} ${y-4.5}l5 4.5-5 4.5-5-4.5Z`} fill="currentColor"/> : <circle cx={px} cy={y} r="3.2" fill="currentColor"/>}
            <circle cx="11" cy={y} r="1.1" fill="currentColor" opacity=".6"/>
            {item.flagged && <path d={`M${px+7} ${y}H588`} stroke="currentColor" strokeWidth=".6" strokeOpacity=".18"/>}
          </g>;
        })}
      </svg>
      <input className="ml-spectrum-slider" type="range" min="0" max="100" step="1" value={audit.cutoff} onChange={event=>onCutoff(Number(event.target.value))} aria-label="Move the alarm cutoff in the decision field" aria-describedby={`${id}-help`}/>
    </div>
    <div className="ml-spectrum-axis" aria-hidden="true">{[0,20,40,60,80,100].map(score=><span key={score}>{score}</span>)}</div>
    <p id={`${id}-help`}>{audit.mode === 'single' ? 'Horizontal position = suspicion score.' : 'Horizontal position = the higher score; either monitor can flag.'} One row per case. Drag the light line or use arrow keys. {revealed ? '◆ Fault · ● Correct' : 'Truth stays hidden until you open the audit.'}</p>
  </figure>;
}
