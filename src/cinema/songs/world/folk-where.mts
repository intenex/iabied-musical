// Where every walker is at given song times (no render): npx tsx src/cinema/songs/world/folk-where.mts 51 60.6 84.5
// Androids by slot k (COLUMN.gaps names these), people by name; world x, z and arc s.
import { COLUMN, PEOPLE, androidSpeed, personLane, personS } from '../../heroes/wd-folk.ts';
import { DOOR, LANE, Lane, ROAD_MAIN, SONG } from '../../heroes/wd-gait.ts';

const toDoor = new Lane(ROAD_MAIN, LANE.android);
let doorS = 0;
for (let s = toDoor.length - 8; s <= toDoor.length; s += 0.01) if (Math.abs(toDoor.at(s).z - DOOR.z) < Math.abs(toDoor.at(doorS).z - DOOR.z)) doorS = s;
const D = COLUMN.every * COLUMN.stride;
for (const t of process.argv.slice(2).map(Number)) {
  const head = androidSpeed() * (t - SONG.beat0) + COLUMN.shift * COLUMN.stride;
  const rows: string[] = [];
  for (let k = Math.ceil((head - (doorS + 2.6)) / D); head - k * D >= COLUMN.first; k++) {
    const s = head - k * D;
    const p = toDoor.at(s);
    rows.push(`  A k=${String(k).padStart(3)} s=${s.toFixed(1).padStart(6)} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})${COLUMN.gaps.includes(k) ? ' GAP' : ''}${s > doorS ? ' (inside)' : ''}`);
  }
  PEOPLE.forEach((P) => {
    const s = personS(P, t);
    if (s === null) return;
    const p = personLane(P).at(s);
    rows.push(`  P ${P.who.slice(0, 24).padEnd(24)} from door ${(s).toFixed(1).padStart(5)} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
  });
  console.log(`t=${t} head=${head.toFixed(1)} doorS=${doorS.toFixed(1)}\n${rows.join('\n')}`);
}
