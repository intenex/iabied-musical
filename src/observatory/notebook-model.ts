export type Position = 'unexamined' | 'persuasive' | 'unconvinced' | 'uncertain';
export interface Notebook {
  version: 1;
  positions: Record<string, Position>;
  reflections: string;
  completed: string[];
}
export const NOTEBOOK_KEY = 'iabied.observatory.notebook.v1';
export const blankNotebook = (): Notebook => ({ version: 1, positions: {}, reflections: '', completed: [] });
const safeId = /^[a-z0-9][a-z0-9-]{0,79}$/;
const positions = new Set<Position>(['unexamined', 'persuasive', 'unconvinced', 'uncertain']);

export function parseNotebook(raw: string | null): Notebook {
  if (!raw || raw.length > 100_000) return blankNotebook();
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return blankNotebook();
    const n = value as Partial<Notebook>;
    if (n.version !== 1) return blankNotebook();
    return {
      version: 1,
      positions: Object.fromEntries(Object.entries(n.positions && typeof n.positions === 'object' && !Array.isArray(n.positions) ? n.positions : {})
        .filter(([k, v]) => safeId.test(k) && k !== '__proto__' && positions.has(v)).slice(0, 100)),
      reflections: typeof n.reflections === 'string' ? n.reflections.slice(0, 12_000) : '',
      completed: Array.isArray(n.completed) ? [...new Set(n.completed.filter((x): x is string => typeof x === 'string' && safeId.test(x)))].slice(0, 100) : [],
    };
  } catch { return blankNotebook(); }
}

export function notebookText(n: Notebook, titles: Record<string, string> = {}): string {
  return ['THE OBSERVATORY — MY FIELD NOTES', '', 'These are my reflections, not a score or a diagnosis.', '',
    'ARGUMENTS', ...Object.entries(n.positions).map(([id, p]) => `${titles[id] ?? id}: ${p}`), '',
    'EXPERIMENTS EXPLORED', ...n.completed, '', 'MY NOTES', n.reflections || '(No notes yet.)', '',
    'Source: Backstage, the hands-on side of If Anyone Builds It, Everyone Dies: The Musical. The small experiments are illustrations, not predictions.'].join('\n');
}
