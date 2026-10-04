/**
 * The colours of No. 16 "I Don't Want to Be Alarmist" (shared by every section
 * and hero; the director owns this file). Colour means something here
 * (docs/storyboard-16.md › Colour and light):
 *   - SILVER (hi, mid, lo) = the nitrate print: author every material on film in these tones, never in colour;
 *   - the TINTS (amber, night, sepia, rose) = the period's dye-bath code, one per shot:
 *     amber = interiors and lamplight, night = night, sepia = daylight history, rose = the fire scenes;
 *   - READING red = THE READING, the gauge's red needle, stencil-coloured: nothing else on film is ever red;
 *   - FLAME / FIRE WHITE = the fire (stencil on film, real HDR fire in the house); SMOKE, EMBER;
 *   - VELVET, GILT, PLASTER, HOUSE DARK, STAR = THE TRANQUIL as a physical room; BEAM = the projector and the
 *     follow-spot (carbon arc: cool white); EXIT = the red glass EXIT signs (live house only);
 *   - NEWSPRINT, PRESS INK = THE EVENING UNDERSTATEMENT; SLIDE dyes = lantern-slide hand-tints only;
 *   - LINE = the bridge's white-line cartoon; BRASS, ENAMEL = the gauge's case and face.
 */
export const AL = {
  // the print
  silverHi: '#EEEAE0',
  silverMid: '#8E8A82',
  silverLo: '#121110',
  // tints and toning (whole-shot dye baths)
  amber: '#E6B068',
  night: '#5A78A8',
  sepia: '#A47A4C',
  rose: '#C8584A',
  // stencil colours (the only hues that survive in the print)
  reading: '#D8322A',
  flame: '#F28C28',
  // fire
  fireWhite: '#FFE3A6',
  ember: '#FF9A3A',
  smoke: '#3B3632',
  // the house
  velvet: '#6A1018',
  velvetLit: '#9A2028',
  gilt: '#C8A048',
  giltDark: '#5E4518',
  plaster: '#D9CDB4',
  beam: '#DCE4EE',
  houseDark: '#08070A',
  star: '#FFD9A0',
  exit: '#E0402A',
  // the press and the slides
  newsprint: '#E9E1CC',
  ink: '#1B1917',
  slideRose: '#D97A7A',
  slideLemon: '#EAD27A',
  slideSky: '#7FA8C8',
  slideMint: '#8CC4A4',
  // the bridge's line
  line: '#F2F0EA',
  // the gauge
  brass: '#B8914A',
  enamel: '#EFE8D6',
} as const;
