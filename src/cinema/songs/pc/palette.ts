/**
 * The colours of No. 14 "Prompt Critical" (shared by every section and hero;
 * the director owns this file). Colour means something here
 * (docs/storyboard-14.md › Colour and light):
 *   - ENAMEL, BAKELITE, LABEL white, BRASS = the control room as a physical set;
 *   - PHOSPHOR green = the CRT; SLOW blue = the 65 slow sparks, everywhere;
 *   - NIXIE orange = THE GAUGE and the gauge's voice;
 *   - RED = the red line, the emergency stop, the speed-up tips, the alarms;
 *   - AMBER = indicator lamps, the curse lamps when lit;
 *   - MANUAL paper = the operating manual's plates (ink black, print red);
 *   - AI blue = the AI (the series' machine blue): its panel, the chips, the grown mind;
 *   - HEAT = the core running hot, white-hot in the drop.
 */
export const PC = {
  enamel: '#7E918A',
  enamelShadow: '#3E4A46',
  bakelite: '#1B1714',
  label: '#ECE8DC',
  brass: '#B48A4A',
  chrome: '#C9CED1',
  phosphor: '#7CFF8A',
  slow: '#5FA8FF',
  nixie: '#FF8A3A',
  red: '#E0302A',
  amber: '#FFB347',
  manual: '#EFE3C4',
  manualInk: '#1C1A17',
  manualRed: '#B4231B',
  ai: '#3D7BFF',
  heat: '#FF5A1F',
  heatWhite: '#FFF2C8',
  water: '#4E86B8',
  steam: '#E8EEF2',
  graphite: '#2A2C2E',
  night: '#07090A',
} as const;
