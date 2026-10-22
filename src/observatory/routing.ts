import {isPracticeId} from './practice-paths.ts';
import {isReceiptQuestionId} from './receipt-question-ids.ts';
import {incidentInferenceContext, type IncidentInferenceContext} from './incident-inference-model.ts';
export const sections = ['home', 'wish', 'deployment', 'map', 'objections', 'notebook', 'sources', 'guide', 'research', 'mirror', 'treaty', 'court', 'future', 'learn', 'progress', 'journey'] as const;
export type Section = typeof sections[number];
export type Route = { section: Section; id?: string; journey?: string; stop?: string; practice?: string; question?: string } & Partial<IncidentInferenceContext>;
export function parseRoute(hash: string): Route {
  const [path, search = ''] = hash.replace(/^#\/?/, '').split('?');
  const [section = '', rawId] = path.split('/');
  const params = new URLSearchParams(search);
  const contextId = (key: string) => { const value = params.get(key); return value && /^[a-z][a-z0-9-]{0,79}$/.test(value) ? value : undefined; };
  let id: string | undefined;
  try { id = rawId ? decodeURIComponent(rawId).slice(0, 80) : undefined; } catch { id = undefined; }
  const practice=params.get('practice')??undefined;
  const question=params.get('question')??undefined;
  const incident=incidentInferenceContext({incident:params.get('incident')??undefined,inference:params.get('inference')??undefined,evidence:params.get('evidence')??undefined});
  const context = { ...(contextId('journey') ? { journey: contextId('journey') } : {}), ...(contextId('stop') ? { stop: contextId('stop') } : {}), ...(isPracticeId(practice)?{practice}:{}), ...(isReceiptQuestionId(question)?{question}:{}), ...incident };
  if (section === 'lab') return { section: id === 'deployment' || id === 'oversight' ? 'deployment' : 'wish', ...context };
  return { section: sections.includes(section as Section) ? section as Section : 'home', id, ...context };
}

/** Navigation context only: never records completion or changes the learning log. */
export function journeyHref(href: string, journey: string, stop: string) {
  if (!href.startsWith('#/')) return href;
  const [path, search = ''] = href.split('?');
  const params = new URLSearchParams(search);
  params.set('journey', journey); params.set('stop', stop);
  return `${path}?${params.toString()}`;
}
/** The only return destination is the allowlisted practice question; arbitrary URLs are ignored. */
export function practiceHref(href:string,practice:string|undefined){
  if(!href.startsWith('#/')||!isPracticeId(practice))return href;
  const [path,search='']=href.split('?');
  const params=new URLSearchParams(search);params.set('practice',practice);
  return `${path}?${params.toString()}`;
}
export function navigate(section: string, id?: string, context?: Pick<Route, 'journey' | 'stop' | 'practice'>) {
  const route = parseRoute(`#/${section}/${id ? encodeURIComponent(id) : ''}`);
  const href = route.section === 'home' ? '#/' : `#/${route.section}${route.id ? `/${encodeURIComponent(route.id)}` : ''}`;
  const withJourney=context?.journey && context.stop ? journeyHref(href, context.journey, context.stop) : href;
  location.hash = practiceHref(withJourney,context?.practice);
}
