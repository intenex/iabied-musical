/**
 * The colours of No. 18 "Shut It Down" (shared by every section and hero; the
 * director owns this file). Colour means something here (docs/storyboard-18.md
 * › Colour and light):
 *   - NIGHT, CONCRETE, SEAT, FIELD, TRACK = the floodlit concrete bowl at night;
 *     FLOOD (metal-halide white) and FLOOD WARM = the floodlights, the only key light;
 *   - the CARDS are the stunt's colour set (matte card stock, two-sided, printed with the seat number on the back):
 *       RED = the chant and every NO, ILLEGAL and DO NOT PUBLISH (stop);
 *       CHIP blue = AI chips only (the house colour for intelligence);
 *       the SEAL colours (GOLD, GREEN, ORANGE, VIOLET, with WHITE) = the nations: their observers' rings and treaty
 *         seals (always several at once, never two sides);
 *       BLACK = DIES and the dark; WHITE = the paper itself, neutral;
 *       SEA and LAND = the whole world breathing (each chorus's last line; strongest in chorus 3);
 *   - BOARD green, PLATE white, BOARD YELLOW = the hand-operated scoreboard (the count and the captions);
 *   - STOCK, INK, PRINT RED = the instruction card under each seat;
 *   - TORCH = the phone torches in the crowd (the quarter: people seeing each other).
 * Never the finale's dawn (No. 19's).
 */
export const SD = {
  // the bowl at night
  night: '#060912',
  skyGlow: '#141C2E',
  concrete: '#615E58',
  concreteDark: '#2A2C30',
  seat: '#3A3F48',
  rail: '#B9BCC2',
  field: '#1E3A22',
  track: '#7A3A28',
  flood: '#F4F6FF',
  floodWarm: '#FFE9C8',
  haze: '#9AA6BF',
  // the card stunt's colour set (matte card stock under floodlight)
  cardRed: '#D7262B',
  cardWhite: '#F2EEE4',
  cardBlack: '#141416',
  cardChip: '#2F6BFF',
  cardGold: '#F2C230',
  cardGreen: '#2E9E5B',
  cardOrange: '#F07A22',
  cardViolet: '#7A4FC2',
  cardSea: '#1F4E9A',
  cardLand: '#4F9A4A',
  /** the stencilled seat number on every card's back */
  cardBackInk: '#55575C',
  // the hand-operated scoreboard
  board: '#1F3B2E',
  boardShadow: '#0F1D17',
  plate: '#F3F0E6',
  boardYellow: '#F2C230',
  // the instruction card under each seat
  stock: '#F4F1E8',
  ink: '#1A1A1C',
  printRed: '#C42A20',
  // the crowd
  torch: '#FFF8EE',
} as const;
