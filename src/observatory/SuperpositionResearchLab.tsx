import { useId, useState, type CSSProperties } from 'react';
import { PATTERNS, reconstructPatterns, TEACHING_BIAS, TEACHING_WEIGHTS, type StorageMode } from './research-superposition-model.ts';
import './research-superposition.css';

const INITIAL_INPUT = [1, 0, 0, 0, 0];
const number = (value: number) => (Math.abs(value) < .0005 ? 0 : value).toFixed(2);
const signed = (value: number) => `${value > .0005 ? '+' : ''}${number(value)}`;
function PatternGlyph({ index }: { index: number }) {
  return <svg viewBox="0 0 40 40" aria-hidden="true">
    {index === 0 ? <circle cx="20" cy="20" r="12" />
      : index === 1 ? <path d="m20 6 14 26H6Z" />
      : index === 2 ? <rect x="8" y="8" width="24" height="24" rx="2" />
      : index === 3 ? <path d="M4 20q8-22 16 0t16 0" />
      : <path d="m20 4 5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2Z" />}
  </svg>;
}
function SharedPlane({ input, mixed, uid }: { input: readonly number[]; mixed: readonly number[]; uid: string }) {
  const coordinate = (value: number) => 110 + value * 38;
  const vertical = (value: number) => 110 - value * 38;
  let cumulative = [0, 0];
  return <svg className="sr-plane" viewBox="0 0 220 220" role="img" aria-label={`Two stored numbers: ${number(mixed[0])} and ${number(mixed[1])}. Colored arrows add to the white point.`}>
    <defs><marker id={`${uid}-tip`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 10 5 0 10Z" fill="context-stroke" /></marker></defs>
    <circle cx="110" cy="110" r="80" className="sr-plane-guide" /><circle cx="110" cy="110" r="40" className="sr-plane-guide" />
    <path d="M15 110h190M110 15v190" className="sr-plane-axis" />
    <text x="204" y="104" textAnchor="end">1</text><text x="117" y="20">2</text>
    {TEACHING_WEIGHTS.map((weight, index) => <g key={PATTERNS[index].id} style={{ color: PATTERNS[index].color }}>
      <line x1="110" y1="110" x2={coordinate(weight[0])} y2={vertical(weight[1])} className="sr-direction" />
      <text x={coordinate(weight[0] * 1.32)} y={vertical(weight[1] * 1.32) + 4} textAnchor="middle" className="sr-direction-label">{PATTERNS[index].id}</text>
    </g>)}
    {input.map((value, index) => {
      if (!value) return null;
      const start = cumulative;
      cumulative = cumulative.map((v, coordinateIndex) => v + TEACHING_WEIGHTS[index][coordinateIndex]);
      return <line key={PATTERNS[index].id} x1={coordinate(start[0])} y1={vertical(start[1])} x2={coordinate(cumulative[0])} y2={vertical(cumulative[1])} stroke={PATTERNS[index].color} strokeWidth="4" markerEnd={`url(#${uid}-tip)`} className="sr-addition" />;
    })}
    <path d={`M110 110L${coordinate(mixed[0])} ${vertical(mixed[1])}`} className="sr-total" />
    <circle cx={coordinate(mixed[0])} cy={vertical(mixed[1])} r="5" className="sr-total-point" />
  </svg>;
}

/** Paper-linked direct manipulation; no training, model call, persistence or measured study data. */
export function SuperpositionResearchLab({ compact = false,contextInNewTab=false }: { compact?: boolean;contextInNewTab?:boolean }) {
  const [input, setInput] = useState(INITIAL_INPUT);
  const [mode, setMode] = useState<StorageMode>('shared');
  const uid = `sr-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const result = reconstructPatterns(input, mode);
  const changes = result.recovered.map((value, index) => ({ value, index, difference: Math.abs(value - input[index]) })).filter(item => item.difference > 1e-8);
  const observation = mode === 'separate'
    ? 'Five separate numbers copy your input exactly. This comparison uses more storage and does not mix the patterns.'
    : changes.length
      ? `${compact ? 'Read-back changed' : 'Interference changes the read-back'}: ${changes.map(item => `${PATTERNS[item.index].id} ${input[item.index]} → ${number(item.value)}`).join('; ')}.`
      : input.some(Boolean)
        ? 'Your pattern comes back unchanged. Try A + C together: their mixture can be mistaken for B.'
        : 'No patterns are present. Both stored numbers and every read-back are zero.';
  return <figure className={`rv-mechanism sr-lab ${compact ? 'rv-compact sr-compact' : 'rv-expanded'}`} data-study="toy-superposition" data-family="features" data-storage={mode} data-input={input.join('')} aria-labelledby={`${uid}-title`}>
    <div className="sr-eyebrow">Teaching calculation · chosen weights</div>
    <h4 id={`${uid}-title`}>{compact ? 'Mix two patterns.' : 'Five patterns. Two numbers.'}</h4>
    <p className="sr-intro">{compact ? 'Toggle A and C. The other three patterns stay absent.' : 'Turn patterns on and off. Watch their shared numbers change, then see what comes back.'}</p>
    <p className="sr-evidence">{compact ? 'Authored calculation; not the paper’s trained weights or measurements.' : 'This hand-built example uses the paper’s calculation. The paper trained small networks; these are not its weights or measurements.'}</p>
    <div className="sr-input-heading"><strong>1. Choose what is present</strong>{!compact && <span>Symbols stand for made-up patterns</span>}</div>
    <div className={`sr-inputs ${compact ? 'sr-pair-inputs' : ''}`} role="group" aria-label="Choose the input patterns">{PATTERNS.map((pattern, index) => compact && index !== 0 && index !== 2 ? null : <button type="button" key={pattern.id} style={{ '--sr-color': pattern.color } as CSSProperties} aria-label={`${pattern.id} · ${pattern.name}`} aria-pressed={!!input[index]} onClick={() => setInput(current => current.map((value, i) => i === index ? 1 - value : value))}>
      <PatternGlyph index={index}/><strong>{pattern.id}</strong><small>{input[index] ? 'On' : 'Off'}</small>
    </button>)}</div>
    {!compact && <div className="sr-mode" role="group" aria-label="Storage comparison"><button type="button" aria-pressed={mode === 'shared'} onClick={() => setMode('shared')}>Share 2 numbers</button><button type="button" aria-pressed={mode === 'separate'} onClick={() => setMode('separate')}>Use 5 separate numbers</button></div>}
    <div className="sr-working">
      <section className="sr-storage" aria-label="Stored values"><h5>2. {mode === 'shared' ? 'Shared storage' : 'Uncompressed comparison'}</h5>
        {mode === 'shared' ? <>{!compact && <div className="sr-plane-wrap"><SharedPlane input={input} mixed={result.mixed} uid={uid}/></div>}<div className="sr-stored">{result.mixed.map((value, index) => <span key={index}><small>Number {index + 1}</small><output>{signed(value)}</output></span>)}</div>{!compact && <p>Colored arrows add to one white point.</p>}</>
          : <><div className="sr-separate" aria-label="Five separate stored numbers">{PATTERNS.map((pattern, index) => <span key={pattern.id}><b>{pattern.id}</b><output>{input[index]}</output></span>)}</div><p>Each pattern gets its own number. No compression or mixing.</p></>}
      </section>
      <section className="sr-recovery" aria-label="Input and read-back comparison"><h5>3. What comes back?</h5><p className="sr-bar-key"><span>│ Input</span><span>▰ Read-back</span><span>Scale 0–2</span></p>
        <div className="sr-recovered">{PATTERNS.map((pattern, index) => <div key={pattern.id} className="sr-pattern-result" data-pattern={pattern.id} data-value={result.recovered[index]} style={{ '--sr-color': pattern.color } as CSSProperties}>
          <div className="sr-result-symbol" style={{ opacity: .2 + Math.min(1, result.recovered[index]) * .8 }}><PatternGlyph index={index}/></div><b>{pattern.id}</b>
          <div className="sr-bars" role="img" aria-label={`${pattern.id}: input ${input[index]}, read-back ${number(result.recovered[index])}, on a zero to two scale`}><span className="sr-original" style={{ height: `${input[index] * 50}%` }}/><span className="sr-readback" style={{ height: `${result.recovered[index] * 50}%` }}/><span className="sr-one-mark"/></div>
          <output>{number(result.recovered[index])}</output>
        </div>)}</div>
        <p className="sr-unit">{compact ? '1 = present · 0 = absent' : '1 means fully present; 0 means absent. Values can exceed 1.'}</p>
      </section>
    </div>
    <div className="sr-actions"><button type="button" onClick={() => { setInput([1, 0, 1, 0, 0]); setMode('shared'); }}>Try A + C together</button><button type="button" onClick={() => { setInput([...INITIAL_INPUT]); setMode('shared'); }}>Reset to A</button></div>
    <p className="sr-observation" role="status" aria-live="polite" aria-atomic="true">{observation}</p>
    <details className="sr-depth"><summary>Why do patterns mix? Inspect the calculation &amp; source</summary><div>
      <p>A <strong>feature</strong> is a pattern the model represents. A <strong>dimension</strong> is one stored number. <strong>Sparse</strong> means few features are active together. The paper found that small trained networks could fit more sparse features into fewer dimensions, at a cost of interference.</p>
      <p>Here we choose five directions around a pentagon. Each has length √1.5. A present pattern contributes its direction to two stored values: <strong>h = Wx</strong>. Reading back projects that sum onto each direction, subtracts 0.5, and replaces negative values with zero: <strong>x′ = max(0, Wᵀh − 0.5)</strong>. That last operation is called ReLU.</p>
      <p>These choices recover each pattern alone at strength 1. Other strengths are not tested here. The five-number comparison directly copies each input, <strong>x′ = x</strong>; it is a separate uncompressed calculation.</p>
      {compact && <div className="sr-mode" role="group" aria-label="Storage comparison"><button type="button" aria-pressed={mode === 'shared'} onClick={() => setMode('shared')}>Share 2 numbers</button><button type="button" aria-pressed={mode === 'separate'} onClick={() => setMode('separate')}>Use 5 separate numbers</button></div>}
      {mode === 'shared' && <div className="sr-large-map"><SharedPlane input={input} mixed={result.mixed} uid={`${uid}-depth`}/><p>The full map labels each chosen pattern direction. The colored segments add tip to tail; the white point is the sum, not a separate model prediction.</p></div>}
      <div className="sr-table-scroll" role="region" tabIndex={0} aria-label="Exact weights and current read-back, scroll horizontally"><table><caption>{mode === 'shared' ? 'Chosen weights and this input’s calculation' : 'Uncompressed copy · shared weights are unused'} · rounded to 2 decimals</caption><thead><tr><th>Pattern</th><th>W₁</th><th>W₂</th><th>Bias</th><th>{mode === 'shared' ? 'Before ReLU' : 'Copied input'}</th><th>Read-back</th></tr></thead><tbody>{PATTERNS.map((pattern, index) => <tr key={pattern.id}><th>{pattern.id} · {pattern.name}</th><td>{mode === 'shared' ? signed(TEACHING_WEIGHTS[index][0]) : '—'}</td><td>{mode === 'shared' ? signed(TEACHING_WEIGHTS[index][1]) : '—'}</td><td>{mode === 'shared' ? number(TEACHING_BIAS) : '—'}</td><td>{signed(result.scores[index])}</td><td>{number(result.recovered[index])}</td></tr>)}</tbody></table></div>
      <p>The diagram’s colored segments are contributions to the shared sum. Its directions, coordinates and bar values come from this calculation. They are not measurements from a language model. No image recognition or training runs here.</p>
      <a href="https://arxiv.org/pdf/2209.10652#page=10" target="_blank" rel="noreferrer">Paper: model equation &amp; nonlinear filtering, pp. 9–13 ↗</a>
      <a href="#/learn/dictionary" {...(contextInNewTab?{target:'_blank',rel:'noopener noreferrer'}:{})}>Try learning directions in the separate Dictionary Lab{contextInNewTab?' in a new tab':''} →</a>
    </div></details>
    <figcaption>{compact ? 'The paper’s small synthetic networks do not establish how large real models work.' : 'The study used synthetic features with known answers. This example explains sharing and interference; it does not measure how many concepts a large model stores or how safe it is.'}</figcaption>
  </figure>;
}
