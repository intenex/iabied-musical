import {createContext,useContext,useId,useState,type ReactNode} from 'react';
import {WORKSHOP_REFLECTIONS,workshopReflectionFeedback} from './workshop-quick-reflection-model.ts';
import {WorkshopReflectionVisual} from './WorkshopReflectionVisual.tsx';
import './workshop-follow-through.css';

type FollowThroughCopy = {question:string;action:string};
const FOLLOW_THROUGH:Record<string,FollowThroughCopy> = {
  neuron:{question:'Can several calculations match both sock patterns?',action:'Try matching socks'},
  network:{question:'Can examples choose a network’s weights?',action:'Train a sock network'},
  training:{question:'Will it work when the clues disagree?',action:'Test the parcel sorter'},
  generalization:{question:'How can examples teach a machine to write?',action:'Try predicting text'},
  'text-loop':{question:'How does it choose where to look?',action:'Find a color’s shape'},
  attention:{question:'How do these parts work together on text?',action:'Open the transformer'},
  transformer:{question:'What can its internal numbers hold?',action:'Store five lights'},
  superposition:{question:'Can another model find the pieces?',action:'Build a dictionary'},
  dictionary:{question:'Does finding a pattern explain an answer?',action:'Test a cause'},
  interventions:{question:'What do real experiments show—and leave open?',action:'Explore the research'},
};

/** A conceptual handoff, never an activity record or a completion requirement. */
export function WorkshopFollowThrough({chapterId,nextHref,nextNumber,total}:{chapterId:string;nextHref:string;nextNumber?:number;total:number}){
  const id=useId(),copy=Object.hasOwn(FOLLOW_THROUGH,chapterId)?FOLLOW_THROUGH[chapterId]:undefined;
  if(!copy)return null;
  return <section className="wf-followthrough" aria-label="Carry the idea into another question" data-followthrough-for={chapterId}>
    <WorkshopQuickReflection key={chapterId} chapterId={chapterId}/>
    <a className="wf-next" href={nextHref} aria-labelledby={`${id}-question ${id}-action`}>
      <span className="wf-eyebrow">{nextNumber?`Next experiment · ${String(nextNumber).padStart(2,'0')} / ${String(total).padStart(2,'0')}`:'Beyond the workshop'}</span>
      <strong id={`${id}-question`}>{copy.question}</strong>
      <span className="wf-next-action" id={`${id}-action`}>{copy.action}<span aria-hidden="true">→</span></span>
    </a>
  </section>;
}

/** A lightweight invitation to reason, with state only in this mounted question. */
function WorkshopQuickReflection({chapterId}:{chapterId:string}){
  const id=useId(),[selected,setSelected]=useState(''),reflection=WORKSHOP_REFLECTIONS[chapterId];
  const feedback=workshopReflectionFeedback(chapterId,selected);
  if(!reflection)return null;
  return <div className="wf-reflection" data-reflection-for={chapterId}>
    <p className="wf-eyebrow">A quick thought · optional</p>
    <h3 id={`${id}-question`}>{reflection.question}</h3>
    <p className="wf-reflection-invitation" id={`${id}-invitation`}>A separate thought experiment. Choose a prediction; nothing is saved.</p>
    <div className="wf-reflection-choices" role="group" aria-labelledby={`${id}-question`} aria-describedby={`${id}-invitation`}>
      {reflection.choices.map(choice=><button type="button" key={choice.id} aria-pressed={selected===choice.id} aria-controls={`${id}-result`} onClick={()=>setSelected(choice.id)}><span className="wf-choice-mark" aria-hidden="true">{selected===choice.id?'●':'○'}</span><span>{choice.text}</span></button>)}
    </div>
    <div id={`${id}-result`} className={`wf-reflection-result${feedback?' is-revealed':''}`} role="status" aria-live="polite" aria-atomic="true">
      {feedback?<>
        <p className="wf-reflection-response">{feedback.supported?'That prediction fits.':'Follow the difference.'}</p>
        <strong>{feedback.result}</strong>
        <WorkshopReflectionVisual key={selected} chapterId={chapterId} labels={feedback.trace}/>
        <p>{feedback.choice.explanation}</p>
      </>:<p className="wf-reflection-placeholder"><span aria-hidden="true">↳</span>Try either prediction. You can change your mind.</p>}
    </div>
  </div>;
}

const WorkshopCloserActive=createContext(true);
export function useWorkshopCloserActive(){return useContext(WorkshopCloserActive);}

/** Native disclosure keeps every experiment and its current settings mounted. */
export function WorkshopCloser({children}:{children:ReactNode}){
  const [open,setOpen]=useState(false);
  return <details className="wf-closer" onToggle={event=>{if(event.target===event.currentTarget)setOpen(event.currentTarget.open);}}>
    <summary><span><strong>Look closer at this experiment</strong><small>Explanations, practice questions &amp; sources</small></span><span className="wf-disclosure-mark" aria-hidden="true">+</span></summary>
    <WorkshopCloserActive.Provider value={open}><div className="wf-closer-content">{children}</div></WorkshopCloserActive.Provider>
  </details>;
}
