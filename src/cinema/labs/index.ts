import type { Cinema } from '../cinema.ts';

/** A look-dev lab: one hero asset on its own, rendered at full quality. */
export interface Lab {
  duration: number;
  setup(cin: Cinema): void | Promise<void>;
  frame(cin: Cinema, t: number): void;
}

export const LABS: Record<string, () => Promise<Lab>> = {
  shoggoth: () => import('./shoggoth-lab.ts').then((m) => m.default),
  masks: () => import('./masks-lab.ts').then((m) => m.default),
  // the show's book scenes: four candidate looks (docs/16-the-show.md › Look-dev)
  'look-toy': () => import('./look-toy.ts').then((m) => m.default),
  'look-toy-set': () => import('./look-toy-set.ts').then((m) => m.default),
  'look-toy-face': () => import('./look-toy-face.ts').then((m) => m.default),
  'look-toy-hands': () => import('./look-toy-hands.ts').then((m) => m.default),
  'look-toy-lips': () => import('./look-toy-lips.ts').then((m) => m.default), // r3:lips
  'look-clearline': () => import('./look-clearline.ts').then((m) => m.default),
  'look-vector': () => import('./look-vector.ts').then((m) => m.default),
  'look-lumen': () => import('./look-lumen.ts').then((m) => m.default),
};
