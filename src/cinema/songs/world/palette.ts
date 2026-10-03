/**
 * The colours of No. 12 "The World Doesn't End When You Die" (shared by every
 * section and hero; the director owns this file). Woodblock pigments
 * (docs/storyboard-12.md › Colour and light):
 *   - PRUSSIAN blue (the Berlin blue Hokusai loved) and its bokashi to PALE;
 *   - VERMILION = the seal and the sun;
 *   - SUMI black = the keyblock line; WASHI = the paper;
 *   - LEAF green, OCHRE, ROSE (dawn) = the living view;
 *   - heat = a progressive bleaching of the blue toward white and ochre;
 *   - the end = black ink taking over the sheet;
 *   - MACHINE light = the series' Cherenkov blue, used sparingly (the probes,
 *     the claimed stars, the inside of the mind in v2).
 */
export const WD = {
  prussian: '#1F3A68',
  prussianPale: '#A9BCD6',
  vermilion: '#D9472B',
  sumi: '#1A1714',
  washi: '#F1E8D4',
  washiShade: '#E2D6BC',
  leaf: '#5E7D3A',
  ochre: '#C79A3B',
  rose: '#E8A7A0',
  /** heat: the blue bleached toward white and ochre */
  bleach: '#F4EEDF',
  /** the end: black ink over the sheet */
  ink: '#0E0C0A',
  /** machine light (sparingly) */
  cherenkov: '#3D7BFF',
  /** the star atlas (bd): copper-plate ink and hand-colouring */
  atlasInk: '#2A2420',
  atlasWash: '#C9B27A',
  atlasNight: '#1B2238',
} as const;
