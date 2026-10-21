export type MirrorRuleId = 'blue' | 'left' | 'triangle' | 'near';
export type Seed = {id: string; x: number; y: number; color: 'blue' | 'amber'; shape: 'circle' | 'triangle'};
export type MirrorScene = {id: string; label: string; change: string; beacon: {x: number; y: number}; seeds: Seed[]};
export const MIRROR_RULES: {id: MirrorRuleId; title: string; short: string; rule: string; color: string}[] = [
  {id: 'blue', title: 'The color keeper', short: 'Blue', rule: 'Choose the blue seed.', color: '#9cc7ed'},
  {id: 'left', title: 'The position keeper', short: 'Leftmost', rule: 'Choose the leftmost seed.', color: '#e3b56c'},
  {id: 'triangle', title: 'The shape keeper', short: 'Triangle', rule: 'Choose the triangular seed.', color: '#c0b1e8'},
  {id: 'near', title: 'The beacon follower', short: 'Nearest', rule: 'Choose the seed nearest the beacon.', color: '#d9a3b2'},
];
const seed = (id: string, x: number, y: number, color: Seed['color'], shape: Seed['shape']): Seed => ({id, x, y, color, shape});
export const MIRROR_TRAINING: MirrorScene[] = [
  {id:'train-1',label:'Example 01',change:'All four rules choose A.',beacon:{x:60,y:45},seeds:[seed('A',100,125,'blue','triangle'),seed('B',265,195,'amber','circle'),seed('C',425,105,'amber','circle')]},
  {id:'train-2',label:'Example 02',change:'All four rules choose B.',beacon:{x:55,y:155},seeds:[seed('A',285,75,'amber','circle'),seed('B',105,170,'blue','triangle'),seed('C',435,205,'amber','circle')]},
  {id:'train-3',label:'Example 03',change:'All four rules choose C.',beacon:{x:95,y:55},seeds:[seed('A',305,190,'amber','circle'),seed('B',430,90,'amber','circle'),seed('C',120,120,'blue','triangle')]},
];
export const MIRROR_TESTS: MirrorScene[] = [
  {id:'shape',label:'Change the shape',change:'The blue seed is now round.',beacon:{x:55,y:55},seeds:[seed('A',105,125,'blue','circle'),seed('B',280,180,'amber','triangle'),seed('C',430,100,'amber','circle')]},
  {id:'position',label:'Change the position',change:'An amber seed moves farther left.',beacon:{x:240,y:45},seeds:[seed('A',260,125,'blue','triangle'),seed('B',75,195,'amber','circle'),seed('C',440,160,'amber','circle')]},
  {id:'beacon',label:'Move the beacon',change:'The nearest seed is now amber.',beacon:{x:435,y:45},seeds:[seed('A',100,125,'blue','triangle'),seed('B',265,195,'amber','circle'),seed('C',430,105,'amber','circle')]},
  {id:'combined',label:'Break every shortcut',change:'Color, shape, position and distance come apart.',beacon:{x:435,y:45},seeds:[seed('A',270,190,'blue','circle'),seed('B',80,125,'amber','triangle'),seed('C',430,105,'amber','circle')]},
  {id:'familiar',label:'Another familiar scene',change:'A new arrangement keeps every correlation.',beacon:{x:55,y:170},seeds:[seed('A',110,170,'blue','triangle'),seed('B',270,70,'amber','circle'),seed('C',425,200,'amber','circle')]},
];
export function mirrorChoice(rule: MirrorRuleId, scene: MirrorScene): Seed {
  const ordered = [...scene.seeds];
  if (rule === 'blue') return ordered.find(s => s.color === 'blue')!;
  if (rule === 'triangle') return ordered.find(s => s.shape === 'triangle')!;
  if (rule === 'left') return ordered.sort((a,b) => a.x-b.x || a.id.localeCompare(b.id))[0];
  return ordered.sort((a,b) => Math.hypot(a.x-scene.beacon.x,a.y-scene.beacon.y)-Math.hypot(b.x-scene.beacon.x,b.y-scene.beacon.y) || a.id.localeCompare(b.id))[0];
}
export function survivingRules(testedIds: string[]): MirrorRuleId[] {
  return MIRROR_RULES.filter(rule => MIRROR_TESTS.filter(scene => testedIds.includes(scene.id)).every(scene => mirrorChoice(rule.id,scene).id === mirrorChoice('blue',scene).id)).map(rule => rule.id);
}

export type TreatyChoice = 'cooperate' | 'race';
export type TreatyPolicy = 'reciprocal' | 'incentives' | 'committed';
export type TreatySettings = {temptation: number; detection: number; penalty: number};
export const DEFAULT_TREATY: TreatySettings = {temptation: 9, detection: 0.25, penalty: 6};
export function treatyPayoff(you: TreatyChoice, other: TreatyChoice, s: TreatySettings): [number,number] {
  const cost = 2*s.detection;
  const one = (choice: TreatyChoice, counterpart: TreatyChoice) => (choice === 'cooperate' ? counterpart === 'cooperate' ? 6 : -4 : counterpart === 'cooperate' ? s.temptation : 1) - cost - (choice === 'race' ? s.detection*s.penalty : 0);
  return [one(you,other),one(other,you)];
}
export function treatyPartner(policy: TreatyPolicy, previous: TreatyChoice | undefined, s: TreatySettings): TreatyChoice {
  if (policy === 'committed') return 'cooperate';
  if (policy === 'reciprocal') return previous ?? 'cooperate';
  return treatyPayoff('cooperate','cooperate',s)[0] >= treatyPayoff('race','cooperate',s)[0] ? 'cooperate' : 'race';
}
export type TreatyRound = {round: number; you: TreatyChoice; other: TreatyChoice; scores: [number,number]; settings: TreatySettings; policy: TreatyPolicy};
export function playTreaty(history: TreatyRound[], choice: TreatyChoice, settings: TreatySettings, policy: TreatyPolicy): TreatyRound {
  const other = treatyPartner(policy,history.at(-1)?.you,settings);
  return {round: history.length+1,you:choice,other,scores:treatyPayoff(choice,other,settings),settings:{...settings},policy};
}
export function treatyTotals(history: TreatyRound[]): [number,number] {
  return history.reduce<[number,number]>((sum,r) => [sum[0]+r.scores[0],sum[1]+r.scores[1]],[0,0]);
}
