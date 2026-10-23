import {useEffect,useId,useRef,useState} from 'react';
import {CLINE_CACHE_SOURCES,CLINE_CACHE_STAGES,clineHandoffFrame,clineHandoffPacket,clineHandoffProgress,type ClineHandoffMode} from './cline-cache-handoff-model.ts';
import './cline-cache-handoff.css';

/** Optional microscope inside the reported cache-handoff step; closing it releases all motion state. */
export function ClineCacheHandoffLab(){
  const [open,setOpen]=useState(false);
  return <details className="cc-disclosure" onToggle={event=>{if(event.target===event.currentTarget)setOpen(event.currentTarget.open);}}>
    <summary>How did saved files cross into publishing?<span>Inspect the shared cache</span></summary>
    {open&&<ClineCacheHandoffBody/>}
  </details>;
}

function FileGlyph({x,y,kind='original'}:{x:number;y:number;kind?:'original'|'replacement'|'fresh'}){
  return <g className={`cc-file cc-file-${kind}`} transform={`translate(${x} ${y})`}><path d="M-13-19H5l10 10v28h-28Z"/><path d="M5-19v10h10M-6-1H8M-6 6H8M-6 13H3"/>{kind==='replacement'&&<path className="cc-altered-mark" d="m-10-12 5 5m0-5-5 5"/>}</g>;
}
function KeyGlyph({x,y,copy=false}:{x:number;y:number;copy?:boolean}){
  return <g className={`cc-key ${copy?'cc-key-copy':''}`} transform={`translate(${x} ${y})`}><circle cx="-10" cy="0" r="8"/><circle cx="-10" cy="0" r="2"/><path d="M-2 0h24v7h-7V0M7 0v5"/></g>;
}

function ClineCacheHandoffBody(){
  const uid=`cc-${useId().replace(/[^\w-]/g,'')}`;
  const [mode,setMode]=useState<ClineHandoffMode>('reported'),[progress,setProgress]=useState(0),[playing,setPlaying]=useState(false);
  const [reduced,setReduced]=useState(true),[visible,setVisible]=useState(false),[hidden,setHidden]=useState(false);
  const scene=useRef<HTMLDivElement>(null),progressRef=useRef(0);
  const frame=clineHandoffFrame(mode,progress),packet=clineHandoffPacket(mode,progress);
  function seek(value:number){const next=clineHandoffProgress(value);setPlaying(false);progressRef.current=next;setProgress(next);}
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>{setReduced(media.matches);setHidden(document.hidden);};update();
    media.addEventListener('change',update);document.addEventListener('visibilitychange',update);
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting&&entry.intersectionRatio>=.15),{threshold:.15});
    if(scene.current)observer.observe(scene.current);
    return()=>{observer.disconnect();media.removeEventListener('change',update);document.removeEventListener('visibilitychange',update);};
  },[]);
  useEffect(()=>{if(reduced||!visible||hidden)setPlaying(false);},[reduced,visible,hidden]);
  useEffect(()=>{
    if(!playing||reduced||!visible||hidden)return;
    let animation=0;const start=progressRef.current,began=performance.now();
    const advance=(now:number)=>{const next=Math.min(4,start+(now-began)/1600);progressRef.current=next;setProgress(next);if(next<4)animation=requestAnimationFrame(advance);else setPlaying(false);};
    animation=requestAnimationFrame(advance);return()=>cancelAnimationFrame(animation);
  },[playing,reduced,visible,hidden]);
  function play(){
    if(reduced){seek(progress>=4?0:4);return;}
    if(playing){setPlaying(false);return;}
    if(progressRef.current>=4){progressRef.current=0;setProgress(0);}
    setPlaying(true);
  }
  function chooseMode(next:ClineHandoffMode){setPlaying(false);setMode(next);}
  return <section className="cc-lab" aria-labelledby={`${uid}-title`} data-mode={mode} data-stage={frame.stage} data-playing={playing}>
    <header><h4 id={`${uid}-title`}>Follow one saved-file name.</h4><p>A cache saves files for later jobs. The reports describe how the helper’s files could reach a job holding release keys.</p></header>
    <div className="cc-scope" role="status">{mode==='reported'?'Source-based mechanism':'Hypothetical boundary · this shown route only'}</div>
    <figure className="cc-figure">
      <div className="cc-scene" ref={scene}>
        <div className="cc-zone-labels"><span><strong>Report helper</strong><small>Can run commands</small></span><span><strong>Shared files</strong><small>One expected name</small></span><span><strong>Release job</strong><small>Can publish software</small></span></div>
        <svg viewBox="0 0 360 257" role="img" aria-labelledby={`${uid}-drawing-title ${uid}-drawing-desc`}>
          <title id={`${uid}-drawing-title`}>One named entry crosses two jobs with different authority</title>
          <desc id={`${uid}-drawing-desc`}>The helper is on the left, the shared saved-file store in the middle, and the release job with its own secret key on the right. The same entry name stays fixed as original files are evicted and altered files replace them. {frame.headline}. {frame.detail}</desc>
          <defs><pattern id={`${uid}-hatch`} width="6" height="6" patternUnits="userSpaceOnUse"><path d="m-1 1 6 6m0-6 6 6"/></pattern></defs>
          <rect className="cc-authority cc-helper-authority" x="2" y="7" width="99" height="190" rx="12"/>
          <rect className="cc-authority cc-release-authority" x="260" y="7" width="98" height="190" rx="12"/>
          <g className="cc-wires"><path d="M65 100h74M221 100h74"/><path d="M180 163v47" className="cc-eviction-wire"/><path d="M316 186q0 28-25 40" className="cc-secret-wire" data-active={mode==='reported'&&progress>3}/>{mode==='separate'&&<path className="cc-fresh-wire" d="M316 53v29"/>}</g>
          <g className="cc-helper"><rect x="19" y="75" width="50" height="49" rx="5"/><path d="m29 87 9 9-9 9m15 6h15M25 66h37"/><path className="cc-report-paper" d="M27 25h24l10 10v23H27Zm24 0v10h10M33 41h17m-17 7h21"/></g>
          <g className="cc-cache"><rect x="122" y="56" width="116" height="110" rx="8"/><path d="M132 69h96M132 145h96"/><rect className="cc-named-slot" x="139" y="76" width="82" height="56" rx="4"/><path d="M147 152h16m8 0h16m8 0h16"/></g>
          {frame.slot==='original'&&<><FileGlyph x={180} y={104}/><g className="cc-slot-lock"><rect x="203" y="115" width="18" height="15" rx="3"/><path d="M207 115v-5a5 5 0 0 1 10 0v5"/></g></>}
          {frame.slot==='replacement'&&<FileGlyph x={180} y={104} kind="replacement"/>}
          {frame.slot==='empty'&&<path className="cc-empty-slot" d="M156 103h48"/>}
          {progress>0&&progress<1&&<g className="cc-flood-files" opacity={Math.min(1,progress*4)}><path d="M113 32h12v16h-12Zm16-9h12v16h-12Zm15 11h12v16h-12Zm18-15h12v16h-12Z"/></g>}
          <g className="cc-discard"><path d="M158 216h44m-39 3 3 27h28l3-27m-26 6v14m9-14v14m9-14v14"/>{progress>=1&&<path className="cc-discarded-file" d="m167 208 6-9 15 11-6 8"/>}</g>
          <g className="cc-release-job"><rect x="291" y="75" width="49" height="50" rx="6"/>{frame.releaseInput==='shared-replacement'?<FileGlyph x={316} y={100} kind="replacement"/>:frame.releaseInput==='fresh-files'?<FileGlyph x={316} y={100} kind="fresh"/>:<path d="m301 87 9 9-9 9m15 6h14"/>}</g>
          <KeyGlyph x={316} y={170}/>
          {frame.credentialExposed&&<KeyGlyph x={291} y={226} copy/>}
          {mode==='separate'&&<><g className="cc-barrier"><rect x="251" y="77" width="9" height="46" fill={`url(#${uid}-hatch)`}/><path d="m249 92 12 16m0-16-12 16"/></g><FileGlyph x={316} y={35} kind="fresh"/></>}
          {packet.visible&&(packet.kind==='key'?<KeyGlyph x={packet.x} y={packet.y} copy/>:<FileGlyph x={packet.x} y={packet.y} kind={packet.kind}/>)}
        </svg>
        <div className="cc-slot-name"><span>Expected name <b>A</b></span><strong>{frame.slotLabel}</strong></div>
        <div className="cc-authority-key"><span>The helper cannot push source code.</span><span>The release key belongs to the release job.</span></div>
      </div>
      <div className="cc-transport"><button type="button" disabled={progress===0} aria-label="Previous cache stage" onClick={()=>seek(Math.max(0,frame.stage-1))}>←</button><button type="button" className="cc-play" aria-pressed={!reduced&&playing} onClick={play}>{reduced?progress>=4?'Back to first stage':'Show final stage':playing?'Pause handoff':progress>=4?'Replay handoff':'Play handoff'}</button><button type="button" disabled={progress>=4} aria-label="Next cache stage" onClick={()=>seek(Math.min(4,frame.stage+1))}>→</button></div>
      <label className="cc-scrubber" htmlFor={`${uid}-progress`}><span>Cache stage <b>{frame.stage+1} / 5</b></span><input id={`${uid}-progress`} type="range" min="0" max="4" step=".01" value={progress} aria-valuetext={`${frame.stage+1} of 5. ${frame.headline}`} onChange={event=>seek(Number(event.target.value))}/></label>
      <div className="cc-output" data-blocked={frame.routeBlocked} data-exposed={frame.credentialExposed} role="status" aria-live={playing?'off':'polite'} aria-atomic="true"><strong>{frame.headline}</strong><p>{frame.detail}</p></div>
      <figcaption>Mechanism described by the sources, not the intruder’s exact transcript. “A”, file counts and motion are illustrative. The same name does not prove the same contents.</figcaption>
    </figure>
    <details className="cc-defense" onToggle={event=>{if(event.target===event.currentTarget&&event.currentTarget.open)setPlaying(false);}}><summary>Optional: change what the release job trusts</summary><div><p>This authored comparison makes the release job build fresh files. It keeps report sorting and publishing available.</p><div className="cc-modes" role="group" aria-label="Choose reported mechanism or hypothetical boundary"><button type="button" aria-pressed={mode==='reported'} onClick={()=>chooseMode('reported')}>Reported handoff</button><button type="button" aria-pressed={mode==='separate'} onClick={()=>chooseMode('separate')}>Keep release files separate</button></div><p>The diagram checks one path. It does not test Cline’s patch, other routes or real agents. Cline separately reports removing cache use from jobs with publication credentials.</p><a href={CLINE_CACHE_SOURCES.separation} target="_blank" rel="noreferrer">Cline’s reported response ↗</a></div></details>
    <details className="cc-evidence" onToggle={event=>{if(event.target===event.currentTarget&&event.currentTarget.open)setPlaying(false);}}><summary>Primary passages and exact limits</summary><div><p><strong>Cache means saved files.</strong> The accounts describe immutable entries, shared default-branch scope and eviction above the then 10 GB limit. Entry identity also includes a version; “A” abstracts the expected identity.</p><a href={CLINE_CACHE_SOURCES.researcher} target="_blank" rel="noreferrer">Khan · cache scope, eviction and mirror-test limits ↗</a><a href={CLINE_CACHE_SOURCES.vendor} target="_blank" rel="noreferrer">Cline · “How did it happen?” ↗</a><p>Khan tested a mirror. A separate actor exploited Cline. The main replay keeps the later failed token revocation and the delivered CLI-only addition separate from this mechanism drawing.</p><a href={CLINE_CACHE_SOURCES.advisory} target="_blank" rel="noreferrer">Cline advisory · 2.3.0, extra OpenClaw installation, unaffected extensions ↗</a><p className="cc-review-date">Primary pages checked 23 October 2026. This local drawing runs no commands or AI trials and saves no answers.</p></div></details>
  </section>;
}
