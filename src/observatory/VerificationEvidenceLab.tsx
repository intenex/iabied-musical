import {useEffect,useId,useRef,useState} from 'react';
import {assessVerification,copyObservation,DELETION_DEADLINE,STORAGE_LOCATIONS,VERIFICATION_PACKETS,VERIFICATION_PAPER,verificationFrame,verificationPacket,type StorageLocation,type VerificationPacket,type VerificationPacketId,type VerificationScope} from './verification-evidence-model.ts';
import './verification-evidence.css';

const locationName=(location:StorageLocation)=>location==='archive'?'Archive':'Backup';
const stageText=[
 'A fictional letter goes into the translator.',
 'A translation comes back. The uploaded source is a separate document.',
 'The service declares two places for copies: its archive and its backup.',
 'The 24-hour deadline is reached. What evidence covers both copies?',
 'Open a storage drawer. Compare its record with the promise.',
];
function Paper({x=0,y=0,translated=false,small=false}:{x?:number;y?:number;translated?:boolean;small?:boolean}){
 return <g transform={`translate(${x} ${y}) scale(${small?.66:1})`} className={`ve-paper${translated?' ve-translated':''}`}><path d="M-18-26H11L20-17V26H-18Z"/><path d="M10-25v10h10M-10-7H11M-10 1H9M-10 9H13M-10 17H4"/><circle cx="-25" cy="-21" r="5" className="ve-paper-dot"/></g>;
}
function VerificationMachine({packet,progress,selected,scope,uid}:{packet:VerificationPacket;progress:number;selected:StorageLocation;scope:VerificationScope;uid:string}){
 const frame=verificationFrame(progress),end=frame.stage===4;
 return <svg className="ve-machine" viewBox="0 0 420 350" role="img" aria-labelledby={`${uid}-drawing-title ${uid}-drawing-desc`}>
  <title id={`${uid}-drawing-title`}>An uploaded letter, a returned translation, and two storage drawers</title>
  <desc id={`${uid}-drawing-desc`}>{stageText[frame.stage]} {end?assessVerification(packet,scope).detail:''} This is an authored fictional record exercise.</desc>
  <defs><pattern id={`${uid}-grain`} width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r=".55" fill="#465164" opacity=".1"/></pattern></defs>
  <rect width="420" height="350" rx="15" fill="#edf0e3"/><rect width="420" height="350" rx="15" fill={`url(#${uid}-grain)`}/>
  <path className="ve-table-line" d="M20 296H401"/>
  <path className="ve-pipe" d="M66 143H116M207 143H249V104H287M249 143V224H287M164 187V253"/>
  <path className="ve-flow-path" d="M207 143H249V104H287M249 143V224H287" pathLength="1" strokeDasharray="1" strokeDashoffset={1-frame.stored}/>
  {frame.stored>0&&frame.stored<1&&<g opacity={Math.min(1,frame.stored*5)}><Paper x={frame.archiveCopy.x} y={frame.archiveCopy.y} small/><Paper x={frame.backupCopy.x} y={frame.backupCopy.y} small/></g>}
  <g className="ve-translator"><path d="M111 105Q164 93 214 106L211 187H112Z"/><rect x="128" y="118" width="70" height="36" rx="6"/><path d="M135 170h57M122 187v13m80-13v13"/><text x="163" y="143" textAnchor="middle">a → 文</text><circle cx="197" cy="171" r="4"/><path d="M126 164v14m9-14v14"/></g>
  <text x="163" y="81" className="ve-art-name" textAnchor="middle">Translator</text>
  <g opacity={progress<1?1:0}><Paper x={frame.letter.x} y={frame.letter.y}/></g>
  <g opacity={frame.translation}><Paper x={164} y={229+frame.translation*27} translated/></g>
  <text x="164" y="321" className="ve-art-small" textAnchor="middle">Translation returned</text>
  <text x="48" y="209" className="ve-art-small" textAnchor="middle">Upload</text>
  {STORAGE_LOCATIONS.map((location,i)=>{
   const y=i===0?104:224,record=packet.records.find(item=>item.location===location),observation=copyObservation(record,frame.hour),active=selected===location&&end;
   return <g key={location} className={`ve-store${active?' ve-store-selected':''}`} transform={`translate(333 ${y})`}>
    <text y={i===0?-52:102} className="ve-art-name" textAnchor="middle">{locationName(location)}</text>
    <rect className="ve-cabinet" x="-46" y="-40" width="92" height="80" rx="7"/>
    <rect className="ve-cabinet-inside" x="-36" y="-30" width="72" height="57" rx="3"/>
    {end&&observation==='present'&&<g className="ve-copy-present"><Paper x={0} y={-2} small/><path d="M-26 27H27"/></g>}
    {end&&observation==='deletion-entry'&&<g className="ve-empty-slot"><path d="M-23 8v11h46V8M-14-13H14M-8-4H8"/><text y="-7" x="0" textAnchor="middle">−</text></g>}
    {end&&observation==='unknown'&&<text className="ve-unknown" y="9" textAnchor="middle">?</text>}
    <g className="ve-drawer-front" transform={`translate(0 ${frame.drawer*17})`}><path d="M-47 13H47L41 42H-41Z"/><path d="M-13 25H13"/></g>
    <rect className="ve-shutter" x="-36" y="-30" width="72" height={57*(1-frame.drawer)} rx="3"/>
    <path className="ve-cabinet-top" d="M-44-40L-34-48H35L44-40"/>
   </g>;
  })}
  <g className="ve-clock" transform="translate(41 29)"><circle r="13"/><path d={`M0 0V-8M0 0l${Math.cos(frame.hour/30*Math.PI*2-Math.PI/2)*9} ${Math.sin(frame.hour/30*Math.PI*2-Math.PI/2)*9}`}/><text x="22" y="5">{Math.round(frame.hour)}h</text></g>
  <g className="ve-deadline-marker" opacity={progress>=3?1:0}><path d="M112 25H252"/><text x="182" y="43" textAnchor="middle">24h deadline</text></g>
 </svg>;
}

export function VerificationEvidenceLab({compact=false,contextInNewTab=false}:{compact?:boolean;contextInNewTab?:boolean}){
 const [packetId,setPacketId]=useState<VerificationPacketId>('retained'),[scope,setScope]=useState<VerificationScope>('letter');
 const [opened,setOpened]=useState(false),[progress,setProgress]=useState(0),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
 const [selected,setSelected]=useState<StorageLocation>('backup');
 const root=useRef<HTMLElement>(null),scene=useRef<HTMLDivElement>(null),uid=`ve-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const packet=verificationPacket(packetId),frame=verificationFrame(progress),complete=opened&&frame.stage===4,reading=assessVerification(packet,scope);
 const record=packet.records.find(item=>item.location===selected),contextLink=contextInNewTab?{target:'_blank',rel:'noopener noreferrer'}:{};
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const updateMotion=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};updateMotion();media.addEventListener('change',updateMotion);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:.12});
  if(scene.current)observer.observe(scene.current);
  const hide=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hide);
  const pauseToRead=(event:Event)=>{if(event.target instanceof HTMLDetailsElement&&event.target.open)setPlaying(false);};
  const element=root.current;element?.addEventListener('toggle',pauseToRead,true);
  return()=>{media.removeEventListener('change',updateMotion);observer.disconnect();document.removeEventListener('visibilitychange',hide);element?.removeEventListener('toggle',pauseToRead,true);};
 },[]);
 useEffect(()=>{
  if(!playing||!visible||reduced)return;
  let frameId=0,previous=0;
  const tick=(now:number)=>{if(document.hidden){setPlaying(false);return;}if(previous)setProgress(value=>Math.min(4,value+Math.min(60,now-previous)/1100));previous=now;frameId=requestAnimationFrame(tick);};
  frameId=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frameId);
 },[playing,visible,reduced]);
 useEffect(()=>{if(progress>=4)setPlaying(false);},[progress]);
 function inspect(){setOpened(true);setProgress(reduced?4:0);if(!reduced)scene.current?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});setPlaying(!reduced);}
 function scrub(value:number){setPlaying(false);setProgress(value);}
 function choosePacket(id:VerificationPacketId){setPlaying(false);setPacketId(id);setProgress(4);setSelected('backup');}
 function play(){if(playing){setPlaying(false);return;}if(progress>=4)setProgress(0);scene.current?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});setPlaying(true);}
 return <figure ref={root} className={`ve-lab${compact?' ve-compact':''}`} data-study="verification-mechanisms" data-packet={packetId} data-verdict={complete?reading.verdict:'unopened'} data-playing={playing} aria-labelledby={`${uid}-title`}>
  <header><p className="ve-kicker">A promise you can investigate</p><h4 id={`${uid}-title`}>Translated.<br/><em>But deleted?</em></h4><p className="ve-intro">You send a private letter to a translator. Its promise: <strong>“We delete every stored copy of your upload within 24 hours.”</strong></p></header>
  <div className="ve-scene" ref={scene}><VerificationMachine packet={packet} progress={progress} selected={selected} scope={scope} uid={uid}/>{frame.stage===4&&<div className="ve-scene-readings">{STORAGE_LOCATIONS.map(location=>{const observation=copyObservation(packet.records.find(item=>item.location===location),frame.hour);return <div key={location}><span>{locationName(location)}</span><strong>{observation==='present'?'Copy observed':observation==='deletion-entry'?'Deletion entry':'Not covered'}</strong></div>;})}</div>}<p>Fictional letter · fictional service · authored records</p></div>
  {!opened?<button type="button" className="ve-primary ve-open" onClick={inspect}>Open the evidence drawer <span aria-hidden="true">↗</span></button>:<>
   <div className="ve-transport"><div className="ve-play-row">{!reduced&&<button type="button" className="ve-primary" aria-pressed={playing} onClick={play}>{playing?'Pause':progress>=4?'Replay the path':progress>0?'Continue':'Play the path'} <span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button>}<button type="button" onClick={()=>scrub(progress>=4?0:4)}>{progress>=4?'Rewind':'Show the records'} <span aria-hidden="true">{progress>=4?'↶':'→'}</span></button><output htmlFor={`${uid}-time`}>{Math.round(frame.hour)} hours after upload</output></div><label htmlFor={`${uid}-time`} className="ve-scrub-label">Follow the letter <span>Drag back and forth</span></label><input id={`${uid}-time`} aria-label="Follow the letter from upload to evidence inspection" aria-valuetext={`${Math.round(frame.hour)} hours after upload. ${stageText[frame.stage]}`} type="range" min="0" max="4" step=".01" value={progress} onChange={event=>scrub(Number(event.currentTarget.value))}/><div className="ve-time-key" aria-hidden="true"><span>Upload</span><span>Translation</span><span>Copies</span><span>Deadline</span><span>Inspect</span></div></div>
   <div className="ve-narration" role="status" aria-live="polite" aria-atomic="true"><p>{stageText[frame.stage]}</p></div>
   {complete&&<section className="ve-evidence" aria-label="Inspect the fictional storage records">
    <div className="ve-drawer-tabs" role="group" aria-label="Open a storage record">{STORAGE_LOCATIONS.map(location=><button type="button" key={location} aria-pressed={selected===location} aria-controls={`${uid}-record`} onClick={()=>{setPlaying(false);setSelected(location);}}><span aria-hidden="true">▱</span>Open {locationName(location).toLowerCase()}</button>)}</div>
    <div className="ve-record" id={`${uid}-record`} key={`${packetId}-${selected}`}><div className="ve-record-heading"><span>Supplied record packet</span><strong>{locationName(selected)} / {record?.recordId??'no entry'}</strong></div><div className="ve-record-content">{record?<><p className="ve-record-id">{record.letterId} <span>Source upload</span></p><dl><div><dt>Copy created</dt><dd>Hour {record.createdHour}</dd></div>{record.deletedHour!==undefined&&<div><dt>Deletion entry</dt><dd>Hour {record.deletedHour}</dd></div>}{record.presentHour!==undefined&&<div className="ve-record-late"><dt>Copy observed</dt><dd>Hour {record.presentHour} <span>after the deadline</span></dd></div>}</dl><p className="ve-record-note">{record.presentHour!==undefined?'A positive observation of a retained copy, in this authored example.':'A supplied log entry. Its accuracy and the actual deletion would still need scrutiny.'}</p></>:<><p className="ve-no-record">{packetId==='pledge'?'The policy repeats the promise.':'No backup record is supplied.'}</p><p className="ve-record-note">Unknown is not the same as deleted. It is not the same as kept, either.</p></>}</div></div>
    <div className={`ve-verdict ve-verdict-${reading.verdict}`} role="status" aria-live="polite"><span>{scope==='letter'?`Claim: this letter, within ${DELETION_DEADLINE} hours`:`Claim: every upload, within ${DELETION_DEADLINE} hours`}</span><h5>{reading.title}</h5><p>{reading.detail}</p></div>
   </section>}
   <details className="ve-depth ve-compare"><summary>Try a different evidence packet</summary><div><p>Keep the same machine and deadline. Change what an outsider can inspect.</p><fieldset><legend>Evidence supplied</legend><div className="ve-packets">{VERIFICATION_PACKETS.map(item=><button key={item.id} type="button" aria-pressed={packetId===item.id} onClick={()=>choosePacket(item.id)}>{item.label}</button>)}</div></fieldset><p className="ve-packet-description">{packet.description}</p><fieldset><legend>How far does the claim reach?</legend><div className="ve-scope">{(['letter','future'] as const).map(value=><button type="button" key={value} aria-pressed={scope===value} onClick={()=>{setPlaying(false);setScope(value);setProgress(4);}}>{value==='letter'?'This uploaded letter':'Every upload, now and later'}</button>)}</div></fieldset><p className="ve-small-note">The translated output is outside this upload-deletion claim. This toy service declares only an archive and a backup; a real service may have more copies.</p></div></details>
  </>}
  <details className="ve-depth ve-sources"><summary>What comes from the research?</summary><div><p>A 2020 report by researchers from AI labs, universities and policy groups proposes ways to make developers’ claims checkable. It discusses secured access for independent auditors, traceable records, and arguments linking evidence to a precise claim.</p><nav aria-label="Source sections for the evidence exercise"><a href={`${VERIFICATION_PAPER}#S2.SS1`} target="_blank" rel="noreferrer">§2.1 · outside auditing ↗</a><a href={`${VERIFICATION_PAPER}#S3.SS1`} target="_blank" rel="noreferrer">§3.1 · audit trails ↗</a><a href={`${VERIFICATION_PAPER}#Ax1.SS3`} target="_blank" rel="noreferrer">Appendix III · claim, argument, evidence ↗</a><a href={`${VERIFICATION_PAPER}#S1.SS3`} target="_blank" rel="noreferrer">§1.3 · scope and limits ↗</a></nav><p>These are proposals. Verifying a bounded claim is only part of trustworthy development; it does not establish universal safety or worldwide enforcement.</p><p className="ve-small-note">Selected-section reading: executive-summary material, §§1.3, 2.1 and 3.1, and Appendix III through its claims–arguments–evidence explanation. The letter, 24-hour rule, records and comparison logic are authored for this exhibit.</p></div></details>
  <figcaption>This exercise checks what a fictional packet supports. Real scrutiny must also examine missing stores, misleading records, auditor incentives and what actually happened. No deletion guarantee or safety score is produced.</figcaption>
  {compact&&<a className="ve-full-link" href="#/research/verification-mechanisms" {...contextLink}>Open the source and argument{contextInNewTab?' in a new tab':''} →</a>}
 </figure>;
}
