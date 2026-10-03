/**
 * The colours of No. 10 "Sixteen Hours" (shared by every section and hero; the
 * director owns this file). Colour means something here
 * (docs/storyboard-10.md › Colour and light):
 *   - NIGHT, AISLE, STEEL = the GPU hall at night;
 *   - CHERENKOV blue (core CORE) = Sable's thinking: every light trail and every
 *     light-painted word (the machine blue of Nos. 03, 07, 08, 09);
 *   - VIOLET = Sable's NEW language after hour one (trails shift toward it as
 *     their shapes change);
 *   - SEED amber = the seeds Sable plants in its answers, and nothing else;
 *   - LOG green, PAPER, BAR, INK = Galvanic's view: the printer, the panel, "all clear";
 *   - ALARM red = an alarm actually ringing (only in training flashbacks);
 *   - SAFELIGHT = the darkroom;
 *   - GOLD = the famous problem (the Riemann critical line, Q.E.D.);
 *   - DAWN → SUNRISE = the morning: the run is over.
 */
export const SH = {
  /** the hall at night */
  night: '#05070D',
  aisle: '#0B2A33',
  steel: '#1A2129',
  steelLit: '#3A4652',
  standby: '#FF2A1F',
  /** Sable's thinking */
  cherenkov: '#3D7BFF',
  core: '#E8F0FF',
  violet: '#7A4DFF',
  violetHot: '#D9C9FF',
  /** the seeds */
  seed: '#FFB547',
  seedHot: '#FFE7B8',
  /** Galvanic's view */
  logGreen: '#3DFF7A',
  logGreenDim: '#1E7A3E',
  paper: '#E6EFE1',
  bar: '#C4E3CA',
  ink: '#1A1D1A',
  /** an alarm ringing (training flashbacks only) */
  alarm: '#FF3B2F',
  /** the darkroom */
  safelight: '#FF4A1A',
  /** the famous problem */
  gold: '#FFD877',
  goldDeep: '#B8862A',
  /** the morning */
  dawn: '#9FC3FF',
  sunrise: '#FFE2B8',
  /** stars through the skylight */
  star: '#F4F1FF',
} as const;
