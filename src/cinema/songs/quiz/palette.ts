/**
 * The colours of No. 09 "Could a Superintelligence Do That?" (shared by every
 * section and hero; the director owns this file). Colour means something here
 * (docs/storyboard-09.md › The look):
 *   - BLACK, TURQUOISE, TANGERINE, CREAM = the 1960s show itself;
 *   - GOLD and BULB = the hostess, the bulbs, YES, every correct answer (DING);
 *   - BUZZ red = WRONG: the buzzer, the skeptic's NO (and nothing else);
 *   - BRASS = the proof plaques and THE FLOOR;
 *   - CHERENKOV blue = intelligence: the mind in the computer, the AlphaFold
 *     ribbon (the same machine blue as Nos. 03, 07, 08), and nothing else;
 *   - PHOSPHOR green = instruments (oscilloscope, viewfinders);
 *   - DAYLIGHT and GRASS = nature's factories (v3, bonus);
 *   - NEWSPRINT and SEPIA = 2008, the past (br1).
 */
export const QZ = {
  /** the studio: void, the mirror floor, lacquer and trim */
  black: '#07080C',
  floor: '#0B0C10',
  turquoise: '#1E8C8A',
  turquoiseDeep: '#0F4F55',
  tangerine: '#F26A2E',
  cream: '#F3E7CF',
  /** the hostess, the bulbs, YES, DING */
  gold: '#E8B33A',
  goldHot: '#FFD877',
  bulb: '#FFD9A0',
  /** the skeptic's suit and tie */
  tweed: '#6B4A2E',
  bowtie: '#B0212B',
  /** WRONG (the buzzer) */
  buzz: '#E0242F',
  /** the proof plaques and THE FLOOR */
  brass: '#B98A3A',
  brassDeep: '#6E4E1E',
  /** intelligence (and nothing else) */
  cherenkov: '#3D7BFF',
  cherenkovHot: '#CFE6FF',
  /** instruments */
  phosphor: '#5DFF9A',
  led: '#39FF6A',
  /** nature's factories */
  daylight: '#FFF4D6',
  grass: '#4E9A3A',
  leaf: '#2F7A2E',
  bark: '#5A3E26',
  /** ball-and-stick models (CO2: a black carbon, two red oxygens) */
  carbon: '#1C1C1C',
  oxygen: '#D8343A',
  /** 2008 */
  newsprint: '#E9E2D0',
  sepia: '#2A2018',
} as const;
