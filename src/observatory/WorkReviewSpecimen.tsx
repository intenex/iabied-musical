import { useId } from 'react';
import { TOY_REVIEWS, inspectToyReview } from './researcher-sandbagging-model.ts';

// A single specimen from the full authored workbench, using its exact rule.
const REVIEW = TOY_REVIEWS.find(review => review.id === 2)!;
const FILTER_WORDS = inspectToyReview(REVIEW, true).processed;

export function WorkReviewSpecimen({ protectNot, onChange }: {
  protectNot: boolean;
  onChange: (protectNot: boolean) => void;
}) {
  const uid = `rws-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const record = inspectToyReview(REVIEW, protectNot);
  return <section className="rws-specimen" aria-labelledby={`${uid}-title`} data-protect-not={protectNot}>
    <p className="rws-boundary" id={`${uid}-title`}>Authored example · fixed rule · no AI running</p>
    <div className="rws-flow">
      <div className="rws-document">
        <span className="rws-step">01 / Original review</span>
        <blockquote><span aria-hidden="true">“</span>{REVIEW.text.split(/\b(not)\b/i).map((part, index) => part.toLowerCase() === 'not' ? <mark key={index}>{part}</mark> : part)}<span aria-hidden="true">”</span></blockquote>
        <p><span>Authored answer</span><strong>{REVIEW.expected}</strong></p>
      </div>
      <span className="rws-arrow rws-first-arrow" aria-hidden="true">→</span>
      <div className="rws-filter">
        <fieldset>
          <legend className="rws-step">02 / Change the word filter</legend>
          <div className="rws-choices">
            <button type="button" aria-pressed={!protectNot} aria-controls={`${uid}-output`} onClick={() => onChange(false)}>Remove “not”</button>
            <button type="button" aria-pressed={protectNot} aria-controls={`${uid}-output`} onClick={() => onChange(true)}>Keep “not”</button>
          </div>
        </fieldset>
        <p className="rws-token-caption">Words reaching the checker</p>
        <div className="rws-tokens" role="group" aria-label={`Words reaching the checker: ${record.processed.join(' ')}`}>
          <span className="rws-discard-lane" aria-hidden="true"><span>Removed</span></span>
          {FILTER_WORDS.map((token, index) => <span className="rws-token-slot" key={`${token}-${index}`} data-negation={token === 'not'} aria-hidden="true"><span className="rws-word">{token}</span></span>)}
        </div>
        <p className="rws-filter-note">Same tiny rule. Only this filter changes.</p>
      </div>
      <span className="rws-arrow" aria-hidden="true">→</span>
      <div className="rws-answer" id={`${uid}-output`} data-correct={record.correct} role="status" aria-live="polite" aria-atomic="true">
        <span className="rws-step">03 / Checker’s answer</span>
        <strong className="rws-verdict">{record.verdict}</strong>
        <p><b aria-hidden="true">{record.correct ? '✓' : '×'}</b>{record.correct ? 'Matches the authored answer' : 'Differs from the authored answer'}</p>
      </div>
    </div>
    <p className="rws-reading">{record.correct ? 'Keeping “not” preserves the meaning in this example.' : 'Removing “not” turns a negative review into positive clues.'} <span>This shows an effect, not a motive.</span></p>
  </section>;
}
