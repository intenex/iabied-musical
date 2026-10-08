import type * as THREE from 'three';
import type { Cinema, SubFrame } from '../../cinema.ts';
import type { Look, SceneInfo, StageFrame } from '../../../show/stage/look.ts';
import { createLook as createToyLook } from '../toy/look.ts';

/**
 * THE EXTERIOR LOOK (book-00 overture, book-20 curtain call): the city outside
 * the toy kitchen. Stub: the toy kitchen only, while the exterior is built.
 */
class ExteriorLook implements Look {
  samples = 4;
  private toy = createToyLook();

  async setup(cin: Cinema, scene: SceneInfo, group: THREE.Group) {
    await this.toy.setup(cin, scene, group);
  }

  frame(cin: Cinema, f: StageFrame, sub: SubFrame) {
    this.toy.frame(cin, f, sub);
  }
}

export function createLook(): Look {
  return new ExteriorLook();
}
