/**
 * The colours of No. 05 "Ice Cream" (shared by every section and hero; the
 * director owns this file). Colour means something here:
 *   - pink / mint / cream / chrome = the human world, the candy-chrome ad;
 *   - CHERENKOV = the AI and the AI's unknown "ice cream" (nothing else is this blue);
 *   - RED = WRONG stamps and the angry rung only.
 * See docs/storyboard-05.md › The idea, and › Colour and light arc.
 */
export const IC = {
  /** bubblegum pink (strawberry, lacquer, the title) */
  pink: '#FF8FC4',
  pinkDeep: '#F2559A',
  /** mint (mint chip, satin, the second gel) */
  mint: '#8FF0CF',
  mintDeep: '#2FC79C',
  /** cream paper, labels, vanilla */
  cream: '#FFF3E2',
  vanilla: '#F6E6C0',
  choc: '#5A3524',
  waffle: '#D39A57',
  /** Y2K accents (sparingly) */
  lilac: '#C7A6FF',
  butter: '#FFE27A',
  chrome: '#E6ECF4',
  /** freezer light (cold white LED) */
  freezer: '#EAF6FF',
  /** the void / night aisle */
  night: '#07090D',
  /** the AI, and the AI's ice cream. Only the AI's things are this colour. */
  cherenkov: '#3D7BFF',
  /** WRONG stamps, the angry rung */
  red: '#FF3B2F',
  /** shelf-tag ink */
  ink: '#1B1420',
} as const;
