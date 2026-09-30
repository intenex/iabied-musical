import { C, mixHex, rgbf } from '../palette.ts';
import type { Stage } from '../stage.ts';

/**
 * Theme: which "stock" we're printing on. `night` 0 = bone paper with dark
 * ink; 1 = black stock with light ink. Components read colors from here so
 * any scene can crossfade between paper and night.
 */
export interface Theme {
  night: number;
  paper: string;
  ink: string;
  inkSoft: string;
  dim: string;
  hair: string;
}

export function theme(night: number): Theme {
  const n = Math.max(0, Math.min(1, night));
  return {
    night: n,
    paper: mixHex(C.bone, C.night, n),
    ink: mixHex(C.ink, C.nightInk, n),
    inkSoft: mixHex(C.inkSoft, '#B9B5AA', n),
    dim: mixHex(C.graphite, C.nightDim, n),
    hair: mixHex(C.hair, '#2A3140', n),
  };
}

export function applyTheme(s: Stage, th: Theme) {
  s.P.paper = rgbf(th.paper);
  s.P.night = th.night;
  // night stock shows less paper tooth, more grain
  s.P.paperTex = 1 - th.night * 0.55;
  s.P.grain = 0.05 + th.night * 0.035;
  s.P.inkGrit = 0.55 - th.night * 0.3;
}
