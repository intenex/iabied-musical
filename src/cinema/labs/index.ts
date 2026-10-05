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
};
