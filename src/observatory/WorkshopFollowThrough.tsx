import {createContext,useContext,useId,useState,type ReactNode} from 'react';
import './workshop-follow-through.css';

type FollowThroughCopy = {distinction:string;question:string;action:string};
const FOLLOW_THROUGH:Record<string,FollowThroughCopy> = {
  neuron:{distinction:'Changing daylight gives the same rule a new input. Changing a weight changes the rule.',question:'Can several calculations match both sock patterns?',action:'Try matching socks'},
  network:{distinction:'Several neurons can combine signals into a decision one straight boundary cannot make. These weights were chosen by hand.',question:'Can examples choose a network’s weights?',action:'Train a sock network'},
  training:{distinction:'Training changes weights using given answers. Trying a new pair runs those weights without changing them.',question:'Will it work when the clues disagree?',action:'Test the parcel sorter'},
  generalization:{distinction:'A good score describes the examples tested. A new situation can reveal a clue that only worked in training.',question:'How can examples teach a machine to write?',action:'Try predicting text'},
  'text-loop':{distinction:'Training changes the model’s stored numbers. Writing keeps them fixed and changes the text it reads.',question:'How does it choose where to look?',action:'Find a color’s shape'},
  attention:{distinction:'The route chooses where to read. The information carried along that route can change.',question:'How do these parts work together on text?',action:'Open the transformer'},
  transformer:{distinction:'Attention and neurons add to numbers already being carried forward. Removing one addition does not remove the original path.',question:'What can its internal numbers hold?',action:'Store five lights'},
  superposition:{distinction:'Five signals can share two stored numbers, but they can interfere. A low average error can hide a signal that was lost.',question:'Can another model find the pieces?',action:'Build a dictionary'},
  dictionary:{distinction:'A close reconstruction shows that pieces can rebuild an input. It does not, by itself, explain what each piece means.',question:'Does finding a pattern explain an answer?',action:'Test a cause'},
  interventions:{distinction:'A changed answer supports a local cause to investigate. Other copied numbers and other inputs test that explanation.',question:'What do real experiments show—and leave open?',action:'Explore the research'},
};

/** A conceptual handoff, never an activity record or a completion requirement. */
export function WorkshopFollowThrough({chapterId,nextHref,nextNumber,total}:{chapterId:string;nextHref:string;nextNumber?:number;total:number}){
  const id=useId(),copy=FOLLOW_THROUGH[chapterId];
  if(!copy)return null;
  return <section className="wf-followthrough" aria-label="Carry the idea into another question" data-followthrough-for={chapterId}>
    <div className="wf-distinction"><p className="wf-eyebrow">One idea to keep</p><p>{copy.distinction}</p></div>
    <a className="wf-next" href={nextHref} aria-labelledby={`${id}-question ${id}-action`}>
      <span className="wf-eyebrow">{nextNumber?`Next experiment · ${String(nextNumber).padStart(2,'0')} / ${String(total).padStart(2,'0')}`:'Beyond the workshop'}</span>
      <strong id={`${id}-question`}>{copy.question}</strong>
      <span className="wf-next-action" id={`${id}-action`}>{copy.action}<span aria-hidden="true">→</span></span>
    </a>
  </section>;
}

const WorkshopCloserActive=createContext(true);
export function useWorkshopCloserActive(){return useContext(WorkshopCloserActive);}

/** Native disclosure keeps every experiment and its current settings mounted. */
export function WorkshopCloser({children}:{children:ReactNode}){
  const [open,setOpen]=useState(false);
  return <details className="wf-closer" onToggle={event=>{if(event.target===event.currentTarget)setOpen(event.currentTarget.open);}}>
    <summary><span><strong>Look closer at this experiment</strong><small>Explanations, a quick check &amp; sources</small></span><span className="wf-disclosure-mark" aria-hidden="true">+</span></summary>
    <WorkshopCloserActive.Provider value={open}><div className="wf-closer-content">{children}</div></WorkshopCloserActive.Provider>
  </details>;
}
