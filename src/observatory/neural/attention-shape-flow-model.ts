import type { RetrievalExample, learnedAttentionForward } from './learned-attention-model.ts';

type Trace = ReturnType<typeof learnedAttentionForward>;
export type ShapeFlowPoint = { x: number; y: number };
export type AttentionShapeRoute = {
  slot: number; key: number; shape: number; amount: number;
  from: ShapeFlowPoint; to: ShapeFlowPoint; path: string;
};

/** Each fixed one-hot value writes its own share into its named output tray.
 * The geometry is presentation only; no rounding or replay can change the mix. */
export function attentionShapeRoutes(scene: RetrievalExample, trace: Trace): AttentionShapeRoute[] {
  return scene.tokens.map((token, slot) => {
    const from = { x: 100 + slot * 200, y: 0 };
    const to = { x: 100 + token.value * 200, y: 150 };
    return {
      slot, key: token.key, shape: token.value,
      amount: trace.weights[slot] * trace.values[slot][token.value],
      from, to,
      path: `M${from.x} 0C${from.x} 62 ${to.x} 88 ${to.x} 150`,
    };
  });
}

export function attentionShapePoint(route: AttentionShapeRoute, progress: number): ShapeFlowPoint {
  const t = Math.max(0, Math.min(1, progress)), inverse = 1 - t;
  return {
    x: inverse ** 3 * route.from.x + 3 * inverse ** 2 * t * route.from.x + 3 * inverse * t ** 2 * route.to.x + t ** 3 * route.to.x,
    y: 3 * inverse ** 2 * t * 62 + 3 * inverse * t ** 2 * 88 + t ** 3 * 150,
  };
}

/** A nonzero contribution must never be printed as zero (or as certainty). */
export function attentionShapePercent(value: number): string {
  if (value > 0 && value < .0005) return '<0.1%';
  if (value < 1 && value >= .9995) return '>99.9%';
  return `${(value * 100).toFixed(1)}%`;
}
