export type EntryAnimal = 'wolf' | 'dog';
export type EntryGround = 'snow' | 'grass';
export type EntryScene = { animal: EntryAnimal; ground: EntryGround };
export type EntryClue = 'animal' | 'background';
export const ENTRY_ORIGINAL: readonly EntryScene[] = [{ animal: 'wolf', ground: 'snow' }, { animal: 'dog', ground: 'grass' }];
/** Authored illustrations and two explicit rules. No training or model inference. */
export function entryTransferScenes(choice: string): readonly EntryScene[] {
  if (choice === 'a') return ENTRY_ORIGINAL.map(scene => ({ ...scene, ground: scene.ground === 'snow' ? 'grass' : 'snow' }));
  if (choice === 'b') return [{ animal: 'wolf', ground: 'snow' }, { animal: 'wolf', ground: 'snow' }];
  return ENTRY_ORIGINAL;
}
export function entryTransferAnswer(scene: EntryScene, clue: EntryClue): EntryAnimal {
  return clue === 'animal' ? scene.animal : scene.ground === 'snow' ? 'wolf' : 'dog';
}
export function entryTransferScore(scenes: readonly EntryScene[], clue: EntryClue): number {
  return scenes.filter(scene => entryTransferAnswer(scene, clue) === scene.animal).length;
}
