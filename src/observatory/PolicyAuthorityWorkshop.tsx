import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import {
  DEFAULT_POLICY_POWERS, EVIDENCE_LABELS, POLICY_CASES, RESPONSE_LABELS, STAGE_LABELS,
  advancePolicyStage, choosePolicyResponse, freshPolicyRun, policyNarration, policyReceipt, policyState,
  type FacilityCase, type PolicyPowers, type PolicyReceipt, type PolicyRun,
} from './policy-authority-model.ts';
import './policy-authority.css';

function Person({ x, y, color = '#b5c8eb', inspector = false }: { x: number; y: number; color?: string; inspector?: boolean }) {
  return <g transform={`translate(${x} ${y})`} fill="none" stroke="#151a23" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M-8 16-10 39M8 16l9 23M-5 38h-9M18 38h5"/><path d="M-10 1q10-9 20 0l4 22h-28Z" fill={color}/>
    <path d="m-11 5-12 14 9 5M12 5l10 12 10-6"/><circle cy="-13" r="11" fill="#f4d7b6"/>
    <path d="M-11-16q3-14 17-6l5 7" fill="#181d27"/><path d="M3-12h1M-5-12h1"/>
    {inspector && <><path d="M-10-14h8v5h-8ZM2-14h8v5H2ZM-2-12h4" strokeWidth="1.5"/><path d="m-3 4 3 6 3-6"/></>}
  </g>;
}
function Folder({ confidential = false, error = false }: { confidential?: boolean; error?: boolean }) {
  return <g stroke="#1b2029" strokeWidth="1.8" strokeLinejoin="round"><path d="M-15-10h11l4 4h16v25h-31Z" fill={error ? '#b8c3c6' : '#efd18e'}/><path d="M-15-3h31v22h-31Z" fill={error ? '#d0d9dc' : '#f9e7af'}/>{confidential ? <g fill="none"><rect x="-4" y="6" width="9" height="8" rx="1"/><path d="M-2 6V3a2.5 2.5 0 0 1 5 0v3"/></g> : <path d={error ? 'm-6 3 12 10M6 3-6 13' : 'M-8 5H8M-8 10H3'} fill="none"/>}</g>;
}
function KeyObject({ release = false }: { release?: boolean }) {
  return <g fill="none" stroke={release ? '#9affcf' : '#f9c27e'} strokeWidth="3" strokeLinecap="round"><circle cx="-8" r="6"/><path d="M-2 0H17M10 0v6M16 0v4"/></g>;
}
function Server({ x, y, held, faint = false }: { x: number; y: number; held: boolean; faint?: boolean }) {
  return <g transform={`translate(${x} ${y})`} opacity={faint ? .42 : 1}><path d="m0 0 12-6 39 7-12 7Z" fill="#5d6980" stroke="#161a24"/><path d="M0 0h39v66H0Z" fill="#181d27" stroke="#979fb0"/><path d="m39 0 12-6v66l-12 6Z" fill="#10141d" stroke="#161a24"/>{[0, 1, 2].map(n => <g key={n} transform={`translate(5 ${6 + n * 19})`}><rect width="29" height="15" rx="2" fill="#364259"/><path d="M4 4h12M4 8h9" stroke="#9aadb3"/><circle cx="23" cy="7" r="2.3" fill={held ? '#ed8c78' : '#bacff6'} className={held ? '' : 'pa-server-light'}/></g>)}</g>;
}
function City({ x, y, stopped }: { x: number; y: number; stopped: boolean }) {
  return <g transform={`translate(${x} ${y})`} stroke="#181d27" strokeWidth="2" strokeLinejoin="round"><path d="M-42 26V-9l17-13 17 13v35M-8 26v-47h25v47M17 26V-8l18-8v42" fill="#f0dba7"/><path d="M-42-8h34M-31 26V12h11v14M-1-12h9M-1-3h9M-1 6h9M24-3h5M24 7h5" fill="none"/><path d="M-49 27h92" strokeWidth="4"/><path d="M-38-31q7-12 17 0t17 0" fill="none" stroke={stopped ? '#d88475' : '#b5c8eb'} strokeWidth="4"/><circle cx="28" cy="-31" r="12" fill={stopped ? '#d88475' : '#b5c8eb'}/><path d={stopped ? 'm23-36 10 10m0-10-10 10' : 'm22-31 5 5 8-11'} fill="none"/></g>;
}
/** The compact composition moves actors, rather than shrinking the desktop map.
 * Keys operate gates; folders travel only along granted evidence paths; service
 * packets stop when the selected authority closes their actual gate. */
function FacilityScene({ run, replay, paused, reduced, onPause }: { run: PolicyRun; replay: number; paused: boolean; reduced: boolean; onPause: () => void }) {
  const s = policyState(run), id = useId().replace(/:/g, '');
  function drawing(compact: boolean) {
    const w = compact ? 360 : 900, h = compact ? 354 : 420;
    const fx = compact ? 12 : 34, fy = compact ? 70 : 78, fw = compact ? 168 : 366, fh = compact ? 168 : 222;
    const dx = compact ? 282 : 600, dy = compact ? 96 : 159;
    const gx = fx + fw - 9, gy = fy + fh * .36;
    const cityX = compact ? 103 : 575, cityY = compact ? 302 : 360;
    const ox = compact ? 285 : 810, oy = compact ? 232 : 184;
    const scale = compact ? .67 : 1;
    const localFlag = !s.outside;
    const keyX = s.outside && run.powers.response === 'job' ? compact ? 218 : 720 : gx;
    const keyY = s.outside ? run.powers.response === 'facility' ? fy + fh * .84 - 15 : compact ? 162 : 152 : gy - 15;
    const routeStyle = (x: number, y: number) => ({ '--pa-dx': `${x}px`, '--pa-dy': `${y}px` } as CSSProperties);
    const prefix = `${id}-${compact ? 'p' : 'd'}`;
    return <svg key={`${prefix}-${replay}`} className={compact ? 'pa-scene-phone' : 'pa-scene-wide'} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" data-job-held={s.jobHeld} data-useful-held={s.usefulHeld} data-stage={run.stage}>
      <defs><pattern id={`${prefix}-grid`} width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0v25" fill="none" stroke="#9da4b31a"/></pattern><linearGradient id={`${prefix}-roof`} x2="1" y2="1"><stop stopColor="#4d596e"/><stop offset="1" stopColor="#1b2029"/></linearGradient></defs>
      <rect width={w} height={h} fill={`url(#${prefix}-grid)`}/>
      {/* The provider's facility is a recognizable cutaway with two real lanes. */}
      <g className="pa-facility"><path d={`M${fx} ${fy}l${fw / 2}-${compact ? 29 : 43} ${fw / 2} ${compact ? 29 : 43}Z`} fill={`url(#${prefix}-roof)`} stroke="#afb7c5"/>
        <rect x={fx} y={fy} width={fw} height={fh} rx="3" fill="#d4dbcc" stroke="#6d778c" strokeWidth="2"/>
        <rect x={fx + 8} y={fy + 12} width={fw - 16} height={fh * .52} fill="#b8c9c3"/><path d={`M${fx} ${fy + fh * .61}h${fw}`} stroke="#161b25" strokeWidth="6"/>
        <path d={`M${fx + 6} ${fy + fh}h${fw - 12}`} stroke="#5e687c" strokeWidth="7"/>
        {[0, 1, 2].map(n => <g key={n} transform={`translate(${fx + (compact ? 13 : 35) + n * (compact ? 49 : 100)} ${fy + 24}) scale(${scale})`}><Server x={0} y={0} held={s.jobHeld}/></g>)}
        <path d={`M${fx + 16} ${fy + fh * .53}h${fw - 38}`} stroke={s.jobHeld ? '#bd695a' : '#657592'} strokeWidth="3"/>
        {localFlag && <><g transform={`translate(${fx + 30} ${fy + fh * .53 - 5})`}><g className={`pa-job-packet ${s.jobHeld ? 'pa-packet-stopped' : ''}`} style={routeStyle(fw - 74, 0)}><rect width="15" height="11" rx="2" fill={s.jobHeld ? '#e99c83' : '#5e7297'} stroke="#1a1f29"/></g></g><circle cx={fx + fw - 27} cy={fy + 23} r="13" fill={s.signal ? '#edbd70' : '#7b8699'} stroke="#181d27" strokeWidth="2"/>{s.signal && <path d={`M${fx + fw - 27} ${fy + 16}v8m0 4v1`} stroke="#181d27" strokeWidth="2.5"/>}</>}
        {/* Useful work has a separate machine and conveyor. */}
        <g transform={`translate(${fx + 21} ${fy + fh * .73}) scale(${compact ? .7 : 1})`}><rect width="54" height="32" rx="3" fill="#414f6b" stroke="#191e27" strokeWidth="2"/><path d="m7 23 10-8 8 4 10-11 12 3" fill="none" stroke={s.usefulHeld ? '#e99882' : '#bdd3fb'} strokeWidth="3"/><path d="M-5 36h66" stroke="#191e27" strokeWidth="4"/></g>
        <path d={`M${fx + (compact ? 70 : 100)} ${fy + fh * .84}H${fx + fw - 13}`} stroke="#8693ac" strokeWidth="5" strokeDasharray="4 3"/>
        <g transform={`translate(${fx + (compact ? 72 : 104)} ${fy + fh * .84 - 8})`}><g className={`pa-service-packet ${s.usefulHeld ? 'pa-packet-stopped' : ''}`} style={routeStyle(compact ? 55 : 190, 0)}><rect width="18" height="13" fill="#f1dba6" stroke="#374154"/><path d="m0 0 9 7 9-7" stroke="#374154" fill="none"/></g></g>
        <g transform={`translate(${fx + fw - (compact ? 39 : 72)} ${fy + fh * .73}) scale(${compact ? .6 : .8})`}><Person x={0} y={0} color="#e4ac75"/></g>
      </g>
      {/* One gate per lane. A broad key closes both, not just the suspected job. */}
      {[{ held: s.jobHeld, y: gy, relevant: localFlag }, { held: s.usefulHeld, y: fy + fh * .84, relevant: true }].map((gate, n) => <g key={n} transform={`translate(${gx} ${gate.y})`} opacity={gate.relevant ? 1 : .2} className={gate.held ? 'pa-gate pa-gate-closed' : 'pa-gate'}><rect x="-5" y="-6" width="10" height="29" rx="2" fill="#354158" stroke="#181c26"/><g className="pa-gate-arm"><rect x="-3" y="-5" width={compact ? 31 : 42} height="7" rx="2" fill={gate.held ? '#ed9a85' : '#a6dbc2'} stroke="#191e28"/><path d="m7-5 5 7m6-7 5 7" stroke="#191e28"/></g><circle r="4" fill="#efd395" stroke="#191e28"/></g>)}
      {/* Reviewer and confidential inspection room. */}
      <g transform={`translate(${dx} ${dy})`}><path d="M-61-45h121v96H-61Z" fill="#181c26" stroke="#8290a9"/><path d="M-54-37H54v62H-54Z" fill="#333e52"/><path d="M-48 7h95v16h-95Z" fill="#e5d6ad" stroke="#181d27" strokeWidth="2"/><path d="M-38 24v22M39 24v22" stroke="#8996af" strokeWidth="4"/><Person x={10} y={-13} color="#eae5d9" inspector/><rect x="-40" y="-14" width="23" height="20" rx="2" fill="#a1abbf" stroke="#181d27" strokeWidth="2"/><path d="M-35-8h13m-13 5h8" stroke="#1e232d"/>
        {run.stage >= 2 && !s.outside && <g transform="translate(-27 0) scale(.7)"><Folder confidential={s.confidentialSeen}/></g>}
        {run.stage >= 3 && <g className="pa-review-marker" data-finding-resolved={s.checked || s.successfulAppeal} transform="translate(44 -36)"><circle r="10" fill={s.checked || s.successfulAppeal ? '#9ed8ba' : '#e0c17f'}/><path d={s.checked || s.successfulAppeal ? 'm-5 0 4 4 7-9' : 'M-3-3q5-6 7 0 0 3-4 4m0 3v1'} fill="none" stroke="#1e232c" strokeWidth="2"/></g>}
      </g>
      {/* The jurisdiction line is an actual dead end for the evidence folder. */}
      <path d={compact ? 'M218 163h131' : 'M727 36v336'} stroke="#c7b79b" strokeWidth="1.5" strokeDasharray="5 6"/>
      <g transform={`translate(${ox} ${oy})`}><path d="m-46 7 46-31 46 31v61h-92Z" fill="#1a1f28" stroke="#707a8d"/><g transform="translate(-24 13) scale(.7)"><Server x={0} y={0} held={false} faint/></g><path d="M-37 56 37-6M-37 32 13-16M-16 66 39 11" stroke="#829593" strokeOpacity=".35" strokeWidth="7"/>{s.outside && <g transform="translate(0 27)"><circle r="17" fill="#161a24" stroke="#d4bc8e"/><path d="M-5-5q7-8 11 0 1 6-6 8m0 5v1" stroke="#f1d49b" strokeWidth="3" fill="none"/></g>}</g>
      <City x={cityX} y={cityY} stopped={s.usefulHeld}/>
      <path d={compact ? `M${fx + fw - 8} ${fy + fh - 8}v32H143` : `M${fx + fw - 7} ${fy + fh - 14}h53v73h76`} fill="none" stroke="#66738b" strokeWidth="2"/>
      <g transform={`translate(${compact ? 170 : 405} ${compact ? 263 : 288})`}><g className={`pa-forecast-delivery ${s.usefulHeld ? 'pa-packet-stopped' : ''}`} style={routeStyle(compact ? -25 : 110, compact ? 0 : 73)}><rect width="19" height="15" fill="#e9d6a0" stroke="#333e53"/><path d="m0 0 10 8 9-8" stroke="#333e53" fill="none"/></g></g>
      {/* Evidence travels from the records shelf, or stops short at the border. */}
      {run.stage >= 1 && <path d={compact ? `M${fx + fw - 26} ${fy + 23}H208V${dy}h17` : `M${fx + fw - 26} ${fy + 23}H464V${dy - 20}h74`} fill="none" stroke="#edbd70" strokeDasharray="4 5" strokeWidth="2" className="pa-signal-trace"/>}
      {run.stage === 2 && <g transform={`translate(${s.outside ? compact ? 283 : 776 : fx + fw - 23} ${s.outside ? compact ? 183 : 152 : fy + 23})`}><g className="pa-evidence-courier" style={routeStyle(s.outside ? compact ? -40 : -50 : dx - (fx + fw - 23) - 28, s.outside ? compact ? -20 : 0 : dy - (fy + 23))}><Folder error={s.outside} confidential={run.powers.evidence === 'confidential' && !s.outside}/></g></g>}
      {run.stage >= 2 && s.confidentialSeen && <g transform={`translate(${fx + fw * .55} ${fy + fh * .58}) scale(${compact ? .8 : 1})`} className="pa-inspector-arrival"><Person x={0} y={0} color="#eae5d9" inspector/><circle cx="31" cy="-10" r="9" fill="#dce8d7" stroke="#212630" strokeWidth="2"/><path d="m37-3 8 8" stroke="#212630" strokeWidth="4"/></g>}
      {run.stage >= 1 && run.responseChosen && run.powers.response !== 'observe' && <g transform={`translate(${dx - 30} ${dy + 30})`}><g key={`${s.corrected ? 'release' : 'order'}-${run.powers.response}`} className={s.corrected ? 'pa-release-key' : 'pa-order-key'} style={routeStyle(keyX - dx + 30, keyY - dy - 30)}><KeyObject release={s.corrected}/></g></g>}
      {run.stage === 5 && <g transform={`translate(${compact ? 187 : 660} ${compact ? 290 : 317})`}><Person x={0} y={0} color="#e8b27b"/><g transform="translate(30 11)"><Folder error={!run.powers.appeal}/></g><path d={run.powers.appeal ? 'M-10-33q-7-23 12-28h13m-6-6 6 6-6 6' : 'M-20-37h43v-9h-43ZM-5-60v14m13-14v14'} fill="none" stroke={run.powers.appeal ? '#c2d2ef' : '#e69a85'} strokeWidth="3"/></g>}
      {s.lostTime && <g transform={`translate(${compact ? 26 : 40} ${compact ? 287 : 358})`}><circle r="18" fill="#1c202a" stroke="#e0ac88" strokeWidth="2"/><path d="M0-11V0l8 6" stroke="#e8bd92" strokeWidth="2" fill="none"/><path d="M-12 21h24" stroke="#e0ac88" strokeWidth="2"/></g>}
      {/* A few labels identify actors; explanations stay in full-size HTML. */}
      <g className="pa-scene-labels" fill="#d7e4db"><text x={fx + 4} y={fy - (compact ? 36 : 50)}>Local provider</text><text x={dx - 58} y={dy - 53}>Review desk</text><text x={ox - 45} y={oy + (compact ? 81 : 88)}>Beyond reach</text><text x={cityX - 46} y={cityY + (compact ? 34 : 45)}>Forecast users</text></g>
      {s.outside && <text className="pa-border-label" x={compact ? 218 : 736} y={compact ? 157 : 31} fill="#d4bd96">JURISDICTION</text>}
    </svg>;
  }
  return <figure className="pa-scene" aria-label={`${STAGE_LABELS[run.stage]}. ${s.job}. ${s.useful}. ${s.finding}. ${s.lostTime ? 'An interruption has occurred; lost time remains.' : ''}`}>
    <div className="pa-scene-topline"><span>One fictional facility case</span><div><b>{run.stage === 0 ? 'READY' : STAGE_LABELS[run.stage].toUpperCase()}</b><button type="button" className="pa-motion-toggle" disabled={reduced} aria-pressed={paused} onClick={onPause}>{reduced ? 'Reduced motion' : paused ? 'Resume motion ▷' : 'Pause motion Ⅱ'}</button></div></div>
    {drawing(false)}{drawing(true)}
    <figcaption className="pa-scene-key"><span><i className="pa-symbol pa-symbol-job"/>{s.job}</span><span><i className="pa-symbol pa-symbol-service"/>{s.useful}</span>{s.lostTime && <span className="pa-loss-mark">◷ Interruption remains on record</span>}</figcaption>
  </figure>;
}

function Receipt({ receipt, label }: { receipt: PolicyReceipt; label: string }) {
  return <article className="pa-comparison-receipt"><span className="pa-eyebrow">{label}</span><h4>{POLICY_CASES[receipt.caseId].label}</h4><p className="pa-receipt-terms">{EVIDENCE_LABELS[receipt.powers.evidence]} · {RESPONSE_LABELS[receipt.powers.response]} · {receipt.powers.appeal ? 'Appeal available' : 'No independent appeal'}</p><dl>{receipt.rows.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl></article>;
}

export function PolicyAuthorityWorkshop() {
  const [opened, setOpened] = useState(false);
  const [run, setRun] = useState<PolicyRun>(() => freshPolicyRun('false-alarm', DEFAULT_POLICY_POWERS));
  const [caseDraft, setCaseDraft] = useState<FacilityCase>('false-alarm');
  const [powersDraft, setPowersDraft] = useState<PolicyPowers>({ ...DEFAULT_POLICY_POWERS });
  const [replay, setReplay] = useState(0);
  const [saved, setSaved] = useState<PolicyReceipt | null>(null);
  const [note, setNote] = useState('');
  const [paused, setPaused] = useState(false), [onscreen, setOnscreen] = useState(true), [hidden, setHidden] = useState(false);
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const sceneRef = useRef<HTMLDivElement>(null), resultRef = useRef<HTMLDivElement>(null), controlsRef = useRef<HTMLDetailsElement>(null);
  const uid = useId();
  const s = policyState(run), narration = policyNarration(run);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(preference.matches);
    preference.addEventListener('change', change);
    return () => preference.removeEventListener('change', change);
  }, []);
  useEffect(() => {
    if (!opened || !sceneRef.current) return;
    const observer = new IntersectionObserver(entries => setOnscreen(entries[0]?.isIntersecting ?? false), { threshold: .02 });
    observer.observe(sceneRef.current.querySelector('.pa-scene') ?? sceneRef.current);
    const visibility = () => setHidden(document.hidden);
    visibility();
    document.addEventListener('visibilitychange', visibility);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', visibility); };
  }, [opened]);
  function present() {
    requestAnimationFrame(() => {
      if (sceneRef.current?.querySelector<HTMLButtonElement>('.pa-next')?.disabled) sceneRef.current.querySelector<HTMLElement>('.pa-power-choice h3')?.focus({ preventScroll: true });
      else resultRef.current?.focus({ preventScroll: true });
      const rect = sceneRef.current?.getBoundingClientRect();
      if (rect && (rect.top < 65 || rect.bottom > window.innerHeight)) sceneRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }
  function step() { setRun(old => old.stage === 1 && !old.responseChosen ? old : old.stage === 5 ? freshPolicyRun(old.caseId, old.powers) : { ...old, stage: advancePolicyStage(old.stage) }); present(); }
  function chooseResponse(response: PolicyPowers['response']) { setRun(old => choosePolicyResponse(old, response)); setPowersDraft(old => ({ ...old, response })); }
  function applyConditions() { setRun(freshPolicyRun(caseDraft, powersDraft)); setReplay(old => old + 1); if (controlsRef.current) controlsRef.current.open = false; present(); }
  function compare() { setSaved(policyReceipt(run)); if (controlsRef.current) { controlsRef.current.open = true; controlsRef.current.scrollIntoView({ block: 'start', behavior: 'instant' }); controlsRef.current.querySelector('select')?.focus({ preventScroll: true }); } }
  return <details className="pa-entry" onToggle={event => setOpened(event.currentTarget.open)}>
    <summary><span className="pa-entry-icon" aria-hidden="true">⌁</span><span><small>Optional · A different question from the incentive game</small><strong>Who gets the key when an alarm goes off?</strong><span>Operate an inspection desk: uncertain evidence, stop powers, mistakes and appeal.</span></span><b aria-hidden="true">＋</b></summary>
    {opened && <section className="pa-workshop" aria-labelledby={`${uid}-title`}>
      <header className="pa-intro"><div><span className="pa-eyebrow">The inspection desk · authored policy explainer</span><h2 id={`${uid}-title`}>An alarm is not<br/><em>a verdict.</em></h2></div><div><p>Take one concern through an oversight process. See what changes when an institution can inspect, pause work, or hear a challenge.</p><p className="pa-boundary">Fictional cases and rules, drawn from research proposals. No safety threshold, current law, measured effect, or policy winner is implied.</p></div></header>
      <div className="pa-case-strip"><span>Your case</span><strong>{POLICY_CASES[run.caseId].label}</strong><p>{POLICY_CASES[run.caseId].setup}</p></div>
      <p className="pa-rule-note"><strong>The invented rule:</strong> large AI training needs a review receipt. A signal starts an inquiry. The desk can issue only the powers you grant; the provider operates the gate.</p>
      <div className="pa-workbench" ref={sceneRef} data-motion-paused={paused || !onscreen || hidden} data-proposed-response={run.powers.response}>
        <ol className="pa-stages" aria-label="Signal-to-authority sequence">{STAGE_LABELS.map((label, index) => <li key={label} aria-current={index === run.stage ? 'step' : undefined} data-reached={index <= run.stage}><span>{index + 1}</span><b>{label}</b></li>)}</ol>
        {run.stage === 1 && <div className="pa-power-choice"><div><span className="pa-eyebrow">Your decision · before the evidence is settled</span><h3 tabIndex={-1}>What may the desk stop?</h3><p>Choose an order. Watch the gates; revise it here if you change your mind.</p></div><div className="pa-power-buttons">{([{ value: 'observe', label: 'Keep both jobs running', short: 'Keep running', note: 'No stop authority' }, { value: 'job', label: 'Hold the flagged job', short: 'Hold flagged job', note: 'Job-specific authority' }, { value: 'facility', label: 'Pause the whole facility', short: 'Pause all local work', note: 'Broad stop authority' }] as const).map(choice => <button key={choice.value} type="button" aria-pressed={run.responseChosen && run.powers.response === choice.value} aria-label={choice.label} onClick={() => chooseResponse(choice.value)}><span>{choice.short}</span><small>{choice.note}</small></button>)}</div></div>}
        <div className="pa-play-grid"><FacilityScene run={run} replay={replay} paused={paused} reduced={reduced} onPause={() => setPaused(old => !old)}/><div className="pa-action-rail">
          <div className="pa-result" ref={resultRef} tabIndex={-1} role="status" aria-live="polite" aria-atomic="true"><span className="pa-eyebrow">{narration.actor}</span><h3>{narration.title}</h3><p>{narration.result}</p></div>
          <button type="button" className="pa-next" disabled={run.stage === 1 && !run.responseChosen} onClick={step}><span>{run.stage === 1 && !run.responseChosen ? 'Choose an order above to continue' : narration.next}</span><b aria-hidden="true">{run.stage === 5 ? '↶' : '→'}</b></button>
          {run.stage > 0 && <button type="button" className="pa-replay" onClick={() => setReplay(old => old + 1)}>Replay this visual step <span aria-hidden="true">↻</span></button>}
        </div></div>
        <div className="pa-current-powers"><span><b>Evidence access</b>{EVIDENCE_LABELS[run.powers.evidence]}</span><span><b>Stop authority</b>{run.responseChosen ? RESPONSE_LABELS[run.powers.response] : 'Not yet granted'}</span><span><b>CHALLENGE</b>{run.powers.appeal ? 'Independent appeal' : 'No independent appeal'}</span></div>
      </div>
      <details className="pa-depth pa-conditions" ref={controlsRef}><summary><span><small>Optional counterfactual</small>Change the case or the desk’s powers</span><b aria-hidden="true">＋</b></summary><div className="pa-depth-body">
        <p>Run the same signal with different powers. These are separate choices; no package earns points. Changing conditions starts a new sequence and keeps your comparison below.</p>
        <div className="pa-control-grid"><label>Case<select aria-label="Case" value={caseDraft} onChange={e => setCaseDraft(e.target.value as FacilityCase)}>{Object.entries(POLICY_CASES).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}</select></label>
          <label>Who can check the claim?<select aria-label="Who can check the claim?" value={powersDraft.evidence} onChange={e => setPowersDraft({ ...powersDraft, evidence: e.target.value as PolicyPowers['evidence'] })}>{Object.entries(EVIDENCE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><small>Records show activity and a declaration. Inspection adds confidential access for a separate checker, not general access for the desk.</small></label>
          <label>What may happen before the finding?<select aria-label="What may happen before the finding?" value={powersDraft.response} onChange={e => setPowersDraft({ ...powersDraft, response: e.target.value as PolicyPowers['response'] })}>{Object.entries(RESPONSE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><small>The stop power is assumed to have been granted by this fictional rule. A detector cannot grant it.</small></label>
          <label>Can the operator challenge it?<select aria-label="Can the operator challenge it?" value={powersDraft.appeal ? 'yes' : 'no'} onChange={e => setPowersDraft({ ...powersDraft, appeal: e.target.value === 'yes' })}><option value="yes">Independent appeal and corrective order</option><option value="no">No independent appeal</option></select><small>An appeal reviewer can check new confidential counterevidence and narrow or withdraw a local order. This access exists only on appeal.</small></label>
        </div><button type="button" className="pa-secondary" onClick={applyConditions}>Run these conditions <span aria-hidden="true">→</span></button>
      </div></details>
      {run.stage === 5 && <div className="pa-finish"><p><strong>{s.finding}.</strong> Compare what was checked, who could act, and who bore the costs.</p><button type="button" className="pa-secondary" onClick={compare}>{saved ? 'Replace saved comparison' : 'Keep this result to compare'} <span aria-hidden="true">↔</span></button></div>}
      {(saved || run.stage === 5) && <details className="pa-depth pa-receipts" open><summary><span><small>Your comparison · no score</small>What did these powers actually change?</span><b aria-hidden="true">＋</b></summary><div className="pa-depth-body"><div className={`pa-receipt-grid ${saved && run.stage === 5 ? 'pa-two-receipts' : ''}`}>{saved && <Receipt receipt={saved} label="Saved conditions"/>}{run.stage === 5 && <Receipt receipt={policyReceipt(run)} label="Just operated"/>}</div><label className="pa-reflection" htmlFor={`${uid}-reflection`}>Which power would you keep, narrow, or refuse? Why?</label><textarea id={`${uid}-reflection`} value={note} onChange={e => setNote(e.target.value)} placeholder="Name the evidence you would require, the useful work affected, and the remedy you would retain." rows={3}/><p className="pa-local-note">This comparison and note stay only in this open room. They are not sent or saved; leaving the room clears them.</p></div></details>}
      <details className="pa-depth pa-sources"><summary><span><small>Optional depth · where this comes from</small>Research proposals, book passages and model limits</span><b aria-hidden="true">＋</b></summary><div className="pa-depth-body pa-source-grid"><div><h3>Proposals, not demonstrated success</h3><p><a href="https://arxiv.org/html/2403.08501v2#S2.SS2" target="_blank" rel="noreferrer">Governing Through the Cloud (2024), §§2.2.2–2.2.4</a> separates records, verification and enforcement. <a href="https://arxiv.org/html/2403.08501v2#S3.SS3.SSS2" target="_blank" rel="noreferrer">§3.3.2</a> raises false-positive costs; <a href="https://arxiv.org/html/2403.08501v2#S4.SS1.SSS3" target="_blank" rel="noreferrer">§4.1.3</a> discusses appeal and corrective action.</p><p><a href="https://arxiv.org/html/2402.08797v1#S5" target="_blank" rel="noreferrer">Computing Power and the Governance of AI (2024), §5</a> discusses privacy, concentrated power, evasion and economic costs, with proposed safeguards. These papers do not establish global treaty effectiveness.</p></div><div><h3>The book’s policy argument</h3><p>Chapter 13, pp.213–217: acknowledged limits of policy expertise; multinational compute observation; uncertain thresholds; capability restrictions; nonparticipation and coercion. Footnotes iii/vi, p.221: do not quietly expand the stated purpose of restrictions.</p><p>Chapter 14, pp.228, 230, 233: preserve a later option to brake; continued use of existing tools; caution against violence and destruction. <a href="#/objections/plural-policies">Compare other policy packages →</a></p></div><div><h3>What the scene assumes</h3><p>The cases, actors, rule, manifest corrections, confidentiality, review competence, and gate operation are invented to expose mechanisms. A review receipt is not a proof of safety. No real error rate, delay, catastrophe reduction, benefit estimate, or optimal policy is calculated.</p><p>Neither independent review nor narrow powers prevent capture, leaks, evasion or abuse automatically. The uninspected facility stays behind the border in every package.</p><a href="#/research/verification-mechanisms">Broader verification evidence →</a></div></div></details>
      <div className="pa-return"><a href="/">Return to the musical <span aria-hidden="true">↗</span></a><span>The workshop is an optional companion to the story.</span></div>
    </section>}
  </details>;
}
