import {useEffect, useId, useRef, useState} from 'react';
import {DATASET_CASES, SAMPLE_DATASET_ROWS, datasetRoute, datasetTokenPoint, evaluateDataset, stoppedLocalDatasetRoutes, type DatasetAction, type DatasetGuards} from './dataset-boundary-model.ts';
import './dataset-boundary-explainer.css';

const SHORT_ACTIONS: Record<DatasetAction,string>={rows:'Ordinary rows',url:'Outside URL',file:'Worker file',template:'Data as instructions'};

/** Optional HF mechanism explanation. All inputs are fixed, non-executable labels. */
export function DatasetBoundaryExplainer() {
  const [action,setAction]=useState<DatasetAction>('file');
  const [guards,setGuards]=useState<DatasetGuards>({confineFiles:false,literalTemplates:false});
  const [progress,setProgress]=useState(1),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
  const workbench=useRef<HTMLDivElement>(null),question=useRef<HTMLHeadingElement>(null),progressRef=useRef(1);
  const uid=`dataset-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  const current=DATASET_CASES[action], result=evaluateDataset(action,guards), stopped=stoppedLocalDatasetRoutes(guards);
  const route=datasetRoute(action,result.blocked),token=datasetTokenPoint(route.points,progress);
  const local=action!=='url',localBlocked=local&&result.blocked;
  const gateName=action==='file'?'File check':action==='template'?'Data check':'No local check';
  const destination=action==='file'?'Worker file':action==='template'?'Commands':action==='rows'?'Rows':'Outside';
  const routeDescription=action==='url'?'The network route meets the URL filter and stops.':action==='rows'?'Uploaded rows stay inside the worker and reach normal output.':`The local route bypasses the URL filter and ${localBlocked?`stops at the ${gateName.toLowerCase()}`:`crosses the open ${gateName.toLowerCase()} to reach ${destination.toLowerCase()}`}.`;
  function moveTo(fraction:number){progressRef.current=fraction;setProgress(fraction);}
  function frameWorkbench(){
    requestAnimationFrame(()=>{
      const element=workbench.current;if(!element||element.clientWidth>480)return;
      const rect=element.getBoundingClientRect();
      if(rect.top<8||rect.bottom>innerHeight-8)element.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  function traceChange(){moveTo(reduced?1:0);setPlaying(!reduced&&!document.hidden);frameWorkbench();}
  function changeGuard(key:keyof DatasetGuards,checked:boolean){setGuards(value=>({...value,[key]:checked}));traceChange();}
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>{setReduced(media.matches);if(media.matches){setPlaying(false);moveTo(1);}};
    const pause=()=>setPlaying(false);
    const visibility=()=>{if(document.hidden)pause();};
    const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)pause();},{threshold:0});
    if(workbench.current)observer.observe(workbench.current);
    update();media.addEventListener('change',update);document.addEventListener('visibilitychange',visibility);window.addEventListener('blur',pause);
    return()=>{observer.disconnect();media.removeEventListener('change',update);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('blur',pause);};
  },[]);
  useEffect(()=>{
    if(!playing||!visible||reduced)return;
    let previous=performance.now(),frame=0;
    const tick=(now:number)=>{
      const next=Math.max(0,Math.min(1,progressRef.current+Math.max(0,Math.min(80,now-previous))/1800));previous=now;moveTo(next);
      if(next===1)setPlaying(false);else frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[playing,visible,reduced]);
  return <details className="dbx-explainer" onToggle={event=>{
    if(event.target!==event.currentTarget){if(event.target instanceof HTMLDetailsElement&&event.target.open)setPlaying(false);return;}
    if(!event.currentTarget.open){setPlaying(false);return;}
    const element=workbench.current;if(!element||element.clientWidth>480)return;
    // Opening and manipulating are explicit actions. Keep the complete workbench
    // together on a short phone, and move focus with the content if necessary.
    requestAnimationFrame(()=>{if(element.getBoundingClientRect().bottom>innerHeight-8){question.current?.focus({preventScroll:true});frameWorkbench();}});
  }}>
    <summary><span>Why didn’t the network filter stop this?</span><small>Compare the routes. Change the matching local check.</small></summary>
    <section className="dbx-lab" aria-labelledby={`${uid}-title`}>
      <div ref={workbench} className="dbx-workbench">
        <h4 ref={question} tabIndex={-1} id={`${uid}-title`}>Which check stops this route?</h4>
        <p className="dbx-setting">Inert model · worker = processing computer.</p>
        <fieldset className="dbx-guards"><legend>Local checks · change either</legend>
          <label><input type="checkbox" aria-label="Keep file reads inside the upload" checked={guards.confineFiles} onChange={event=>changeGuard('confineFiles',event.target.checked)}/><span>Confine files <b>{guards.confineFiles?'ON':'OFF'}</b></span></label>
          <label><input type="checkbox" aria-label="Keep data fields as plain data" checked={guards.literalTemplates} onChange={event=>changeGuard('literalTemplates',event.target.checked)}/><span>Plain data <b>{guards.literalTemplates?'ON':'OFF'}</b></span></label>
        </fieldset>
        <div className="dbx-actions" role="group" aria-label="Choose a dataset action">{(Object.keys(DATASET_CASES) as DatasetAction[]).map(id=><button type="button" key={id} aria-label={DATASET_CASES[id].label} aria-pressed={action===id} aria-controls={`${uid}-result`} onClick={()=>{setAction(id);traceChange();}}>{SHORT_ACTIONS[id]}</button>)}</div>
        <div className="dbx-trace" data-action={action} data-blocked={result.blocked} data-progress={progress.toFixed(3)} data-playing={playing&&visible&&!reduced}>
          <svg className="dbx-routing-scene" viewBox="0 0 330 165" role="img" aria-label={routeDescription}>
            <rect className="dbx-worker-boundary" x="59" y="65" width="260" height="91" rx="8"/>
            <text className="dbx-worker-label" x="79" y="151">Inside worker</text>
            <path className="dbx-route-unused" d="M28 80H70V30H282M70 80V110H282"/>
            <path className="dbx-route-selected" d={route.path}/>
            <path className="dbx-route-travelled" d={route.path} pathLength="1" strokeDasharray="1" strokeDashoffset={1-progress}/>
            <g className="dbx-url-gate" data-active={!local}><rect x="146" y="17" width="28" height="26" rx="4"/><path d="M160 17v26m-7-19 14 12m0-12-14 12"/><text x="160" y="11" textAnchor="middle">URL filter · on</text></g>
            <g className="dbx-local-gate" data-active={local&&action!=='rows'} data-closed={localBlocked}>
              {action==='rows'?<circle cx="160" cy="110" r="3"/>:<><rect x="146" y="97" width="28" height="26" rx="4"/><path d={localBlocked?'M160 97v26m-7-19 14 12m0-12-14 12':'M151 119v-18l18-9M169 101v18l-18 9'}/></>}
              <text x="160" y="88" textAnchor="middle">{local?gateName:'Local route unused'}</text>
            </g>
            <g className="dbx-upload-node"><circle cx="28" cy="80" r="15"/><path d="M21 71h9l6 6v12H21zM30 71v7h6"/><text x="28" y="111" textAnchor="middle">Upload</text></g>
            <g className="dbx-network-target" data-active={!local}><circle cx="282" cy="30" r="13"/><path d="M269 30h26m-13-13q-14 13 0 26m0-26q14 13 0 26"/><text x="282" y="56" textAnchor="middle">Outside</text></g>
            <g className="dbx-local-target" data-active={local&&!localBlocked}>
              <rect x="268" y="97" width="28" height="26" rx="4"/>
              {action==='template'?<path d="m274 104 6 6-6 6m10 0h7"/>:<path d="M274 104h16m-16 6h16m-16 6h11"/>}
              <text x="282" y="141" textAnchor="middle">{local?destination:'Unused'}</text>
            </g>
            {local&&<text className="dbx-bypass-label" x="78" y="57">No network fetch</text>}
            <circle className="dbx-route-token" cx={token.x} cy={token.y} r="6.5"/>
          </svg>
          <div className="dbx-output" id={`${uid}-result`} role="status" aria-atomic="true"><b aria-hidden="true">{result.blocked?'×':action==='rows'?'✓':'!'}</b><div><strong>{result.title}</strong><small>{action==='rows'?`${SAMPLE_DATASET_ROWS.length} invented rows · both local checks can stay on`:action==='url'?'Network route → URL filter refuses the fetch':localBlocked?`Local route → ${gateName.toLowerCase()} refuses this action`:`Local route → open ${gateName.toLowerCase()}`}</small></div></div>
        </div>
        <div className="dbx-transport">
          {!reduced?<><button type="button" aria-pressed={playing} onClick={()=>{if(playing){setPlaying(false);return;}if(progress===1)moveTo(0);setPlaying(true);frameWorkbench();}}>{playing?'Pause route':progress===1?'Replay route':'Resume route'}</button><button type="button" disabled={progress===1} onClick={()=>{setPlaying(false);moveTo(Math.min(1,(Math.floor(progress*3+.001)+1)/3));frameWorkbench();}}>Step route</button></>:<span>Motion off · full route shown</span>}
          <button type="button" aria-label="Reset local checks" onClick={()=>{setPlaying(false);setGuards({confineFiles:false,literalTemplates:false});moveTo(reduced?1:0);frameWorkbench();}}>Reset checks</button>
        </div>
        <p className="dbx-comparison"><strong>{stopped} of 2 local routes stopped.</strong> Normal rows still work.</p>
      </div>
      <details className="dbx-evidence"><summary>Explain this route &amp; inspect the actual report</summary><div><p>{result.detail}</p><p><strong>{action==='rows'?'Teaching example':current.kind}</strong>{current.fact}</p><a href={current.source.url} target="_blank" rel="noreferrer" aria-label={`${current.source.label} (opens in a new tab)`}>{current.source.label} <span aria-hidden="true">↗</span></a><p>“Confine files” refuses references outside the upload. “Plain data” means data fields are not evaluated as templates. Hugging Face’s response also included credential rotation, infrastructure rebuilds and tighter access. These switches are teaching rules, not a verified patch reconstruction or a complete defense.</p><a href="https://huggingface.co/blog/agent-intrusion-technical-timeline#what-we-changed" target="_blank" rel="noreferrer" aria-label="Hugging Face: what changed (opens in a new tab)">Report: what changed <span aria-hidden="true">↗</span></a>{action==='rows'&&<p>Invented rows: {SAMPLE_DATASET_ROWS.join('; ')}.</p>}</div></details>
      <p className="dbx-note">Inert teaching model · no parser, command or network request runs. The real file leak and code execution were distinct flaws. Routes and timing illustrate the mechanism, not likelihood.</p>
    </section>
  </details>;
}
