import {getPracticePath} from './practice-paths.ts';
import {type Route} from './routing.ts';
import './learning.css';

/** Navigation only: leaving an activity never records an attempt or reveals its answer. */
export function PracticeReturn({route}:{route:Route}) {
  const path=getPracticePath(route.practice);
  if(!path||route.section==='progress')return null;
  return <aside className="ob-practice-return" aria-label="Return to your practice question">
    <p><span>Practice detour</span><strong>{path.label}</strong></p>
    <a className="ob-text-link" href={`#/progress/${route.practice}?practice=${route.practice}`}>Return to your prediction <span aria-hidden="true">→</span></a>
  </aside>;
}
