import {useEffect,useRef,useState,type RefObject} from 'react';

/** A finite, explicitly started calculation trace. It never trains or changes the model. */
export function useRepresentationTrace(scene:RefObject<HTMLDivElement|null>,activeInputs:number){
  const [progress,setProgress]=useState(1),[playing,setPlaying]=useState(false);
  const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const current=useRef(1),frame=useRef(0),visible=useRef(true),steps=activeInputs+2;
  function at(value:number){current.current=value;setProgress(value);}
  function pause(){cancelAnimationFrame(frame.current);setPlaying(false);}
  function finish(){pause();at(1);}
  function reveal(){
    const bounds=scene.current?.getBoundingClientRect();
    if(bounds&&(bounds.top<8||bounds.top+Math.min(bounds.height,700)>window.innerHeight))scene.current?.scrollIntoView({block:'start',behavior:'instant'});
    visible.current=true;
  }
  function replay(){reveal();at(reduced?1:0);setPlaying(!reduced);}
  function resume(){reveal();if(!reduced&&current.current<1)setPlaying(true);}
  function next(){reveal();pause();at(current.current>=1?0:Math.min(1,(Math.floor(current.current*steps+.0001)+1)/steps));}
  useEffect(()=>{
    if(!playing||reduced)return;
    let previous:number|undefined;
    function tick(now:number){
      if(document.hidden||!visible.current){setPlaying(false);return;}
      if(previous!==undefined){const value=Math.min(1,current.current+Math.min(100,now-previous)/(950*steps));current.current=value;setProgress(value);if(value===1){setPlaying(false);return;}}
      previous=now;frame.current=requestAnimationFrame(tick);
    }
    frame.current=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame.current);
  },[playing,reduced,steps]);
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const change=()=>{setReduced(media.matches);if(media.matches){cancelAnimationFrame(frame.current);setPlaying(false);current.current=1;setProgress(1);}};
    const hidden=()=>{if(document.hidden){cancelAnimationFrame(frame.current);setPlaying(false);}};
    const observer=new IntersectionObserver(entries=>{visible.current=entries[0].isIntersecting;if(!visible.current){cancelAnimationFrame(frame.current);setPlaying(false);}});
    if(scene.current)observer.observe(scene.current);
    document.addEventListener('visibilitychange',hidden);media.addEventListener('change',change);
    return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',hidden);media.removeEventListener('change',change);cancelAnimationFrame(frame.current);};
  },[scene]);
  return {progress,playing,reduced,replay,pause,resume,next,finish};
}
