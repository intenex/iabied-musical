import type { VideoDef } from '../motion/video.ts';
import { BOOK_IDS, SIDE_IDS } from '../show/stage/book-ids.ts';

/** lazy registry of code-rendered music videos */
export const VIDEOS: Record<string, () => Promise<VideoDef>> = {
  lab: () => import('./lab/video.ts').then((m) => m.default),
  'grown-not-crafted': () => import('./grown-not-crafted/video.ts').then((m) => m.default),
  // the Cinema (3D, offline-quality) rebuild
  'grown-3d': () => import('../cinema/songs/grown/video.ts').then((m) => m.default as unknown as VideoDef),
  'easy-3d': () => import('../cinema/songs/easy/video.ts').then((m) => m.default as unknown as VideoDef),
  'andyet-3d': () => import('../cinema/songs/andyet/video.ts').then((m) => m.default as unknown as VideoDef),
  'gohard-3d': () => import('../cinema/songs/gohard/video.ts').then((m) => m.default as unknown as VideoDef),
  'icecream-3d': () => import('../cinema/songs/icecream/video.ts').then((m) => m.default as unknown as VideoDef),
  'nest-3d': () => import('../cinema/songs/nest/video.ts').then((m) => m.default as unknown as VideoDef),
  'hopes-3d': () => import('../cinema/songs/hopes/video.ts').then((m) => m.default as unknown as VideoDef),
  'stick-3d': () => import('../cinema/songs/stick/video.ts').then((m) => m.default as unknown as VideoDef),
  'quiz-3d': () => import('../cinema/songs/quiz/video.ts').then((m) => m.default as unknown as VideoDef),
  'sixteen-3d': () => import('../cinema/songs/sixteen/video.ts').then((m) => m.default as unknown as VideoDef),
  'mini-3d': () => import('../cinema/songs/mini/video.ts').then((m) => m.default as unknown as VideoDef),
  'world-3d': () => import('../cinema/songs/world/video.ts').then((m) => m.default as unknown as VideoDef),
  'try-3d': () => import('../cinema/songs/try/video.ts').then((m) => m.default as unknown as VideoDef),
  'pc-3d': () => import('../cinema/songs/pc/video.ts').then((m) => m.default as unknown as VideoDef),
  'gold-3d': () => import('../cinema/songs/gold/video.ts').then((m) => m.default as unknown as VideoDef),
  'alarm-3d': () => import('../cinema/songs/alarm/video.ts').then((m) => m.default as unknown as VideoDef),
  'ladder-3d': () => import('../cinema/songs/ladder/video.ts').then((m) => m.default as unknown as VideoDef),
  'shut-3d': () => import('../cinema/songs/shut/video.ts').then((m) => m.default as unknown as VideoDef),
  'life-3d': () => import('../cinema/songs/life/video.ts').then((m) => m.default as unknown as VideoDef),
};

// the show's book scenes (show/book/*.md, src/show/stage): each renders like a film
for (const id of [...BOOK_IDS, ...SIDE_IDS]) VIDEOS[id] = () => import('../show/stage/scene-video.ts').then((m) => m.sceneVideo(id) as unknown as Promise<VideoDef>);
