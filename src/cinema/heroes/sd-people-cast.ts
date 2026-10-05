import { specFor, type Role } from './sd-people-sculpt.ts';
import type { SdBodySpec, SdTop } from './sd-people-sculpt.ts';

/**
 * THE CAST's bodies (No. 18, builder D; internal to heroes/sd-people.ts, DOM-free so tools/people/sd-bake.ts can
 * bake them in Node). For every role and variant: the No. 16 rig it's built on (its bones, its hands, the donor
 * head) and its present-day body (heroes/sd-people-sculpt.ts › SdBodySpec), whose girth is the rig's.
 * sd-people.ts adds the colours, hats and props; this file only decides shapes.
 */

export type SdRole = 'mom' | 'dad' | 'cop' | 'soldier' | 'nurse' | 'farmer' | 'cook' | 'teacher' | 'student' | 'grandma' | 'builder' | 'kid' | 'fan';
export const SD_ROLE_NAMES: SdRole[] = ['mom', 'dad', 'cop', 'soldier', 'nurse', 'farmer', 'cook', 'teacher', 'student', 'grandma', 'builder', 'kid', 'fan'];

export const castHash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** a fan's k-th random draw (the same stream sd-people.ts › fanDef uses) */
export const fanH = (v: number, k: number) => castHash(v * 7.31 + k * 1.913);

/** the rigs fans are built on, and the tops they wear (WEAR swatch names in sd-people.ts) */
export const FAN_BODIES: [Role, number][] = [['sailor', 0], ['sailor', 1], ['sailor', 2], ['photographer', 1], ['groom', 0], ['friend', 0], ['photographer', 2]];
export const FAN_TOPS = ['puffer', 'pufferRed', 'pufferBlack', 'knitNavy', 'knitGreen', 'knitCream', 'hoodieGrey', 'hoodieRed', 'denim', 'canvas', 'wax', 'charcoal'] as const;
export const FAN_LEGS = ['denim', 'denimDark', 'black', 'chino', 'charcoal'] as const;
export const FAN_HATS = ['beanie', 'cap', 'hood', 'bobble', 'beanie', 'knit', 'none', 'cap', 'hood', 'beanie'] as const;

/** the kind of top a fan's swatch is */
const TOP_KIND: Record<(typeof FAN_TOPS)[number], SdTop> = {
  puffer: 'puffer',
  pufferRed: 'puffer',
  pufferBlack: 'puffer',
  knitNavy: 'jumper',
  knitGreen: 'jumper',
  knitCream: 'jumper',
  hoodieGrey: 'hoodie',
  hoodieRed: 'hoodie',
  denim: 'jacket',
  canvas: 'jacket',
  wax: 'parka',
  charcoal: 'coat',
};
const HEM: Record<SdTop, number> = { puffer: 0.8, parka: 0.7, jumper: 0.86, hoodie: 0.84, jacket: 0.8, uniform: 0.84, scrubs: 0.86, whites: 0.84, coat: 0.56 };
const COLLAR: Record<SdTop, SdBodySpec['collar']> = { puffer: 'stand', parka: 'stand', jumper: 'crew', hoodie: 'hoodDown', jacket: 'stand', uniform: 'shirt', scrubs: 'vneck', whites: 'stand', coat: 'stand' };

/** the No. 16 rig each role is built on */
export function rigFor(role: SdRole, v: number): [Role, number] {
  switch (role) {
    case 'mom':
      return ['sailor', 0];
    case 'dad':
      return ['photographer', 0];
    case 'cop':
      return ['groom', 0];
    case 'soldier':
      return ['sailor', 2];
    case 'nurse':
      return ['sailor', 1];
    case 'farmer':
      return ['friend', 0];
    case 'cook':
      return ['midgley', 0];
    case 'teacher':
      return ['groom', 0];
    case 'student':
      return ['sailor', 0];
    case 'grandma':
      return ['lady', 0];
    case 'builder':
      return ['sailor', 2];
    case 'kid':
      return ['sailor', 0];
    case 'fan':
      return FAN_BODIES[Math.floor(fanH(v, 2) * FAN_BODIES.length)];
  }
}

const body = (rig: [Role, number], top: SdTop, o: Partial<SdBodySpec> = {}): SdBodySpec => {
  const g = specFor(rig[0], rig[1]).body;
  return { girth: g.girth, belly: Math.min(0.4, g.belly), top, hem: HEM[top], collar: COLLAR[top], zip: top === 'puffer' || top === 'parka' || top === 'jacket', scarf: 0, hivis: false, tie: false, legs: 'trousers', shoes: 'trainer', ...o };
};

/** a role's present-day body (its shape; the colours are sd-people.ts's) */
export function sdBodyFor(role: SdRole, v: number): SdBodySpec {
  const rig = rigFor(role, v);
  switch (role) {
    case 'mom':
      return body(rig, 'jumper', { legs: 'jeans' });
    case 'dad':
      return body(rig, 'jacket', { legs: 'jeans', shoes: 'boot' });
    case 'cop':
      return body(rig, 'uniform', { tie: true, shoes: 'shoe' });
    case 'soldier':
      return body(rig, 'jumper', { shoes: 'boot' });
    case 'nurse':
      return body(rig, 'scrubs', { legs: 'scrubs' });
    case 'farmer':
      return body(rig, 'parka', { shoes: 'boot' });
    case 'cook':
      return body(rig, 'whites', { shoes: 'shoe' });
    case 'teacher':
      return body(rig, 'coat', { scarf: 5, shoes: 'shoe' });
    case 'student':
      return body(rig, 'hoodie', { collar: 'none', legs: 'jeans' });
    case 'grandma':
      return body(rig, 'coat', { hem: 0.5, scarf: 7, shoes: 'shoe' });
    case 'builder':
      return body(rig, 'parka', { hem: 0.74, hivis: true, legs: 'jeans', shoes: 'boot' });
    case 'kid':
      // a short puffer (a child's jacket stops at the waist), so on her dad's shoulders her legs show either side
      return body(rig, 'puffer', { hem: 0.92, legs: 'jeans' });
    case 'fan': {
      const top = FAN_TOPS[Math.floor(fanH(v, 3) * FAN_TOPS.length)];
      const kind = TOP_KIND[top];
      const hat = FAN_HATS[Math.floor(fanH(v, 11) * FAN_HATS.length)];
      const legs = FAN_LEGS[Math.floor(fanH(v, 9) * FAN_LEGS.length)];
      return body(rig, kind, {
        collar: kind === 'hoodie' && hat === 'hood' ? 'none' : COLLAR[kind],
        scarf: fanH(v, 6) < 0.4 && kind !== 'hoodie' ? 1 + Math.floor(fanH(v, 14) * 3) : 0,
        legs: legs === 'denim' || legs === 'denimDark' ? 'jeans' : 'trousers',
        shoes: fanH(v, 10) < 0.5 ? 'trainer' : 'boot',
      });
    }
  }
}

/** the roles and variants the film uses (tools/people/sd-bake.ts bakes their bodies); fans 0..63 */
export function bakeList(): [SdRole, number][] {
  const out: [SdRole, number][] = [];
  for (const r of SD_ROLE_NAMES) if (r !== 'fan') out.push([r, 0]);
  for (let v = 0; v < 64; v++) out.push(['fan', v]);
  return out;
}
