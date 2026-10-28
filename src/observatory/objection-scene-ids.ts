/** Which objections have a hands-on scene (ObjectionScenes.tsx); kept apart so the doubts room can ask without loading the scenes. */
export const OBJECTION_SCENE_IDS = new Set(['bounded-agency', 'physical-friction', 'distributed-defense', 'slow-feedback', 'satiation', 'scaling-ceiling', 'iteration', 'certainty', 'moral-learning']);
export const hasObjectionScene = (id: string) => OBJECTION_SCENE_IDS.has(id);
