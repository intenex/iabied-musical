import type { Section } from './routing.ts';

/**
 * Each room's code, loaded on demand. App.tsx makes its lazy rooms from these, and links prefetch them on hover,
 * focus or touch (and the likely next rooms when the browser is idle), so a room is usually already here when
 * you open it.
 */
export const loadExperiments = () => import('./Experiments.tsx');
export const loadAtlas = () => import('./ArgumentAtlas.tsx');
export const loadGuide = () => import('./Guide.tsx');
export const loadResearch = () => import('./ResearchRoom.tsx');
export const loadReading = () => import('./ReadingRoom.tsx');
export const loadFrontier = () => import('./FrontierRooms.tsx');
export const loadReflection = () => import('./ReflectionRooms.tsx');
export const loadWorkshop = () => import('./NeuralWorkshop.tsx');
export const loadAudit = () => import('./neural/AuditSelectionLab.tsx');
export const loadJourney = () => import('./Journey.tsx');
export const loadProgress = () => import('./LearningProgress.tsx');

const LOADERS: Partial<Record<Section, () => Promise<unknown>>> = {
  wish: loadExperiments, deployment: loadExperiments,
  map: loadAtlas, objections: loadAtlas,
  guide: loadGuide, research: loadResearch, sources: loadReading,
  mirror: loadFrontier, treaty: loadFrontier,
  court: loadReflection, future: loadReflection,
  learn: loadWorkshop, journey: loadJourney, progress: loadProgress,
};

/** the rooms whose first screen costs the most to fetch: idle prefetch skips them on slow or metered connections */
const HEAVY = new Set<Section>(['learn', 'research']);

const started = new Map<() => Promise<unknown>, Promise<unknown>>();

function frugal(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (c.saveData === true || /(^|-)2g$|^3g$/.test(c.effectiveType ?? ''));
}

/** Start fetching a room's code. `idle` prefetches are skipped for heavy rooms on a slow or metered connection. */
export function prefetchRoom(section: Section, idle = false): Promise<unknown> {
  const load = LOADERS[section];
  if (!load) return Promise.resolve();
  const running = started.get(load);
  if (running) return running;
  if (idle && (frugal() || HEAVY.has(section))) return Promise.resolve();
  const p = load().catch(() => { started.delete(load); });
  started.set(load, p);
  return p;
}

/** the section a Backstage link leads to, or null */
export function sectionOfHref(href: string | null): Section | null {
  const m = href ? /^#\/([a-z]+)/.exec(href) : null;
  return m && m[1] in LOADERS ? (m[1] as Section) : null;
}

/** Once the browser is idle, prefetch these rooms one after another (cheap ones only). */
export function prefetchWhenIdle(sections: Section[]) {
  const queue = [...sections];
  const idle = (cb: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 4000 }) : setTimeout(cb, 1500));
  const next = () => {
    const s = queue.shift();
    if (!s) return;
    prefetchRoom(s, true).then(() => idle(next));
  };
  idle(next);
}
