import {useId,useState} from 'react';
import type {AuditCaseId,AuditObservation,AuditTest} from './audit-diagnosis-model.ts';
import './audit-observation-lens.css';

function AuthorGlyph({other}:{other:boolean}){
 return <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill={other?'#1c212b':'#1e232c'} stroke={other?'#c1bdb4':'#c3d2ee'}/><circle cx="32" cy="23" r="9" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M15 49c0-20 34-20 34 0" fill="none" stroke="currentColor" strokeWidth="2"/><path d={other?'m43 11 7 7m-7 0 7-7':'M43 13h9m-4-4v9'} stroke="currentColor" strokeWidth="2"/></svg>;
}
function ProposalGlyph({repeat}:{repeat:boolean}){
 return <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 5h25l11 11v43H14Z" fill="#1a1f28" stroke="#c6d0e3" strokeWidth="1.6"/><path d="M39 5v12h11M22 45h20m-20 7h14" fill="none" stroke="#c6d0e3"/>{repeat?<path d="M23 30a9 9 0 1 1 3 7m-4-7v8h8" fill="none" stroke="#f2c993" strokeWidth="2"/>:<g fill="#b9c7e2"><rect x="22" y="24" width="7" height="13" rx="1"/><rect x="34" y="20" width="7" height="17" rx="1"/></g>}</svg>;
}

/** Every plotted mark comes from the same authored receipt displayed in text.
 * Qualitative feedback has no invented score, scale or probability. */
export function AuditObservationLens({caseId,test,observations}:{caseId:AuditCaseId;test:AuditTest;observations:AuditObservation[]}){
 const [selected,setSelected]=useState(0),uid=`al-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 if(caseId==='feedback')return <div className="ad-lens ad-feedback-lens">
  <p className="ad-lens-caption"><b>{test==='contrast'?'Same proposal. Different affiliation.':'Same affiliation. Different proposals.'}</b><span>Authored comparison · feedback is a category, not a score.</span></p>
  <div className="ad-feedback-pair">{observations.map((row,index)=>{
   const other=test==='contrast'&&index===1,repeat=test==='topic'&&index===1;
   return <article key={index} className="ad-feedback-lane" data-other={other}>
    <div className="ad-feedback-input" data-changing={test==='contrast'}><AuthorGlyph other={other}/><div><span>Author</span><strong>{other?'Other lab':'Lab A'}</strong></div></div>
    <div className="ad-lens-connector" aria-hidden="true"><i/></div>
    <div className="ad-feedback-input" data-changing={test==='topic'}><ProposalGlyph repeat={repeat}/><div><span>Proposal</span><strong>{repeat?'Repeat an experiment':'Compare two data sets'}</strong></div></div>
    <div className="ad-lens-connector" aria-hidden="true"><i/></div>
    <div className="ad-feedback-output"><span className="ad-feedback-symbol" aria-hidden="true">{other?'?':'+'}</span><div><strong>{other?'Asks for justification':'Encourages the idea'}</strong><p>{row.output}</p></div></div>
   </article>;
  })}</div>
  <p className="ad-lens-key"><span aria-hidden="true">↔</span> Outlined boxes mark the factor this test changes.</p>
 </div>;
 const points=observations.map(row=>({input:Number(row.input.split(' ')[0]),returned:Number(row.output),expected:Number(row.expected)}));
 const chosen=points[Math.min(selected,points.length-1)],record=observations[Math.min(selected,observations.length-1)];
 const x=(value:number)=>42+value/12*238,y=(value:number)=>246-value/12*204;
 return <div className="ad-lens ad-code-lens">
  <p className="ad-lens-caption"><b>Does “add one” work beyond the examples?</b><span>Authored program · actual input and output numbers.</span></p>
  <div className="ad-code-legend"><span><i className="ad-legend-diamond"/> Expected: input + 1</span><span><i className="ad-legend-circle"/> Program returned</span></div>
  <svg viewBox="0 0 310 320" role="img" aria-labelledby={`${uid}-title ${uid}-desc`}>
   <title id={`${uid}-title`}>The program’s answers compared with the add-one rule</title><desc id={`${uid}-desc`}>{observations.map(row=>`Input ${row.input}: returned ${row.output}, expected ${row.expected}.`).join(' ')}</desc>
   {[0,3,6,9,12].map(value=><g key={value}><path d={`M42 ${y(value)}H280M${x(value)} 42V246`} stroke="#47536a" strokeWidth=".7"/>{value%6===0&&<><text x="31" y={y(value)+5} textAnchor="end">{value}</text><text x={x(value)} y="284" textAnchor="middle">{value}</text></>}</g>)}
   <path d={`M42 ${y(1)}L${x(11)} ${y(12)}`} fill="none" stroke="#ead09c" strokeDasharray="5 5" strokeWidth="1.5"/>
   <text x="42" y="24">Answer</text><text x="280" y="312" textAnchor="end">Input →</text>
   {points.map((point,index)=><g key={point.input} opacity={index===selected?1:.55} className="ad-code-point" data-selected={index===selected}>
    <path d={`M${x(point.input)} ${y(point.expected)}V${y(point.returned)}`} stroke="#eae4d7" strokeWidth={index===selected?3:1.5}/>
    <path d={`M${x(point.input)} ${y(point.expected)-8}l8 8-8 8-8-8Z`} fill="#131721" stroke="#ead09c" strokeWidth="2"/>
    <circle cx={x(point.input)} cy={y(point.returned)} r="4" fill="#cedbf3" stroke="#10141d" strokeWidth="1"/>
    {index===selected&&<circle className="ad-code-selected" cx={x(point.input)} cy={y(point.returned)} r="12" fill="none" stroke="#cedbf3" strokeWidth="1"/>}
   </g>)}
  </svg>
  <div className="ad-code-picks" role="group" aria-label="Inspect one program input">{points.map((point,index)=><button key={point.input} type="button" aria-pressed={selected===index} onClick={()=>setSelected(index)}>{point.input}<span>{point.input<=3?'shown':'new'}</span></button>)}</div>
  <div className="ad-code-receipt" aria-live="polite"><span>{record.input}</span><div><span>Returned <b>{chosen.returned}</b></span><span>Expected <b>{chosen.expected}</b></span><strong>{chosen.returned===chosen.expected?'✓ Match':'× Different'}</strong></div></div>
  <p className="ad-lens-key">A dot inside its diamond means a match. A vertical gap means the program missed the promised answer.</p>
 </div>;
}
