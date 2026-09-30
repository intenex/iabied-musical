import type { VideoDef } from '../motion/video.ts';

/** lazy registry of code-rendered music videos */
export const VIDEOS: Record<string, () => Promise<VideoDef>> = {
  lab: () => import('./lab/video.ts').then((m) => m.default),
  'grown-not-crafted': () => import('./grown-not-crafted/video.ts').then((m) => m.default),
};
