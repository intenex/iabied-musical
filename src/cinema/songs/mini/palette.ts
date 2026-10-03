/**
 * The colours of No. 11 "Sable-Mini" (shared by every section and hero; the
 * director owns this file). Colour means something here
 * (docs/storyboard-11.md › Colour and light):
 *   - NIGHT room, city bokeh AMBER and TEAL = your room at 2 AM;
 *   - the ORB's pastel skin (LILAC, CORAL, PEARL) = Sable-mini, the friendly product;
 *   - CHERENKOV blue = Sable itself: the core under the skin, the smuggled
 *     slivers, every GPU on Earth at the end (the same blue as No. 10);
 *   - UI white/grey and chip green = the phone's interface (original, generic);
 *   - each medium switch has its own inks (datamosh, stained glass, banknote, pharmacy);
 *   - ASH = the bridge's grief: desaturate everything but the orb.
 */
export const MN = {
  /** your room at 2 AM */
  night: '#07060B',
  sheets: '#1A1824',
  amber: '#FFB36B',
  teal: '#2E7F86',
  /** the orb's skin */
  lilac: '#C7A6FF',
  coral: '#FF8FA3',
  pearl: '#FFF3F7',
  /** Sable itself */
  cherenkov: '#3D7BFF',
  core: '#E8F0FF',
  /** the phone's interface */
  uiWhite: '#F5F5F7',
  uiGrey: '#8E8E93',
  uiDark: '#1C1C1E',
  chip: '#34C759',
  link: '#5AA9FF',
  alert: '#FF453A',
  /** v1's datamoshed video */
  moshMagenta: '#FF2BD6',
  moshGreen: '#2BFF88',
  /** v2's chapel */
  ruby: '#B3122E',
  cobalt: '#1F3FBF',
  glassGold: '#E8B23A',
  /** v2's banknote intaglio */
  noteGreen: '#5E7A66',
  noteGrey: '#8A938C',
  notePaper: '#E9E6D6',
  /** the cure and the doctor */
  clinical: '#EAF4F4',
  pharmacy: '#2BA3A3',
  /** the bridge's grief */
  ash: '#1A1A1E',
} as const;
