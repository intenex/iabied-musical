import { useState } from 'react';
import { journeyHref } from './routing.ts';
import { practiceTrailSuggestions } from './practice-trail-model.ts';
import './practice-trail-bridge.css';

type Suggestions = ReturnType<typeof practiceTrailSuggestions>;

export function PracticeTrailBridge({ suggestions }: { suggestions: Suggestions }) {
  const [chosen, setChosen] = useState('');
  const suggestion = suggestions.find(item => item.journey.id === chosen) ?? suggestions[0];
  if (!suggestion) return null;
  const { journey, recent, practiced, target, targetIndex, retry, allAnswered, targetEvidence } = suggestion;
  const sameIdea = practiced.id === target.id;
  return <section className="ptb-bridge" aria-labelledby="ptb-title">
    <p className="ob-kicker">A suggested path from your practice</p>
    <div className="ptb-thread" aria-label="Connect your practice to a trail question">
      <div className="ptb-origin"><span>{recent.solvedAt === undefined ? 'A question to revisit' : 'Correct at least once'}</span><strong>{practiced.question}</strong></div>
      <span className="ptb-connector" aria-hidden="true">{sameIdea ? '↺' : '↓'}</span>
      <div className="ptb-destination"><span>{allAnswered ? 'Every stop has a correct practice answer' : retry ? 'Try the idea again' : targetEvidence.status === 'explored' ? 'Continue exploring' : `Try another question · Stop ${targetIndex + 1} of ${journey.stops.length}`}</span><h2 id="ptb-title">{sameIdea ? allAnswered ? 'Take a second look.' : 'Give this idea another try.' : target.question}</h2></div>
    </div>
    <p className="ptb-connection">{retry ? 'No correct answer is recorded for this question yet. Return to the example, then try a fresh prediction.' : allAnswered ? 'Correct answers record practice, not mastery. Revisit an example or choose a different path.' : practiced.id === 'wish' && target.id === 'neuron' ? 'A score can leave something out. Now see the calculation that turns readings into an action.' : target.explanation.split('. ')[0] + (target.explanation.includes('. ') ? '.' : '')}</p>
    <a className="ob-button ob-button-primary ptb-forward" data-suggested-trail="true" href={journeyHref(target.href, journey.id, target.id)}><span>{retry ? 'Return to' : allAnswered ? 'Revisit' : 'Explore'}: {target.title}</span><span aria-hidden="true">→</span></a>
    <details className="ptb-alternatives"><summary>About this suggested path <span aria-hidden="true">+</span></summary><div><p>This suggestion connects your most recently practiced question to related examples. Choose a direction that fits your question.</p>{suggestions.length > 1 ? <label>Try a different direction<select value={journey.id} onChange={event => setChosen(event.target.value)}>{suggestions.map(item => <option key={item.journey.id} value={item.journey.id}>{item.journey.label}</option>)}</select></label> : null}<a className="ob-text-link" href={`#/journey/${journey.id}?stop=${target.id}`}>See all five stops →</a><a className="ob-text-link" href="#/journey">Choose another path →</a></div></details>
  </section>;
}
