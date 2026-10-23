import {useEffect, useId, useRef, useState} from 'react';
import {formatResidualNumber, RESIDUAL_FULL_AXES, residualAdditionTrace, residualFocusAxes, residualMarkerPoint, residualPlotPoint} from './residual-vector-model.ts';
import './residual-vector-lab.css';

type Props = {incoming: number[]; attentionWrite: number[]; mixed: number[]; mlpWrite: number[]; residual: boolean; onOppose: () => void};
const fmt = formatResidualNumber;
const axisNumber = (value: number) => String(Number(value.toFixed(2))).replace('-', '−');
const vector = (values: number[]) => `[${values.map(fmt).join(', ')}]`;
const signed = (value: number) => `${value > 0 ? '+' : ''}${fmt(value)}`;
const STAGES = ['Start at the incoming tip', 'See the write at the origin', 'Place the write at the tip', 'Read the new stream from the origin'];

/** A view of the same live block, never a second model or an editable projection. */
export function ResidualVectorLab({incoming, attentionWrite, mixed, mlpWrite, residual, onOppose}: Props) {
  const [open, setOpen] = useState(false), [addition, setAddition] = useState<'attention' | 'mlp'>('attention');
  const [progress, setProgress] = useState(3), [playing, setPlaying] = useState(false), [reduced, setReduced] = useState(false);
  const [focused, setFocused] = useState(true);
  const drawing = useRef<HTMLDivElement>(null), visible = useRef(false), id = useId().replace(/:/g, '');
  const before = addition === 'attention' ? incoming : mixed, write = addition === 'attention' ? attentionWrite : mlpWrite;
  const t = residualAdditionTrace(before, write), view = focused ? residualFocusAxes(before, write) : RESIDUAL_FULL_AXES;
  const point = (value: number[]) => residualPlotPoint(value, view);
  const origin = point([0, 0]), a = point(t.before), b = point(t.after), ghost = point(t.update);
  const phase = Math.min(3, Math.floor(progress)), fraction = Math.max(0, Math.min(1, progress - 2));
  const marker = point(residualMarkerPoint(t.before, t.update, fraction));
  const zeroWrite = t.update.every(value => value === 0), zeroBefore = t.before.every(value => value === 0), zeroAfter = t.after.every(value => value === 0);
  const opposing = t.before.map((value, i) => value * t.update[i] < 0);
  const line = (from: number[], to: number[]) => `M ${from[0]} ${from[1]} L ${to[0]} ${to[1]}`;
  const stop = () => setPlaying(false);

  // A change in the real block gets a complete, static receipt. Playback never
  // continues against a moving target, including a change made with the preset.
  useEffect(() => {setPlaying(false); setProgress(3);}, [before[0], before[1], write[0], write[1], addition]);
  useEffect(() => {
    if (!open) return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {setReduced(media.matches); if (media.matches) {setPlaying(false); setProgress(3);}};
    const hidden = () => {if (document.hidden) setPlaying(false);};
    const observer = new IntersectionObserver(([entry]) => {visible.current = entry.isIntersecting; if (!entry.isIntersecting) setPlaying(false);}, {threshold: .05});
    if (drawing.current) observer.observe(drawing.current);
    sync(); media.addEventListener('change', sync); document.addEventListener('visibilitychange', hidden);
    return () => {observer.disconnect(); media.removeEventListener('change', sync); document.removeEventListener('visibilitychange', hidden); visible.current = false;};
  }, [open]);
  useEffect(() => {
    if (!playing || !open || reduced) return;
    let frame = 0, last: number | undefined;
    const tick = (time: number) => {
      if (document.hidden || !visible.current) {setPlaying(false); return;}
      const delta = last === undefined ? 0 : Math.min(time - last, 100) / 1500;
      last = time;
      setProgress(value => Math.min(3, value + delta));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, open, reduced]);
  useEffect(() => {if (progress === 3) setPlaying(false);}, [progress]);
  function watch() {
    if (playing) {stop(); return;}
    if (reduced) {setProgress(3); return;}
    if (document.hidden) return;
    drawing.current?.scrollIntoView({block: 'nearest', behavior: 'instant'});
    // The observer reports after layout; a click below the phone chart can
    // scroll it into view before that callback. Check the actual new bounds.
    const bounds = drawing.current?.getBoundingClientRect();
    visible.current = Boolean(bounds && bounds.bottom > 0 && bounds.top < window.innerHeight);
    if (progress === 3) setProgress(0);
    setPlaying(true);
  }
  function step() {stop(); setProgress(phase === 3 ? 0 : phase + 1);}
  const explanation = phase === 0 ? `The incoming stream points from the origin to ${vector(t.before)}.${zeroBefore ? ' The original path is zero here, so its tip is at the origin.' : ''}` :
    phase === 1 ? `The dashed arrow shows the write ${vector(t.update)} measured from the origin. It is an update to add.${zeroWrite ? ' This write is zero, so there is no arrow length.' : ''}` :
    phase === 2 ? `Start the write at the incoming tip. Its direction and length stay the same. ${zeroWrite ? 'A zero write leaves the tip in place.' : 'The moving dot follows that addition; the computed answer stays fixed.'}` :
    `The outgoing stream runs from the origin to ${vector(t.after)}. ${zeroWrite ? 'A zero write leaves the incoming stream unchanged.' : opposing.some(Boolean) ? `The ${opposing.map((value, i) => value ? (i ? 'y' : 'x') : '').filter(Boolean).join(' and ')} write opposes the incoming coordinate: addition can cancel some or all of a coordinate.` : 'Each new coordinate is the incoming number plus its signed update.'}`;

  return <details className="rv-lab" open={open} data-addition={addition} data-stage={phase} data-playing={playing} data-view={focused ? 'focus' : 'full'} data-axis={JSON.stringify(view)} data-before={JSON.stringify(t.before)} data-update={JSON.stringify(t.update)} data-after={JSON.stringify(t.after)} onToggle={event => {if (event.target !== event.currentTarget) return; setOpen(event.currentTarget.open); if (!event.currentTarget.open) stop();}}>
    <summary><span><small>SEE THE ADDITION</small>How does a write move the stream?</span><b aria-hidden="true">+</b></summary>
    {open && <div className="rv-body">
      <header className="rv-intro"><span className="rv-kicker">ONE TOKEN · TWO COORDINATES · THE SAME LIVE BLOCK</span><h3>Keep the old vector. Move its tip by the write.</h3><p>An attention head or MLP produces an update. Residual addition adds it to the incoming stream, coordinate by coordinate. The arrow starts at the old tip and ends at the new one.</p></header>
      <div className="rv-choice" role="group" aria-label="Choose a residual addition"><button type="button" aria-pressed={addition === 'attention'} onClick={() => {stop(); setAddition('attention'); setProgress(3);}}>03 · Add attention</button><button type="button" aria-pressed={addition === 'mlp'} onClick={() => {stop(); setAddition('mlp'); setProgress(3);}}>05 · Add MLP</button></div>
      <div className="rv-prescription"><div><strong>Try an update in the opposite direction.</strong><p>Color query · attention 0.25× · original path on. The attention write raises y while the old y is negative.</p></div><button type="button" onClick={() => {stop(); setAddition('attention'); setProgress(3); onOppose();}}>Oppose the old y</button></div>
      <p className="rv-live-note">Uses the live controls above. {addition === 'attention' ? residual ? 'Before = original path. Write = attention contribution.' : 'Original path removed: before = [0, 0]. Write = attention contribution.' : 'Before = stream after attention. Write = MLP contribution.'} The preset changes those same controls and keeps this view open.</p>
      <div className="rv-view-controls"><div role="group" aria-label="Vector plot window"><button type="button" aria-pressed={focused} onClick={() => {stop(); setFocused(true); setProgress(3);}}>Focus view</button><button type="button" aria-pressed={!focused} onClick={() => {stop(); setFocused(false); setProgress(3);}}>Full range</button></div><p>{focused ? 'A closer window around these four endpoints. Live input changes reframe it.' : 'The same −1 to +4 window for every control setting.'} Both axes use equal units. The window stays fixed during replay; the numbers stay the same in either view.</p></div>
      <div className="rv-workspace">
        <div className="rv-drawing" ref={drawing}>
          <div className="rv-chart-heading"><strong>{phase + 1} / 4 · {STAGES[phase]}</strong><span>{focused ? 'Focus view' : 'Full range'} · equal coordinate units</span><small>x {axisNumber(view.xMin)} to {axisNumber(view.xMax)} · y {axisNumber(view.yMin)} to {axisNumber(view.yMax)}</small></div>
          <svg className="rv-plane" viewBox="0 0 434 404" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
            <title id={`${id}-title`}>Residual vector addition on equal-scale axes</title><desc id={`${id}-desc`}>Incoming {vector(t.before)} plus write {vector(t.update)} equals outgoing {vector(t.after)}. The dashed write starts at the origin; the solid copy starts at the incoming tip. Both have identical direction and length. The x window is {axisNumber(view.xMin)} to {axisNumber(view.xMax)} and y is {axisNumber(view.yMin)} to {axisNumber(view.yMax)}. Each grid square is {axisNumber(view.tickStep)} coordinate units on either axis.</desc>
            <defs>{['before', 'write', 'ghost', 'after'].map(kind => <marker key={kind} id={`${id}-${kind}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1 1 L9 5 L1 9" className={`rv-arrow-${kind}`}/></marker>)}</defs>
            <rect className="rv-plot-background" x="72" y="42" width="320" height="320" rx="5"/>
            {view.xTicks.map(value => {const p = point([value, 0]); return <g key={`x-${value}`} className={value === 0 ? 'rv-zero-grid' : 'rv-grid'}><path d={`M${p[0]} 42V362`}/><text x={p[0]} y="383" textAnchor="middle">{axisNumber(value)}</text></g>;})}
            {view.yTicks.map(value => {const p = point([0, value]); return <g key={`y-${value}`} className={value === 0 ? 'rv-zero-grid' : 'rv-grid'}><path d={`M72 ${p[1]}H392`}/><text x="60" y={p[1] + 4} textAnchor="end">{axisNumber(value)}</text></g>;})}
            <text className="rv-axis-name" x="411" y={origin[1] + 5}>x</text><text className="rv-axis-name" x={origin[0] - 4} y="25">y</text>
            {!zeroBefore && <path className="rv-before-vector" d={line(origin, a)} markerEnd={`url(#${id}-before)`}/>}
            {phase >= 1 && !zeroWrite && <path className="rv-ghost-vector" d={line(origin, ghost)} markerEnd={`url(#${id}-ghost)`}/>}
            {phase >= 2 && !zeroWrite && <path className="rv-write-vector" d={line(a, b)} markerEnd={`url(#${id}-write)`}/>}
            {phase === 2 && !zeroWrite && <circle className="rv-moving-tip" cx={marker[0]} cy={marker[1]} r="5"/>}
            {phase === 3 && !zeroAfter && <path className="rv-after-vector" d={line(origin, b)} markerEnd={`url(#${id}-after)`}/>}
            <circle className="rv-origin" cx={origin[0]} cy={origin[1]} r="3"/>
            <circle className="rv-before-tip" cx={a[0]} cy={a[1]} r="5"/>
            {phase === 3 && <circle className="rv-after-tip" cx={b[0]} cy={b[1]} r="6"/>}
          </svg>
          <div className="rv-legend"><span className="rv-key-before"><i/>Incoming</span><span className="rv-key-ghost"><i/>Write at origin</span><span className="rv-key-write"><i/>Same write at tip</span><span className="rv-key-after"><i/>Outgoing</span></div>
          <p className="rv-axis-note">One grid square = {axisNumber(view.tickStep)} units on either axis. The dashed copy only explains the write; it is added once.</p>
          <div className="rv-transport"><button type="button" onClick={watch} aria-pressed={playing}>{playing ? 'Pause addition' : reduced ? 'Show full addition' : 'Watch addition'}</button><button type="button" onClick={step}>Step explanation</button><span>{playing ? 'Ends after one pass' : phase === 3 ? 'Complete · replay or step' : 'Paused · continue or step'}</span></div>
          <p className="rv-explanation" role="status" aria-live={playing ? 'off' : 'polite'}>{explanation}</p>
        </div>
        <div className="rv-receipt" aria-label="Complete residual addition; values stay fixed during playback">
          <span className="rv-kicker">THE COMPLETE ADDITION</span>
          <div className="rv-vector-receipt"><div className="rv-receipt-before"><span>Incoming stream</span><output>{vector(t.before)}</output></div><b aria-hidden="true">+</b><div className="rv-receipt-write"><span>{addition === 'attention' ? 'Attention' : 'MLP'} write</span><output>{vector(t.update)}</output></div><b aria-hidden="true">=</b><div className="rv-receipt-after"><span>Outgoing stream</span><output>{vector(t.after)}</output></div></div>
          <div className="rv-coordinates">{['x', 'y'].map((coordinate, i) => <div key={coordinate} data-opposing={opposing[i]}><span>{coordinate}<small>{opposing[i] ? 'opposing signs' : t.update[i] === 0 ? 'no update' : 'signed addition'}</small></span><p>{fmt(t.before[i])} + ({signed(t.update[i])})<strong>= {fmt(t.after[i])}</strong></p></div>)}</div>
          <p>The plot and answer use full precision. Numbers here are rounded to three decimals; tiny nonzero values use scientific notation.</p>
        </div>
      </div>
      <footer className="rv-boundary"><p>A geometric explanation of the two-number, hand-assigned block above. Moving an arrow explains addition; it is not a timed recording of a model. These axes are authored toy coordinates, not a map of language meanings. Opposing signs can reduce a coordinate without erasing the whole vector. A sum does not in general let you recover each contribution.</p><p>The original Transformer uses a residual sum around attention and feed-forward sublayers, followed by layer normalization. This toy isolates the sum and omits normalization; real architectures vary.</p><a href="https://arxiv.org/html/1706.03762v7#S3.SS1" target="_blank" rel="noreferrer">Vaswani et al. · Attention Is All You Need (2017), §3.1 ↗</a><p>{reduced ? 'Reduced motion: use Step explanation or show the full addition.' : 'Watch is optional, ends after one pass, and pauses when the drawing leaves view or the tab is hidden.'}</p></footer>
    </div>}
  </details>;
}
