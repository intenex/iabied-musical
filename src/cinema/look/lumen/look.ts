import type { Look } from '../../../show/stage/look.ts';
import { createLook as preview } from '../../../show/stage/preview-look.ts';

/**
 * The lumen look for the show's book scenes (src/show/stage/look.ts is the contract).
 * Placeholder: renders the blocking preview until the production look lands here.
 */
export function createLook(): Look {
  return preview();
}
