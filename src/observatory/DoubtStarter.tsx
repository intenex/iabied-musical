import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { inspectParcel, type CheckSource } from './doubt-starter-model.ts';
import './doubt-starter.css';

function Lamp({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`}><path d="m-10 0 4-14h12l4 14Zm10 0v13m-7 0h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/></g>;
}

export function DoubtStarter({ embedded = false }: { embedded?: boolean }) {
  const Heading = embedded ? 'h3' : 'h2';
  const [secondSource, setSecondSource] = useState<CheckSource>('packing-slip');
  const [wrongSlip, setWrongSlip] = useState(true);
  const [wrongRecord, setWrongRecord] = useState(false);
  const [sent, setSent] = useState(false);
  const [explored, setExplored] = useState(false);
  const [separateCaught, setSeparateCaught] = useState(false);
  const [run, setRun] = useState(0);
  const [paused, setPaused] = useState(false);
  const [active, setActive] = useState(true);
  const root = useRef<HTMLElement>(null);
  const id = `doubt-${useId().replace(/:/g, '')}`;
  const result = inspectParcel({ secondSource, wrongSlip, wrongRecord });
  useEffect(() => {
    let inView = true;
    const update = () => setActive(inView && !document.hidden);
    const observer = new IntersectionObserver(entries => { inView = entries[0]?.isIntersecting ?? false; update(); });
    if (root.current) observer.observe(root.current);
    document.addEventListener('visibilitychange', update);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', update); };
  }, []);
  const changeSource = (source: CheckSource) => { setSecondSource(source); setSent(false); };
  function send() { setSent(true); setExplored(true); setRun(value => value + 1); if (secondSource === 'order-record' && !result.sent && !result.correct) setSeparateCaught(true); }
  const outcome = !sent ? 'The parcel is waiting. What will two checks do?'
    : result.sent && !result.correct ? 'Both checks pass. The wrong parcel goes out.'
    : !result.sent && !result.correct ? 'Check 2 stops the extra lamps.'
    : !result.sent && result.correct ? 'Check 2 stops a correct parcel.'
    : 'Both checks pass. The right parcel goes out.';
  const explanation = !sent ? 'Each check compares the lamps in the parcel with the number on its record.'
    : result.sent && !result.correct && secondSource === 'packing-slip' ? 'Both compared 3 with the same mistaken 3. Repeating the check did not supply new information.'
    : result.sent && !result.correct ? 'Both records now say 3. A mistake in both defeats these checks, even though they read separate records.'
    : !result.sent && !result.correct ? 'The parcel holds 3; the separate order record says 1. The second check catches what the first missed.'
    : !result.sent && result.correct ? 'The parcel holds the requested 1, but the order record says 3. A safeguard can block useful work too.'
    : 'The parcel and both checks agree with the customer’s request for 1 lamp.';
  return <section ref={root} className="ds-starter" aria-labelledby={`${id}-title`} data-ran={sent} data-motion={active && !paused ? 'running' : 'paused'}>
    <div className="ds-heading"><div><span className="ob-kicker">Try one doubt · about a minute</span><Heading id={`${id}-title`} tabIndex={embedded ? -1 : undefined}>Two checks.<br/>{' '}<em>One blind spot?</em></Heading></div><p>Can layers of safety work?<br/>{' '}Start with a parcel, then ask what carries over to AI.</p></div>
    <div className="ds-desk">
      <div className="ds-facts" aria-label="The facts of this fictional order"><div><span>Customer asked for</span><strong>1 lamp</strong><small>The request stays fixed.</small></div><div className="ds-parcel-fact"><span>Parcel holds</span><strong>{result.packed} {result.packed === 1 ? 'lamp' : 'lamps'}</strong><small>Packed from the packing slip.</small></div><div><span>Packing slip says</span><strong>{result.slip} {result.slip === 1 ? 'lamp' : 'lamps'}</strong><small>{wrongSlip ? 'A mistake in this example.' : 'Matches the request.'}</small></div></div>
      <div className="ds-route-header"><span>{secondSource === 'packing-slip' ? 'Both checks read the same slip' : 'Check 2 reads a separate order record'}</span><button type="button" aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? 'Resume movement' : 'Pause movement'}</button></div>
      <svg className="ds-machine" viewBox="0 0 700 170" aria-hidden="true" focusable="false" data-delivered={sent && result.sent}>
        <defs><linearGradient id={`${id}-metal`} x2="0" y2="1"><stop stopColor="#dfdcd6" stopOpacity=".25"/><stop offset="1" stopColor="#756f61" stopOpacity=".04"/></linearGradient></defs>
        <path d="M35 111H665M35 121H665" stroke="#d1cdc4" strokeOpacity=".14" fill="none"/>
        {Array.from({ length: 24 }, (_, i) => <path key={i} d={`M${46 + i * 26} 112v8`} stroke="#e3ded3" strokeOpacity=".2"/>)}
        <g className="ds-record-wire" stroke="#ccc7bc" fill="none"><path d={secondSource === 'packing-slip' ? 'M350 37v19H275v19M350 56H475v19' : 'M275 37v38M475 37v38'}/><circle cx={secondSource === 'packing-slip' ? 350 : 275} cy="37" r="4"/>{secondSource === 'order-record' && <circle cx="475" cy="37" r="4"/>}</g>
        <g className="ds-paper" transform={`translate(${secondSource === 'packing-slip' ? 329 : 254} 4)`}><path d="M0 0h33l9 9v30H0ZM33 0v9h9"/><path d="M9 13h16M9 21h23M9 29h13"/></g>
        {secondSource === 'order-record' && <g className="ds-paper ds-paper-separate" transform="translate(454 4)"><path d="M0 0h33l9 9v30H0ZM33 0v9h9"/><path d="M9 13h16M9 21h23M9 29h13"/></g>}
        {[275, 475].map((x, i) => <g key={x} className={`ds-check-machine ${sent ? (i === 0 || result.second.pass ? 'is-pass' : 'is-stop') : ''}`} style={{ animationDelay: `${i * 280}ms` }}><path d={`M${x - 43} 109V71q0-12 12-12h62q12 0 12 12v38`} fill={`url(#${id}-metal)`} stroke="currentColor"/><path d={`M${x - 30} 108V76h60v32`} stroke="currentColor" fill="none" opacity=".35"/><circle cx={x} cy="77" r="14" fill="#070b14" stroke="currentColor"/><text x={x} y="82" textAnchor="middle">{sent ? i === 0 || result.second.pass ? '✓' : '×' : `0${i + 1}`}</text><path d={`M${x - 54} 126h108l-7 7h-94Z`} fill="currentColor" opacity=".15"/></g>)}
        <g key={run} className={`ds-box ${sent ? 'is-travelling' : ''}`} style={{ '--ds-travel': result.sent ? '540px' : '365px' } as CSSProperties}><path d="m57 82 27-12 27 12v27l-27 12-27-12Z" fill="#a77c4d" fillOpacity=".18" stroke="#e5c697"/><path d="m57 82 27 13 27-13M84 95v26m-13-45 27 13v10" fill="none" stroke="#e5c697"/><Lamp x={84} y={60}/></g>
        <g className="ds-destination" opacity={sent ? 1 : .4}><path d="M620 71h42v42h-42Z" fill="none" stroke="currentColor"/><path d="M628 84h26m-26 9h26m-26 9h14" stroke="currentColor"/></g>
      </svg>
      <div className="ds-checks"><div><span>Check 1 · packing slip</span><strong>{sent ? `${result.packed} = ${result.slip} · pass` : `Parcel ${result.packed} · slip ${result.slip}`}</strong></div><div data-stopped={sent && !result.second.pass}><span>Check 2 · {secondSource === 'packing-slip' ? 'same packing slip' : 'order record'}</span><strong>{sent ? `${result.packed} ${result.second.pass ? '=' : '≠'} ${result.second.expected} · ${result.second.pass ? 'pass' : 'stop'}` : `Parcel ${result.packed} · record ${result.second.expected}`}</strong></div></div>
      <div className="ds-feedback" role="status" aria-live="polite"><strong>{outcome}</strong><p>{explanation}</p></div>
      <div className="ds-actions">{!sent ? <button type="button" className="ds-primary" onClick={send}>{explored ? 'Send this parcel again' : 'Send the parcel'} <span aria-hidden="true">→</span></button> : secondSource === 'packing-slip' ? <button type="button" className="ds-primary" onClick={() => changeSource('order-record')}>Give check 2 a separate record <span aria-hidden="true">→</span></button> : <button type="button" className="ds-primary" onClick={() => { setWrongRecord(value => !value); setSent(false); }}>{wrongRecord ? 'Restore the order record' : 'Make the order record say 3'} <span aria-hidden="true">→</span></button>}
        <span>A made-up example · exact comparisons · no AI is running</span></div>
    </div>
    {explored && <div className="ds-depth"><details><summary>Try other mistakes &amp; inspect the rules</summary><div className="ds-sandbox"><fieldset><legend>What does check 2 read?</legend>{(['packing-slip', 'order-record'] as CheckSource[]).map(source => <label key={source}><input type="radio" name={`${id}-source`} checked={secondSource === source} onChange={() => changeSource(source)}/>{source === 'packing-slip' ? 'The same packing slip' : 'A separate order record'}</label>)}</fieldset><fieldset><legend>Change the records</legend><label><input type="checkbox" checked={wrongSlip} onChange={event => { setWrongSlip(event.target.checked); setSent(false); }}/>Packing slip mistakenly says 3</label><label><input type="checkbox" checked={wrongRecord} onChange={event => { setWrongRecord(event.target.checked); setSent(false); }}/>Order record mistakenly says 3</label></fieldset><p>Visible rules: the packer follows the slip. Check 1 compares the parcel with the slip. Check 2 compares it with the selected record. Both must pass to send it. Records otherwise say 1. We chose these mistakes; they have no measured frequency.</p><p>The customer’s request always stays 1. Try a correct slip with a mistaken order record: the extra check can stop a correct parcel.</p><button type="button" onClick={() => { setSecondSource('packing-slip'); setWrongSlip(true); setWrongRecord(false); setSent(false); setExplored(false); setSeparateCaught(false); requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>('.ds-primary')?.focus()); }}>Reset the example</button></div></details>
      <details><summary>What does this have to do with AI?</summary><div className="ds-transfer"><p>Two AI reviewers may miss the same issue if they rely on the same misleading evidence or share a weakness. A check with another source of evidence can help. Counting reviewers alone tells us too little.</p><p>{separateCaught ? 'You have seen a separate record catch a mistake. ' : ''}This example does not show that real AI checks are independent, or that an attacker can defeat them. Real defenses need tests against capable attacks, useful-work costs, and mistakes the designer did not anticipate.</p><p>In a coding testbed, <a href="https://arxiv.org/abs/2312.06942" target="_blank" rel="noreferrer">AI Control</a> tested monitoring and editing protocols against deliberate backdoors and found improvements over simple baselines. Its results concern tested attacks and trusted components; they do not certify arbitrary stronger systems.</p><div className="ds-next">{!embedded && <a href="#/objections/layered-control">Read the strongest case &amp; reply →</a>}<a href="#/research/ai-control">Open the actual experiment →</a><a href="#/court">Choose evidence to examine in court →</a></div></div></details></div>}
  </section>;
}
