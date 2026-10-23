import { journeyContext } from './journey-context.ts';
import type { Route } from './routing.ts';
import './trail-continuation.css';

export function TrailContinuation({ route, compact = false }: { route: Route; compact?: boolean }) {
  const context = journeyContext(route);
  if (!context) return null;
  const { journey, stop, index, next, returnHref, nextHref, currentPath, detour, resumeHref } = context;
  if (compact) return <nav className={`tc-breadcrumb${detour ? ' tc-breadcrumb-detour' : ''}`} aria-label="Your current learning trail">
    <div className="tc-trail-origin"><a href={returnHref} data-leave-trail="true">← Your trail: {journey.label}</a><span>{detour ? 'From ' : ''}{index + 1} / {journey.stops.length}</span></div>
    {detour ? <div className="tc-detour-question">
      <p><span>Your question</span><strong>{stop.question}</strong></p>
      <a href={resumeHref} data-trail-resume="true">Return to: {stop.title} <span aria-hidden="true">→</span></a>
    </div> : <div className="tc-stop-reminder">
      <p className="tc-stop-question"><span>Your question</span><strong>{stop.question}</strong></p>
      <details className="tc-task-reminder" key={`${journey.id}/${stop.id}`}>
        <summary>What to try <span aria-hidden="true">+</span></summary>
        <div><p>{stop.action}</p><p className="tc-task-boundary"><strong>Keep in mind:</strong> {stop.boundary}</p></div>
      </details>
    </div>}
  </nav>;
  return <section className="tc-continuation" aria-label="Continue your learning trail">
    <div><p className="ob-kicker">{journey.label} · {detour ? 'Exploring from' : 'Stop'} {index + 1} of {journey.stops.length}</p><h2>{detour ? 'Bring this back to your question.' : next ? 'Keep following the question.' : 'You reached the end of this trail.'}</h2><p>{detour ? stop.question : next ? next.question : 'Revisit a stop, try another path, or keep a question in your notes. Reaching this page does not mark a lesson as mastered.'}</p></div>
    <div className="tc-actions">{detour ? <a className="ob-button ob-button-primary" href={resumeHref} data-trail-resume="true">Return to: {stop.title} <span aria-hidden="true">→</span></a> : next && nextHref && <a className="ob-button ob-button-primary" href={nextHref} data-trail-next="true">Next stop: {next.title} <span aria-hidden="true">→</span></a>}<a className="ob-text-link" href={returnHref} data-leave-trail="true">Return to your trail →</a><a className="ob-text-link tc-exit" href={currentPath} data-leave-trail="true">Explore without a trail</a></div>
  </section>;
}
