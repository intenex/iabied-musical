/**
 * The colours of No. 08 "Point a Stick" (shared by every section and hero;
 * the director owns this file). Colour means something here
 * (docs/storyboard-08.md › The look):
 *   - AMATE + INK = the codex world, what we know;
 *   - the codex paints (cochineal, turquoise, maize, jade, cotton) = people,
 *     canoes, glyphs;
 *   - FIRE = the lit circle, known rules;
 *   - NIGHT = the dark, what we don't know;
 *   - LATTICE = the ship, the stick, the mind: the thing from outside (the same
 *     machine blue as No. 07), and nothing else;
 *   - FROST = the fridge's cold (v2a only).
 */
export const PS = {
  /** bark paper (amate) and its darker fibres */
  amate: '#C9A46A',
  amateDeep: '#8E6B3E',
  amateLight: '#E3C995',
  /** codex contour ink */
  ink: '#17110B',
  /** codex paints */
  cochineal: '#B8322A',
  turquoise: '#2E9C9A',
  mayaBlue: '#3F8FB5',
  maize: '#E2B23C',
  jade: '#4F8F5A',
  cotton: '#EFE7D6',
  obsidian: '#0D0B10',
  /** the lit circle */
  fire: '#FF8A2A',
  fireHot: '#FFD08A',
  ember: '#C2410C',
  /** the dark, the paper sea at night, moonlight */
  night: '#0E1426',
  sea: '#16304F',
  seaDeep: '#0A1A30',
  moon: '#9FB4D8',
  /** the ship, the stick, the mind (and nothing else) */
  lattice: '#CFE6FF',
  latticeCore: '#3D7BFF',
  /** v2a only */
  frost: '#EAF6FF',
  /** woodcut ink for the forge (v2a) */
  woodcut: '#1B140E',
} as const;
