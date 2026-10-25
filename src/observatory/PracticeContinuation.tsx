import { useId, useState } from 'react';
import { LEARNING_TOPICS } from './learning-model.ts';
import { type PracticeContinuation as Continuation, type PracticeDirection } from './practice-continuation-model.ts';
import './practice-continuation.css';

const directions: { id: PracticeDirection; label: string; symbol: string }[] = [
  { id: 'new', label: 'Another idea', symbol: '+' },
  { id: 'retry', label: 'Another try', symbol: '↺' },
  { id: 'recall', label: 'After a break', symbol: '✧' },
];
const explanations = {
  new: 'Make a first prediction from the 18-question practice set.',
  retry: 'No correct answer is saved for this question yet. Give the distinction another try.',
  recall: 'At least 24 hours have passed since your last logged attempt. Try recalling the idea before opening its explanation.',
};
const empty = {
  new: 'You’ve tried all 18 questions in this practice set. Every question stays open below.',
  retry: 'No matching saved question needs a first correct answer right now. You can try another idea, or reopen a recorded question above.',
  recall: 'No matching saved question is ready for a first delayed retest right now. You can still reopen a recorded question for ordinary practice.',
};

export function PracticeContinuation({ options, onChoose, onRefresh }: {
  options: Continuation; onChoose: (id: string) => void; onRefresh: () => void;
}) {
  const uid = useId();
  const [direction, setDirection] = useState<PracticeDirection>(() => options.recall.length ? 'recall' : options.retry.length ? 'retry' : 'new');
  const next = options[direction][0];
  return <div className="pco-continue" aria-labelledby={`${uid}-title`}>
    <div className="pco-heading"><p id={`${uid}-title`}>A way to keep going</p><span>One question at a time</span></div>
    <div className="pco-directions" role="group" aria-label="Choose a way to practice">{directions.map(item => <button type="button" key={item.id} aria-pressed={direction === item.id} aria-label={`${item.label}: ${options[item.id].length} ${item.id === 'new' ? 'untried practice' : 'saved'} ${options[item.id].length === 1 ? 'question' : 'questions'}`} aria-controls={`${uid}-invitation`} onClick={() => { setDirection(item.id); onRefresh(); }}><span aria-hidden="true">{item.symbol}</span><span>{item.label}</span><b>{options[item.id].length}</b></button>)}</div>
    <div className="pco-invitation" id={`${uid}-invitation`} key={`${direction}-${next?.challenge.id ?? 'empty'}`}>
      {next ? <><div><span className="pco-topic">{LEARNING_TOPICS.find(item => item.id === next.challenge.topic)?.label}{next.destination === 'room' ? ' · In its original room' : ''}</span><strong>{next.challenge.title}</strong><p>{explanations[direction]}</p></div>{next.destination === 'room' ? <a className="ob-text-link" href={next.challenge.href}>Try this question <span aria-hidden="true">→</span></a> : <button type="button" className="ob-text-link" onClick={() => onChoose(next.challenge.id)}>Try this question <span aria-hidden="true">↓</span></button>}</> : <p className="pco-empty">{empty[direction]}</p>}
    </div>
    <p className="pco-scope">New ideas: the 18-question set. Returns: your saved questions across rooms.</p>
    {options.unavailable > 0 ? <p className="pco-unavailable">{options.unavailable} saved {options.unavailable === 1 ? 'entry has' : 'entries have'} no matching question in this edition. {options.unavailable === 1 ? 'It stays' : 'They stay'} in your recorded history above and {options.unavailable === 1 ? 'is' : 'are'} not included in these counts.</p> : null}
    <details className="pco-method"><summary>What does “after a break” mean?</summary><div><p>A successful first response after 24 hours without a logged attempt can add one delayed-retest marker, with no extra XP. A miss restarts that wait; a retry after feedback is practice.</p><p>24 hours is this site’s recording rule, not a proven best interval. These are self-reported answers, not verified retention. Opening a saved explanation makes that question practice-only for this tab session.</p><button type="button" className="ob-text-link" onClick={onRefresh}>Check return options again ↺</button></div></details>
  </div>;
}
