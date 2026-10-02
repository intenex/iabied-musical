/**
 * The colours of No. 07 "Hopes and Copes" (shared by every section and hero;
 * the director owns this file). Colour means something here
 * (docs/storyboard-07.md › The look):
 *   - LAMP, PAPER, MAHOGANY, BRASS = the human world (the office, the letters);
 *   - INK = the letterpress hopes;
 *   - STAMP (vermilion) = the debunker's verdicts, the hopes failing;
 *   - CHERENKOV = the machine and nothing else (the door, its spill, what it
 *     makes with 100 W, its favourite things, the coda lattice, the last burn);
 *   - HEAT = the interlude only, the planet running hot.
 */
export const HC = {
  /** the banker's lamp: warm key light */
  lamp: '#FFC27A',
  lampHot: '#FFE2B0',
  /** the green glass shade */
  shade: '#2F6B4A',
  /** laid paper, letterpress cards */
  paper: '#EFE6D2',
  paperShadow: '#C9BC9F',
  /** letterpress ink */
  ink: '#16120E',
  /** the debunker's stamp ink */
  stamp: '#C8321F',
  stampDeep: '#7E1A10',
  /** mahogany, leather blotter, brass */
  mahogany: '#4A2416',
  leather: '#244A35',
  brass: '#C9A45C',
  /** the theatre: red card curtain, gilt */
  curtain: '#8E1B1B',
  gilt: '#D8B25A',
  /** the night room */
  night: '#07080C',
  /** the machine, and nothing else */
  cherenkov: '#3D7BFF',
  /** the interlude's heat */
  heat: '#FF6A1F',
} as const;
