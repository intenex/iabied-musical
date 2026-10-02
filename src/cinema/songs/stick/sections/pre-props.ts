import * as THREE from 'three';
import { CodexCard, CODEX, cr, type Pen, type P2 } from '../../../heroes/ps-codex.ts';

/**
 * Builder B's codex props for pre and ch1, painted with builder A's codex pen
 * (heroes/ps-codex.ts) so they belong to the same hand-drawn world:
 *   driftwoodStick  the skeptic's mocking stick ("A stick!"): a crooked bleached branch
 */

/** a crooked driftwood branch, 0.95 m, held at its thick end (the card's anchor); it points along +x */
export function driftwoodStick(cin: { envMap: THREE.Texture }) {
  return new CodexCard(cin, {
    box: [-6, -6, 100, 8],
    anchor: [0, 0],
    res: 8,
    seed: 81,
    paint(pen: Pen) {
      // the branch: a tapering, slightly crooked band
      const top: P2[] = [];
      const bot: P2[] = [];
      for (let i = 0; i <= 12; i++) {
        const x = (i / 12) * 96;
        const y = 1.6 * Math.sin(i * 0.9) + (i > 7 ? (i - 7) * 0.5 : 0);
        const w = 2.6 - 1.7 * (i / 12);
        top.push([x, y + w]);
        bot.push([x, y - w]);
      }
      const body = cr([...top, ...bot.reverse()], true, 4);
      pen.fill(body, '#CDBB98', 0.9);
      // a knot and a stub twig
      pen.fill(cr([[38, 1.4], [44, 6.4], [46, 6], [41, 1.2]]), '#CDBB98', 0.7);
      pen.ink(cr([[22, -0.6], [25, 0.8], [27, -0.4], [24, -1.6]]), 0.6, true);
      // grain lines
      pen.ink([[6, 0.6], [30, 1.6], [52, 0.2]], 0.35);
      pen.ink([[60, 1.0], [80, 2.6]], 0.3);
      void CODEX;
    },
  });
}
