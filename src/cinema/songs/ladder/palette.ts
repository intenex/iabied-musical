/**
 * The colours of No. 17 "Ladder in the Dark" (shared by every section and hero;
 * the director owns this file). Colour means something here
 * (docs/storyboard-17.md › Colour and light):
 *   - NIGHT, CLOUD, CITY GLOW, WET STEEL, ROOF, RUST = the rainy rooftops and the sign towers;
 *     the cloud swallows every tower a few rungs above the last lit one;
 *   - RUNG blue (argon) = the ladder: its rails and rungs, `SMARTER AI` (a smarter AI; the house's colour for intelligence);
 *   - PAYOUT gold = the money: PAYOUT, `$`, coins, `×5`, `RICH!` (and the gang chant's lyrics);
 *   - DANGER red (pure neon) = danger and the unknown only: TOP RUNG? `??`, `1 IN 5`, the DANGER plates' red, `WHEN?`;
 *   - CLIMBER white = the climbers (bone white: the people at the controls);
 *   - FLAG violet / green = the nations' flags only; NIXIE orange = the calculator nobody can use;
 *   - ENAMEL (white, ink, red) = the porcelain warning plates; UNLIT glass = a clear tube when it's off;
 *   - LAMPLIGHT = the people's windows in the outro only (not the finale's dawn, which is No. 19's).
 * Each neon colour has a near-white CORE for the tube's centre and the saturated halo colour.
 */
export const LD = {
  // the night
  night: '#04050A',
  cloud: '#161A24',
  cityGlow: '#2C2219',
  steel: '#17191D',
  roof: '#0C0D11',
  rust: '#6E3A1E',
  // neon (halo, core)
  rung: '#4A86FF',
  rungCore: '#E6F0FF',
  gold: '#FFC23D',
  goldCore: '#FFF4D6',
  danger: '#FF3B2F',
  dangerCore: '#FFE2DA',
  climber: '#F4F0FF',
  climberCore: '#FFFFFF',
  flagViolet: '#B07CFF',
  flagGreen: '#4BE38F',
  nixie: '#FF7A1E',
  nixieCore: '#FFE0B8',
  unlitGlass: '#8E97A6',
  phosphorUnlit: '#DCDAD4',
  // the warning plates
  enamel: '#EEEAE0',
  enamelInk: '#16171A',
  enamelRed: '#C42A20',
  workLamp: '#FFE6C0',
  // the people (outro)
  lamplight: '#FFD9A3',
} as const;
