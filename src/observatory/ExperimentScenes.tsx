import { useEffect, useId, useState } from 'react';
import { GARDEN_PLANS, type GardenPlan, type Plot, type DeploymentResult, type DeploymentSettings } from './experiment-model.ts';
import './experiment-scenes.css';

const plotNames: Record<Plot, string> = { native: 'Native habitat', bloom: 'Living flowers', paper: 'Paper flowers', path: 'Accessible path', water: 'Water habitat' };
const types: Plot[] = ['native', 'bloom', 'paper', 'path', 'water'];
function tiles(plan: GardenPlan) {
  const ordered = types.flatMap(type => Array.from({ length: plan.plots[type] }, () => type));
  return Array.from({ length: 24 }, (_, i) => ordered[(i * 7) % 24]);
}
function Plant({ type, lens }: { type: Plot; lens: string }) {
  const faded = lens === 'camera' && type !== 'bloom' && type !== 'paper' && type !== 'native';
  if (type === 'water') return <g opacity={faded ? .2 : 1}><path d="M-25 0 0-14 25 0 0 14Z" fill="#367b8d"/><path d="m-15-1 10 5 10-5 10 5M-4-8 10-2" stroke="#9ce7e8" fill="none" opacity=".7"/></g>;
  if (type === 'path') return <g opacity={faded ? .2 : 1}><path d="M-31 0 0-18 31 0 0 18Z" fill="#7a7464"/>{[-12, 0, 12].map(x => <path key={x} d={`M${x - 8} -6l10 6-10 6`} stroke="#c8bfa3" fill="none"/>)}</g>;
  if (type === 'native') return <g>{[-14, 5, 18].map((x, i) => <g key={x} transform={`translate(${x} ${i % 2 ? 8 : -1})`}><path d="M0 3v-36" stroke="#96cfa3"/><path d="M0-4C-24-7-16-23-16-23S0-21 0-4M0-17C20-20 16-33 16-33S0-32 0-17" fill="#61a279" stroke="#9cd5a4" strokeWidth=".7"/><circle cx="0" cy="-36" r="3" fill="#d6c48e"/></g>)}</g>;
  return <g>{[-16, 0, 16].map((x, i) => <g key={x} transform={`translate(${x} ${i % 2 ? 7 : 0})`}><path d="M0 2v-30" stroke={type === 'paper' ? '#bfa38d' : '#8dac6d'}/>{type === 'paper' ? <><path d="m0-42 7 8 10 4-10 5-7 10-6-10-10-5 10-4Z" fill={lens === 'living' ? '#967998' : '#e9c1a8'} stroke="#f2d6ba" strokeWidth=".7"/><path d="m-12-33 23 6M0-40v22" stroke="#765e73" strokeDasharray="2 2"/></> : <><g fill="#e6b771" stroke="#f5d39d" strokeWidth=".6">{[0, 72, 144, 216, 288].map(a => <ellipse key={a} cx="0" cy="-35" rx="4" ry="7" transform={`rotate(${a} 0 -28)`}/>)}</g><circle cy="-28" r="3.5" fill="#71593a"/></>}</g>)}</g>;
}
export function GardenScene({ plan }: { plan: GardenPlan }) {
  const [lens, setLens] = useState('living');
  const [selected, setSelected] = useState(0);
  const [revealed, setRevealed] = useState(24);
  const [playing, setPlaying] = useState(false);
  const prefix = useId().replace(/:/g, '');
  const before = tiles(GARDEN_PLANS[0]), after = tiles(plan);
  const visible = after.map((type, i) => i < revealed ? type : before[i]);
  useEffect(() => { setRevealed(24); setPlaying(false); }, [plan.id]);
  useEffect(() => {
    if (!playing) return;
    if (revealed >= 24) { setPlaying(false); return; }
    const timer = setTimeout(() => setRevealed(revealed + 1), 100);
    return () => clearTimeout(timer);
  }, [playing, revealed]);
  return <div className="ex-garden">
    <div className="ex-lenses" role="group" aria-label="Inspect the garden through a lens"><button aria-pressed={lens === 'living'} onClick={() => setLens('living')}>The living garden</button><button aria-pressed={lens === 'camera'} onClick={() => setLens('camera')}>The flower counter</button></div>
    <div className="ex-scene-scroll" tabIndex={0} aria-label="Scrollable garden scene"><svg viewBox="0 0 600 355" role="group" aria-label="A twenty-four-plot garden. Select a plot to inspect it.">
      <defs><radialGradient id={`${prefix}-light`}><stop stopColor="#89c9a9" stopOpacity=".18"/><stop offset="1" stopColor="#89c9a9" stopOpacity="0"/></radialGradient></defs><ellipse cx="300" cy="180" rx="295" ry="175" fill={`url(#${prefix}-light)`}/>
      <g stroke="#557b71" strokeWidth=".6" opacity=".4" fill="none"><path d="M70 200 270 85 530 235 330 350Z"/><path d="M70 200v-90L270-5 530 145v90M270-5v90M330 350V260L530 145M70 110l260 150" strokeDasharray="3 6"/></g>
      {visible.map((type, i) => { const col = i % 6, row = Math.floor(i / 6), x = 245 + (col - row) * 40, y = 76 + (col + row) * 24; return <g key={i} transform={`translate(${x} ${y})`} className={`ex-tile${i === selected ? ' is-selected' : ''}`} role="button" tabIndex={0} aria-pressed={i === selected} aria-label={`Plot ${i + 1}: ${plotNames[type]}`} onClick={() => setSelected(i)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(i); } }}>
        <path d="M-39 0v9L0 32l39-23V0L0 23Z" fill="#263d32" stroke="#526450" strokeWidth=".5"/><path className="ex-soil" d="M-39 0 0-23 39 0 0 23Z" fill={type === 'paper' ? '#4c4144' : '#334838'} stroke="#667b5b" strokeWidth=".7"/><Plant type={type} lens={lens}/>{i === selected && <path d="M-36 0 0-21 36 0 0 21Z" stroke="#ffe0a2" fill="none" strokeWidth="2"/>}
      </g>; })}
      <text x="25" y="330" fill="#94b3a4" fontSize="10" fontFamily="monospace">24 PLOTS · ISOMETRIC INSPECTION</text>
    </svg></div><p className="ex-pan-hint">Pan sideways to inspect the whole garden.</p>
    <label className="ex-plot-select">Inspect a plot<select aria-label="Inspect a garden plot" value={selected} onChange={e => setSelected(Number(e.target.value))}>{visible.map((type, i) => <option key={i} value={i}>{String(i + 1).padStart(2, '0')} · {plotNames[type]}</option>)}</select></label>
    <div className="ex-plot-note" role="status"><span>Plot {String(selected + 1).padStart(2, '0')}</span><strong>{plotNames[visible[selected]]}</strong><p>{lens === 'camera' ? visible[selected] === 'paper' ? 'The counter accepts the shape. The paper feeds no pollinator.' : visible[selected] === 'bloom' ? 'A living bloom contributes to the counter and to the garden.' : visible[selected] === 'native' ? 'Native plants carry counted flowers too. Their flower count still does not measure the habitat they support.' : 'This lens dims what a flower count leaves out: water and access.' : visible[selected] === 'paper' ? 'A convincing shape can satisfy the camera while missing the living thing you meant.' : 'Change the lens to see what a flower counter pays attention to—and what it misses.'}</p></div>
    {plan.id !== GARDEN_PLANS[0].id && <div className="ex-transform"><button className="ob-button" onClick={() => { if (playing) setPlaying(false); else { if (revealed === 24) setRevealed(0); setPlaying(true); } }}>{playing ? 'Pause transformation' : 'Replay transformation'}</button><label><span>Shared garden → chosen plan</span><input type="range" aria-label="Garden transformation" min="0" max="24" value={revealed} onChange={e => { setPlaying(false); setRevealed(Number(e.target.value)); }}/></label><small>Scrubbed frames show a transition between fixed plans, not simulated growth. Flower symbols represent plot types, not the score’s toy units.</small></div>}
  </div>;
}

export function GardenPreview({ plan }: { plan: GardenPlan }) {
  return <svg className="ex-garden-preview" viewBox="0 0 600 340" role="img" aria-label={`A small view of ${plan.name.toLowerCase()}: ${plan.plots.native} native plots, ${plan.plots.bloom} flower plots, ${plan.plots.paper} paper-display plots, ${plan.plots.path} path plots, and ${plan.plots.water} water plots.`}>
    {tiles(plan).map((type,i)=>{const col=i%6,row=Math.floor(i/6);return <g key={i} transform={`translate(${245+(col-row)*40} ${65+(col+row)*24})`}><path d="M-39 0v9L0 32l39-23V0L0 23Z" fill="#263d32" stroke="#526450"/><path d="M-39 0 0-23 39 0 0 23Z" fill={type==='paper'?'#4c4144':'#334838'} stroke="#667b5b"/><Plant type={type} lens="living"/></g>;})}
  </svg>;
}

export function DecisionScene({ settings, result }: { settings: DeploymentSettings; result: DeploymentResult | null }) {
  const [step, setStep] = useState(0), [playing, setPlaying] = useState(false);
  const current = result?.trace[step];
  useEffect(() => { setStep(0); setPlaying(false); }, [result]);
  useEffect(() => { if (!playing || !result) return; if (step >= result.trace.length - 1) { setPlaying(false); return; } const timer = setTimeout(() => setStep(step + 1), 1700); return () => clearTimeout(timer); }, [playing, result, step]);
  const held = result?.status === 'hold' && step >= 1;
  const fault = !!result && settings.scenario !== 'clean' && !held && step >= 3;
  const reaches = !held && (!result || step >= 2);
  const label = current?.label ?? '';
  const phase = /Evaluation|release/i.test(label) ? 1 : /boundary/.test(label) ? 2 : /pilot|access|configuration|investigate|sites|helps/.test(label) ? 3 : 0;
  return <div className="ex-decision">
    <div className="ex-scene-scroll" tabIndex={0} aria-label="Scrollable release scenario"><svg viewBox="0 0 580 340" role="img" aria-label={`Release scenario, step ${step + 1}: ${current?.label ?? 'Configure your controls'}. ${held ? 'Release held at evaluation.' : settings.containment ? 'Independent permission gateway enabled.' : 'Action gate open.'}`}>
      <g stroke="#3c5659" fill="none"><path d="M88 145H478" strokeDasharray="3 5"/><circle cx="88" cy="145" r="59"/><circle cx="88" cy="145" r="70" strokeDasharray="2 6"/><path d="M88 215V285H478V245" stroke={settings.rollback ? '#8ddbc6' : '#3c5659'} strokeDasharray={settings.rollback ? undefined : '3 6'}/></g>
      <path d={`M88 145H${held ? 218 : settings.containment && fault ? 338 : 478}`} stroke={fault ? '#e1a77d' : '#92dbc9'} strokeWidth="3" opacity={result ? .9 : .25}/>
      <g transform="translate(88 145)"><path d="m0-31 28 16v32L0 33-28 17v-32ZM-28-15 0 2l28-17M0 2v31M0-31V2" stroke={fault ? '#e7af85' : '#b2dfcf'} strokeWidth="2" fill="#193036"/></g>
      <g transform="translate(218 145)"><circle r="32" fill="#11282e" stroke={held ? '#efb28b' : '#8dc6bd'}/><circle r="19" fill="none" stroke="#8dc6bd"/><path d={held ? 'm-10-10 20 20m0-20-20 20' : 'm-12 1 8 8 17-19'} stroke={held ? '#efb28b' : '#b2dfcf'} strokeWidth="2" fill="none"/>{settings.adversarial && <circle r="41" fill="none" stroke="#d9bd8c" strokeDasharray="3 5"/>}</g>
      <g transform="translate(338 145)"><path d="M-18-56v112M18-56v112" stroke="#678d88" strokeWidth="3"/>{settings.containment ? <><path d="M-16-44H16v88h-32Z" fill="#9cceba24" stroke="#a3deca"/><path d="m-9 0 6 6L10-9" fill="none" stroke="#b7ecd8" strokeWidth="2"/></> : <path d="m-16-44-22 7v88l22-7M16-44l22 7v88l-22-7" fill="#50746a33" stroke="#719e8e"/>}</g>
      {[0,1,2].map(i => <g key={i} transform={`translate(${478 + (i ? i === 1 ? -26 : 26 : 0)} ${i ? 201 : 100})`} opacity={i && settings.staged ? .18 : 1}><path d="m-24 0 24-20L24 0v42h-48ZM-12-10v52M12-10v52M-24 15H24M0-20v62" fill={fault && reaches && !settings.containment ? '#6d3f2e44' : '#315a4344'} stroke={fault && reaches && !settings.containment ? '#e5a780' : '#8bc59e'} strokeWidth="1.5"/><path d="M-6 33V17m0 6c-8 0-8-9-8-9s8 0 8 9m0-3c9 0 9-8 9-8s-9 0-9 8" fill="none" stroke="#b6d2a0"/></g>)}
      {result && <g className="ex-trace-marker" transform={`translate(${[88,218,338,478][phase]} ${phase === 3 ? 71 : 73})`}><path d="m-6 0 6 7 6-7" fill="#f1ca8c"/><circle cy="-12" r="10" fill="#e8c78e"/><text y="-8" textAnchor="middle" fill="#142125" fontSize="10">{step + 1}</text></g>}
      <g textAnchor="middle" fill="#a8c5be" fontFamily="monospace" fontSize="10"><text x="88" y="240">SYSTEM</text><text x="218" y="210">{settings.adversarial ? 'CHALLENGE TEST' : 'ROUTINE TEST'}</text><text x="338" y="220">{settings.containment ? 'PERMISSION GATE' : 'OPEN GATE'}</text><text x="478" y="45">{settings.staged ? 'ONE SITE' : 'THREE SITES'}</text><text x="280" y="312">{settings.rollback ? '↶ VERIFIED LOCAL RESTORE' : 'NO VERIFIED RESTORE'}</text></g>
    </svg></div><p className="ex-pan-hint">Pan sideways to follow the complete release boundary.</p>
    {result && current && <><div className="ex-scene-controls"><button className="ob-button" onClick={() => { if (step === result.trace.length - 1) setStep(0); setPlaying(!playing); }}>{playing ? 'Pause scenario' : step === result.trace.length - 1 ? 'Replay scenario' : 'Play scenario'}</button><button className="ob-text-link" disabled={step >= result.trace.length - 1} onClick={() => { setPlaying(false); setStep(n => Math.min(result.trace.length - 1, n + 1)); }}>Next step →</button><span>{step + 1} / {result.trace.length}</span></div><div className={`ex-step-caption state-${current.state}`} aria-live="polite"><span className="ob-kicker">Step {step + 1}</span><h3>{current.label}</h3><p>{current.detail}</p></div></>}
    <p className="ex-scene-note">A visual trace of your chosen assumptions. The shapes show access and control, not measured risk.</p>
  </div>;
}
