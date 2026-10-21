export const sections = ['home', 'wish', 'deployment', 'map', 'objections', 'notebook', 'sources', 'guide', 'research', 'mirror', 'treaty', 'court', 'future', 'learn', 'progress', 'journey'] as const;
export type Section = typeof sections[number];
export type Route = { section: Section; id?: string };
export function parseRoute(hash: string): Route {
  const [section = '', rawId] = hash.replace(/^#\/?/, '').split('/');
  let id: string | undefined;
  try { id = rawId ? decodeURIComponent(rawId).slice(0, 80) : undefined; } catch { id = undefined; }
  if (section === 'lab') return { section: id === 'deployment' || id === 'oversight' ? 'deployment' : 'wish' };
  return { section: sections.includes(section as Section) ? section as Section : 'home', id };
}
export function navigate(section: string, id?: string) {
  const route = parseRoute(`#/${section}/${id ? encodeURIComponent(id) : ''}`);
  location.hash = route.section === 'home' ? '#/' : `#/${route.section}${route.id ? `/${encodeURIComponent(route.id)}` : ''}`;
}
