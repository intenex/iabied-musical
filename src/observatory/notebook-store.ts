import { useSyncExternalStore } from 'react';
import { blankNotebook, NOTEBOOK_KEY, parseNotebook, type Notebook, type Position } from './notebook-model.ts';
export type { Notebook, Position } from './notebook-model.ts';

let durable = true;
let value: Notebook;
try { value = parseNotebook(localStorage.getItem(NOTEBOOK_KEY)); }
catch { value = blankNotebook(); durable = false; }
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const emit = () => listeners.forEach(f => f());
function save(next: Notebook) {
  value = parseNotebook(JSON.stringify(next));
  try { localStorage.setItem(NOTEBOOK_KEY, JSON.stringify(value)); durable = true; }
  catch { durable = false; }
  emit();
}
if (typeof window !== 'undefined') window.addEventListener('storage', e => {
  if (e.key === NOTEBOOK_KEY || e.key === null) { value = parseNotebook(e.newValue); emit(); }
});
export const useNotebook = () => useSyncExternalStore(subscribe, () => value);
export const useDurableNotebook = () => useSyncExternalStore(subscribe, () => durable);
/** Read current save status before an automatic page refresh. */
export const isNotebookDurable = () => durable;
export const setClaimPosition = (id: string, position: Position) => save({ ...value, positions: { ...value.positions, [id]: position } });
export const updateReflection = (reflections: string) => save({ ...value, reflections });
export const completeExperiment = (id: string) => { if (!value.completed.includes(id)) save({ ...value, completed: [...value.completed, id] }); };
export function resetNotebook() {
  value = blankNotebook();
  try { localStorage.removeItem(NOTEBOOK_KEY); durable = true; }
  catch { durable = false; }
  emit();
}
