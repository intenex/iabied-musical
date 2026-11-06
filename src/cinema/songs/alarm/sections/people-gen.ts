import { PEOPLE_SCULPT, WARDROBE } from '../../../heroes/al-people-parts.ts';

/** No. 16's cast is sculpted in heroes/al-people-sculpt2.ts: every section that builds a figure imports this first.
 *  (al-people-sculpt.ts stays for No. 18, whose heads come from it.) */
PEOPLE_SCULPT.gen = 2;
/** the skin's baked occlusion, lighter than No. 18's: under his nose it met the lip and read as a moustache */
WARDROBE.skin.cav = 0.24;
