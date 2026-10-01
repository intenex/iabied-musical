/**
 * The colours of No. 06 "Correct Nest" (shared by every section and hero; the
 * director owns this file). Colour means something here:
 *   - EMBER (warm amber) = a correct nest, the birds' heart, our destination;
 *   - INK (cool grey) = an incorrect nest;
 *   - CHERENKOV = only the mind grown from numbers on Earth (bridge, final chorus);
 *   - no red anywhere: this song has no menace.
 * See docs/storyboard-06.md › The idea.
 */
export const CN = {
  /** a correct nest's inner glow, the warm star */
  ember: '#FFB45A',
  emberHot: '#FFD9A0',
  /** an incorrect nest, cold stone */
  ink: '#8C95A3',
  /** moonlight, the night sky */
  moon: '#C9D6EE',
  night: '#05070D',
  sky: '#0B1426',
  /** dewy grass, stone */
  grass: '#3E5A3A',
  stone: '#9A9286',
  /** aged brass (the mind-instrument) */
  brass: '#C7A15A',
  /** margin-note ink (the mathematician's hairline notes) */
  note: '#E9E2D2',
  /** the mind grown from numbers, and nothing else */
  cherenkov: '#3D7BFF',
} as const;
