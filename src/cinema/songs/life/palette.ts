import * as THREE from 'three';
/**
 * The colours of No. 19 "Where There's Life" (shared by every section and hero;
 * the director owns this file). Colour means something here
 * (docs/storyboard-19.md › Colour and light):
 *   - THE HALL AT DAWN: PREDAWN (the cold grey-violet sky before sunrise, the
 *     intro only; never Cherenkov blue), SKYLIGHT (the cool fill), DAWN (the
 *     sun: the house's dawn colour, used in no other film), SUN (full morning
 *     sun, the final chorus), LIMEWASH walls, OAK floor, rod and slate frame,
 *     old window GLASS;
 *   - THE CLOTH: unbleached LINEN; INK = the designer's iron-gall underdrawing:
 *     anything only inked hasn't happened (the AI is never more than ink);
 *   - THE WOOL (plant dyes, as the Bayeux Tapestry's): MADDER terracotta (the
 *     narrator; fire; B-59's red light), WELD yellow, BUFF, SAGE green, WOAD
 *     blue-grey and pale blue-green (sea and sky in the historical panels only:
 *     a dye, never the machine's Cherenkov), WALNUT dark brown (outlines,
 *     captions, the skeptic, the thesis), ASH grey (smoke, fallout, the dead,
 *     the H-bomb's cloud);
 *   - GOLD = couched gilt thread: hope that people made (SHE LIVED, the chorus,
 *     THEY WERE NOT ALONE, the stitched sun, and the IF);
 *   - THE SAMPLER's cross-stitch colours and their sun-faded selves;
 *   - the museum LABELs (card and ink).
 * Wool and gold are DISPLAY colours: a material that must come out exactly as
 * written runs its colour through the inverse of the Cinema's AgX curve (as
 * No. 12's wd-print does).
 */
/**
 * THE VOID behind the hall (sweep 10 round 9, frame order): the Cinema's own default (0x05070B), the value a straight
 * run of this film has always had (no section set it). Every section sets it by name at the top of its update, so a
 * render that starts mid-film draws what a straight run draws.
 */
export const VOID = 0x05070b;
/** set the scene's background to VOID (in place when it is a colour already) */
export function setVoid(cin: { scene: THREE.Scene }) {
  const b = cin.scene.background;
  if (b instanceof THREE.Color) b.setHex(VOID);
  else cin.scene.background = new THREE.Color(VOID);
}

export const WL = {
  // the hall at dawn
  predawn: '#5A5F78',
  skylight: '#B8C1CF',
  dawn: '#FFB35C',
  sun: '#FFE3B4',
  limewash: '#ECE5D6',
  /** the gallery's walls (sweep 8): a deep madder distemper, near black before dawn, terracotta in the sun */
  gallery: '#62291E',
  /** the wainscot and joinery: old waxed oak, nearly walnut */
  wainscot: '#5A3C26',
  oak: '#7A5A3C',
  glass: '#D6DFD8',
  // the cloth
  linen: '#DCCFB4',
  linenDeep: '#B5A586',
  ink: '#5A4632',
  // the wool (plant dyes)
  madder: '#A8472F',
  madderDeep: '#7A2E22',
  weld: '#D2AA48',
  buff: '#C9B48A',
  sage: '#7D8A5C',
  woad: '#3E5368',
  woadPale: '#8BA0A6',
  walnut: '#3B2C22',
  ash: '#8A8580',
  // gilt thread
  gold: '#D6A440',
  goldHot: '#FFE7A6',
  // the sampler (fresh, then sun-faded)
  samplerRed: '#9E3B36',
  samplerGreen: '#55704A',
  samplerBlue: '#4E5F7A',
  samplerFaded: '#C9BCA4',
  // the museum labels
  label: '#F4F1EA',
  labelInk: '#1E1C1A',
} as const;
