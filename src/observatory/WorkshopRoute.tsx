import {useEffect,useRef,useState,useId} from 'react';
import './workshop-route.css';

type RouteChapter={id:string;short:string};
const stages=[
  {id:'build',title:'Build the pieces',range:'01–02',chapters:['neuron','network'],description:'Give one calculation an input, then connect several to make a prediction.'},
  {id:'teach',title:'Teach with examples',range:'03–05',chapters:['training','generalization','text-loop'],description:'Let examples change the weights. Test a new situation, then try predicting text.'},
  {id:'inspect',title:'Look inside',range:'06–10',chapters:['attention','transformer','superposition','dictionary','interventions'],description:'Follow the information and find shared features. Change a part to test its role.'},
] as const;

export function WorkshopRoute({chapters,activeId}:{chapters:RouteChapter[];activeId:string}){
  const menu=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);
  const [open,setOpen]=useState(false),panelId=useId();
  const pointerInteraction=useRef(false);
  const activeIndex=chapters.findIndex(chapter=>chapter.id===activeId);
  const active=chapters[activeIndex];
  useEffect(()=>{setOpen(false);},[activeId]);
  useEffect(()=>{
    if(!open)return;
    const closeOutside=(event:PointerEvent)=>{
      if(event.target instanceof Node&&!menu.current?.contains(event.target))setOpen(false);
    };
    const closeOnEscape=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();setOpen(false);trigger.current?.focus({preventScroll:true});}
    };
    document.addEventListener('pointerdown',closeOutside);
    document.addEventListener('keydown',closeOnEscape);
    return ()=>{document.removeEventListener('pointerdown',closeOutside);document.removeEventListener('keydown',closeOnEscape);};
  },[open]);
  return <div className="wr-route" data-open={open} ref={menu} onPointerDownCapture={()=>{pointerInteraction.current=true;}} onKeyDownCapture={()=>{pointerInteraction.current=false;}} onBlur={event=>{
    if(!pointerInteraction.current&&event.relatedTarget instanceof Node&&!event.currentTarget.contains(event.relatedTarget))setOpen(false);
  }} onClick={event=>{
    if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const anchor=event.target instanceof Element?event.target.closest('a'):null;
    if(!anchor)return;
    setOpen(false);
    if(anchor.getAttribute('aria-current')==='step'){event.preventDefault();trigger.current?.focus({preventScroll:true});}
  }} onKeyDown={event=>{
    if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();setOpen(false);trigger.current?.focus({preventScroll:true});}
  }}>
    <button type="button" className="wr-trigger" ref={trigger} aria-expanded={open} aria-controls={panelId} onClick={()=>setOpen(value=>!value)}><span className="wr-current"><small>Learning route</small><strong>{String(activeIndex+1).padStart(2,'0')} · {active?.short}</strong></span><span className="wr-toggle">Course map <i aria-hidden="true">+</i></span></button>
    <div className="wr-panel" id={panelId} hidden={!open}>
      <div className="wr-intro"><p>One idea builds on the next.</p><span>Start with no background. Choose any chapter; mathematics is optional.</span></div>
      <nav className="wr-stages" aria-label="Neural workshop chapters">
        {stages.map((stage,index)=><section key={stage.id} className={stage.chapters.some(id=>id===activeId)?'wr-stage is-current':'wr-stage'} aria-labelledby={`wr-${stage.id}`}>
          <div className="wr-stage-heading"><StageGlyph stage={index}/><span>{stage.range}</span><h2 id={`wr-${stage.id}`}>{stage.title}</h2></div>
          <p>{stage.description}</p>
          <ol>{stage.chapters.map(id=>{
            const chapterIndex=chapters.findIndex(chapter=>chapter.id===id),chapter=chapters[chapterIndex];
            return chapter?<li key={id}><a href={`#/learn/${id}`} aria-current={id===activeId?'step':undefined}><span>{String(chapterIndex+1).padStart(2,'0')}</span><strong>{chapter.short}</strong>{id===activeId&&<small>Here</small>}</a></li>:null;
          })}</ol>
        </section>)}
      </nav>
      <div className="wr-guided"><span>Prefer a guided trail?</span><a href="#/journey/first-steps">I’m starting from zero <span aria-hidden="true">→</span></a><a href="#/journey/inside-networks">I want to see inside <span aria-hidden="true">→</span></a></div>
    </div>
  </div>;
}

function StageGlyph({stage}:{stage:number}){
  return <svg viewBox="0 0 52 36" fill="none" aria-hidden="true">{stage===0?<><path d="m8 8 17 10L8 28M25 18l19-10M25 18l19 10"/><circle cx="7" cy="7" r="3"/><circle cx="7" cy="29" r="3"/><circle cx="26" cy="18" r="4"/><circle cx="45" cy="7" r="3"/><circle cx="45" cy="29" r="3"/></>:stage===1?<><path d="M11 11a15 15 0 0 1 29 5M40 25a15 15 0 0 1-29-5M35 12l5 5 5-5M6 24l5-5 5 5"/><path d="m20 18 4 4 8-9"/></>:<><circle cx="22" cy="16" r="11"/><path d="m30 24 12 10M13 16h6l4-6 4 12 4-6"/><circle cx="22" cy="16" r="2"/></>}</svg>;
}
