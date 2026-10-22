import {useEffect,useState} from 'react';

/** Each animation follows an explicit click, lasts 1.25 seconds, and can be reset. */
export function useCourtMove() {
  const [progress,setProgress]=useState(1);
  const [running,setRunning]=useState(false);
  useEffect(()=>{
    if(!running)return;
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0,cancelled=false;
    function finish(){cancelled=true;cancelAnimationFrame(frame);setProgress(1);setRunning(false);}
    if(preference.matches){finish();return;}
    const begin=performance.now();
    function tick(now:number){if(cancelled)return;const next=Math.max(0,Math.min(1,(now-begin)/1250));setProgress(next);if(next<1)frame=requestAnimationFrame(tick);else setRunning(false);}
    const changed=()=>{if(preference.matches)finish();};
    preference.addEventListener('change',changed);frame=requestAnimationFrame(tick);
    return()=>{cancelled=true;cancelAnimationFrame(frame);preference.removeEventListener('change',changed);};
  },[running]);
  return {progress,running,start(){setProgress(0);setRunning(true);},reset(){setRunning(false);setProgress(1);}};
}
