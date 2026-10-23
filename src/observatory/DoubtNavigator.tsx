import type {CSSProperties} from 'react';
import './doubt-navigator.css';

const questions = [
  {id:'shutdown',topic:'Keeping control',question:'Why not just switch it off?',hint:'Look at what makes a shutdown work—or fail.',color:'#9bcfd4'},
  {id:'moral-learning',topic:'Understanding people',question:'Would a smarter AI learn to care?',hint:'Separate understanding our wishes from pursuing them.',color:'#c1b3df'},
  {id:'layered-control',topic:'Safety checks',question:'Could enough safeguards stop it?',hint:'Try two checks. Find out what each can see.',color:'#cdbd96'},
  {id:'distributed-defense',topic:'Human defenses',question:'Could a whole civilization defend itself?',hint:'Consider defenders, resources and real-world obstacles.',color:'#aac4e4'},
  {id:'certainty',topic:'How sure can we be?',question:'How can anyone be so certain?',hint:'Examine the jump from a possible danger to the book’s title.',color:'#d9af9c'},
  {id:'benefits',topic:'Reasons for hope',question:'What about everything AI could improve?',hint:'Weigh the benefits too. Inspect a real scientific example.',color:'#add1ac'},
] as const;

/** Reading routes only: choosing an objection is neither an assessment nor a recorded belief. */
export function DoubtNavigator({onSelect,onBrowse}:{onSelect:(id:string)=>void;onBrowse:()=>void}) {
  return <section className="dn-start" aria-labelledby="dn-title">
    <div className="dn-intro"><h2 id="dn-title">Start where you disagree.</h2><p>Pick one question. You can change your mind—or keep your doubt.</p></div>
    <div className="dn-questions">{questions.map((item,index)=><button type="button" key={item.id} onClick={()=>onSelect(item.id)} style={{'--dn-accent':item.color} as CSSProperties} data-objection={item.id}>
      <span className="dn-topic"><i aria-hidden="true">{String(index+1).padStart(2,'0')}</i>{item.topic}</span><strong>{item.question}</strong><span className="dn-hint">{item.hint}</span><span className="dn-enter" aria-hidden="true">↗</span>
    </button>)}</div>
    <button type="button" className="dn-another" onClick={onBrowse}>I have a different question <span aria-hidden="true">↓</span></button>
    <p className="dn-privacy">Choosing a question does not record a belief or earn a score.</p>
  </section>;
}
