import { useEffect, useState } from 'react';
import { recordAttempt } from './learning-store.ts';
import './reasoning-workbench.css';

const trays = [
  { id: 'observation', label: 'An observation', detail: 'What happened in a specified setting', glyph: 'M-20 0Q0-27 20 0Q0 27-20 0ZM0-7a7 7 0 1 0 .01 0' },
  { id: 'inference', label: 'An inference', detail: 'A step from premises to another claim', glyph: 'M-23 12h15V-7H8v19h15M16 5l7 7-7 7' },
  { id: 'analogy', label: 'An analogy', detail: 'A comparison that helps you reason', glyph: 'M-10-10a10 10 0 1 0 0 20m20-20a10 10 0 1 1 0 20M-10 0H10' },
  { id: 'proposal', label: 'A proposal', detail: 'A choice about what we should do', glyph: 'M0-21v40M-23-11H23M-15-11-24 5h18ZM15-11 6 5h18ZM-13 20H13' },
] as const;
const cases = [
  { id: 'camera', text: 'In this garden demonstration, replacing living flowers with paper flowers raises the camera’s count.', kind: 'observation', why: 'This reports an outcome in one invented demonstration. Generalizing to real AI would require another step.', link: '#/wish', next: 'Try the garden experiment' },
  { id: 'resources', text: 'If extra resources help an agent achieve its goal, and no constraint stops it, it may seek those resources.', kind: 'inference', why: 'The conditional connects assumptions to a possible consequence. Whether those assumptions apply to a particular system needs evidence.', link: '#/map/resources', next: 'Inspect this conditional argument' },
  { id: 'plant', text: 'Training a neural network resembles growing a plant more than assembling a clock from a blueprint.', kind: 'analogy', why: 'This comparison can make indirect design intuitive. Plants and gradient descent also differ; the comparison is not an experiment or a proof.', link: '#/learn/training', next: 'See what training actually computes' },
  { id: 'gateway', text: 'Before consequential deployment, developers should require an independently tested action gateway.', kind: 'proposal', why: '“Should” recommends a choice. Assessing it needs both empirical evidence and judgments about costs, benefits, and alternatives.', link: '#/deployment', next: 'Try the release controls' },
  { id: 'certainty', text: 'A model failed a laboratory test, therefore every future system will fail in the real world.', kind: 'inference', why: 'This is an inference, but it goes beyond the stated evidence. Identifying the kind of statement is separate from judging whether it is justified.', link: '#/research', next: 'Inspect the limits of real studies' },
  { id: 'test', text: 'All four candidate rules in the Training Mirror get every original example right.', kind: 'observation', why: 'This is checkable inside the specified toy task. It does not tell us which rule an actual model has learned.', link: '#/mirror', next: 'Design a test that separates them' },
] as const;

export function ReasoningWorkbench({ questionId }: { questionId?: string }) {
  const requested = cases.findIndex(item => `reasoning-${item.id}` === questionId);
  const [index, setIndex] = useState(requested >= 0 ? requested : 0);
  const [choice, setChoice] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  useEffect(() => { if (requested >= 0) { setIndex(requested); setChoice(null); setChecked(false); } }, [questionId, requested]);
  const item = cases[index];
  const correct = choice === item.kind;
  return <section className="rw-bench" tabIndex={-1} data-challenge-id={`reasoning-${item.id}`} aria-labelledby="rw-title">
    <div className="rw-heading"><div><p className="ob-kicker">The inference detective · a six-card challenge</p><h2 id="rw-title">What kind of claim<br/><em>is in your hand?</em></h2></div><p>Separate what happened, what follows, what is a comparison, and what someone recommends. You can understand a claim without agreeing with it.</p></div>
    <div className="rw-stage">
      <div className={`rw-specimen${checked ? ' is-sorted' : ''}`}><span className="ob-kicker">Card {String(index + 1).padStart(2, '0')} / 06</span><p>{item.text}</p><span className="rw-corner" aria-hidden="true">⌖</span></div>
      <svg className="rw-routing" viewBox="0 0 800 80" aria-hidden="true">{trays.map((tray, i) => <path key={tray.id} className={choice === tray.id ? 'is-active' : ''} d={`M400 0 C400 40 ${100 + i * 200} 30 ${100 + i * 200} 80`}/>)}</svg>
      <div className="rw-trays" role="group" aria-label="Place the claim in a category">{trays.map(tray => <button className={`rw-tray${choice === tray.id ? ' is-selected' : ''}${checked && tray.id === item.kind ? ' is-correct' : ''}`} key={tray.id} aria-pressed={choice === tray.id} disabled={checked} onClick={() => setChoice(tray.id)}><svg viewBox="-35 -30 70 60" aria-hidden="true"><path d={tray.glyph}/></svg><strong>{tray.label}</strong><small>{tray.detail}</small><span aria-hidden="true">{checked && tray.id === item.kind ? '✓' : choice === tray.id ? '●' : '＋'}</span></button>)}</div>
    </div>
    <div className="rw-action">{!checked ? <><p>{choice ? 'Your classification is ready. Check the distinction.' : 'Choose a tray for the claim. The route lights up as you place it.'}</p><button className="ob-button ob-button-primary" disabled={!choice} onClick={() => { setChecked(true); recordAttempt({ challengeId: `reasoning-${item.id}`, topic: 'arguments', correct }); }}>Check my reasoning →</button></> : <div className="rw-feedback" role="status"><span className="ob-kicker">{correct ? 'Distinction found' : `This is ${trays.find(t => t.id === item.kind)!.label.toLowerCase()}`}</span><p>{item.why}</p><div><a className="ob-text-link" href={item.link}>{item.next} ↗</a><button className="ob-button" onClick={() => { setIndex((index + 1) % cases.length); setChoice(null); setChecked(false); }}>{index === cases.length - 1 ? 'Start another round ↶' : 'Next claim →'}</button></div></div>}</div>
    <p className="rw-note">Original teaching examples. Practice rewards distinctions, never assent. Repeating a solved card adds no extra points.</p>
  </section>;
}
