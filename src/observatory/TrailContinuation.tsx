import { journeyContext } from './journey-context.ts';
import type { Route } from './routing.ts';
import './trail-continuation.css';

export function TrailContinuation({ route, compact = false }: { route: Route; compact?: boolean }) {
  const context = journeyContext(route);
  if (!context) return null;
  const { journey, stop, index, next, returnHref, nextHref } = context;
  const currentPath = `#/${route.section}${route.id ? `/${encodeURIComponent(route.id)}` : ''}`;
  const detour = currentPath !== stop.href;
  if (compact) return <nav className="tc-breadcrumb" aria-label="Your current learning trail"><a href={returnHref} data-leave-trail="true">← Your trail: {journey.label}</a><span>{detour ? 'From ' : ''}{index + 1} / {journey.stops.length}</span></nav>;
  return <section className="tc-continuation" aria-label="Continue your learning trail">
    <div><p className="ob-kicker">{journey.label} · {detour ? 'Exploring from' : 'Stop'} {index + 1} of {journey.stops.length}</p><h2>{next ? 'Keep following the question.' : 'You reached the end of this trail.'}</h2><p>{next ? next.question : 'Revisit a stop, try another path, or keep a question in your notes. Reaching this page does not mark a lesson as mastered.'}</p></div>
    <div className="tc-actions">{next && nextHref && <a className="ob-button ob-button-primary" href={nextHref} data-trail-next="true">Next stop: {next.title} <span aria-hidden="true">→</span></a>}<a className="ob-text-link" href={returnHref} data-leave-trail="true">Return to your trail →</a><a className="ob-text-link tc-exit" href={currentPath} data-leave-trail="true">Explore without a trail</a></div>
  </section>;
}
