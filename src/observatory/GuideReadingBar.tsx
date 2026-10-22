import {useEffect,useRef,useState,type RefObject} from 'react';

/** Reading controls never initiate a request or move the reader on a token update. */
export function GuideReadingBar({busy,hasAnswer,turn,start,end,composer,onStop}:{
  busy:boolean;hasAnswer:boolean;turn:number;
  start:RefObject<HTMLElement|null>;end:RefObject<HTMLSpanElement|null>;
  composer:RefObject<HTMLTextAreaElement|null>;onStop:()=>void;
}) {
  const [latestVisible,setLatestVisible]=useState(true);
  const beginning=useRef<HTMLButtonElement>(null);
  const restoreAfterStop=useRef(false);
  const focusedControl=useRef<HTMLElement|null>(null);
  useEffect(()=>{
    const target=end.current;
    if(!target){setLatestVisible(true);return;}
    const observer=new IntersectionObserver(([entry])=>setLatestVisible(entry.isIntersecting),{rootMargin:'0px 0px -115px 0px'});
    observer.observe(target);
    return()=>observer.disconnect();
  },[turn,end]);
  const show=busy||(hasAnswer&&!latestVisible);
  useEffect(()=>{
    if(busy)return;
    const removedFocusedControl=focusedControl.current&&!focusedControl.current.isConnected&&document.activeElement===document.body;
    if(!restoreAfterStop.current&&!removedFocusedControl)return;
    restoreAfterStop.current=false;
    focusedControl.current=null;
    (show?beginning.current:composer.current)?.focus({preventScroll:true});
  },[busy,show,composer]);
  function goTo(target:HTMLElement|null,block:ScrollLogicalPosition){
    target?.scrollIntoView({block,behavior:'instant'});
    target?.focus({preventScroll:true});
  }
  if(!show)return null;
  return <aside className="ob-guide-reading-bar" aria-label="Answer reading controls"
    onFocusCapture={event=>{focusedControl.current=event.target as HTMLElement;}}
    onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))focusedControl.current=null;}}>
    <span className="ob-guide-reading-status">{busy?<><i aria-hidden="true"/>Answer arriving</>:'Your latest answer'}</span>
    <div>
      <button ref={beginning} type="button" disabled={!hasAnswer} onClick={()=>goTo(start.current,'start')}>Beginning</button>
      <button type="button" disabled={!hasAnswer} onClick={()=>goTo(end.current,'center')}>Latest text</button>
      {busy&&<button className="ob-guide-reading-stop" type="button" onClick={()=>{restoreAfterStop.current=true;onStop();}}>Stop</button>}
    </div>
  </aside>;
}
