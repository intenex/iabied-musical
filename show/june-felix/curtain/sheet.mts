// Give the Blender export the same editorial names, 30 Hz boundaries
// and smaller moments used by the screening room.
import {readFileSync} from 'node:fs';
import {curtainEdit} from './picture.mts';

const timing=JSON.parse(readFileSync('public/show/timing/book-20.json','utf8'));
const {frames,shots,lines}=curtainEdit(timing);
const items=[{id:'20',title:'Curtain call',frames}];
process.stdout.write(JSON.stringify({items,shots,lines},null,2)+'\n');
