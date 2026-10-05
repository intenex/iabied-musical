import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { RALLY } from '../look.ts';
import { C_SEATCARD } from '../copy.ts';
import { SD } from '../palette.ts';
import { SeatCard } from '../../../heroes/sd-seatcard.ts';
import { Stadium, seatFrame, seatIndex } from '../../../heroes/sd-stadium.ts';
import { seg } from '../../../kit/anim.ts';

/** WORK IN PROGRESS (builder C): a look-dev harness for the seat card and your hands; the real v2 replaces it. */
let sc: SeatCard;
let st: Stadium;
const section: CinemaSection = {
  async setup(ctx) {
    st = await Stadium.get(ctx.cin);
    sc = new SeatCard({ id: 'shut/v2-lab', env: ctx.cin.envMap, words: C_SEATCARD, front: SD.cardSea });
    await sc.ready();
    ctx.group.add(sc.group);
    sc.place(seatFrame(seatIndex(37, 12, 9)));
    const key = new THREE.SpotLight('#fff3e0', 40, 0, 0.6, 0.6, 2);
    key.position.copy(sc.world(1.5, 3, 2.5));
    key.target.position.copy(sc.world(0, 0.5, 0.2));
    ctx.group.add(key, key.target);
  },
  update(ctx, sub) {
    const cin = ctx.cin;
    const t = sub.t;
    const ft = sub.frameT;
    st.attach(ctx.group);
    const k = Math.floor((ft - 72.2) / 1.0);
    // shots: 0 lying (front view), 1 pick, 2 POV chest, 3 POV up, 4 side view of the grip, 5 lap + turn, 6 close on grip
    const shot = Math.max(0, Math.min(6, k));
    const pose =
      shot === 0
        ? { hands: 0 }
        : shot === 1
          ? { hands: 1, pick: seg(t, 73.2, 74.0) }
          : shot === 2
            ? { hands: 1, pick: 1 }
            : shot === 3
              ? { hands: 1, pick: 1, lift: 1 }
              : shot === 4
                ? { hands: 1, pick: 1 }
                : shot === 5
                  ? { hands: 1, lap: 1, turn: seg(t, 77.4, 77.9), underline: [seg(t, 77.9, 78.2), 0, 0, 0] }
                  : { hands: 1, pick: 1 };
    sc.update(t, pose);
    let pos: THREE.Vector3, tgt: THREE.Vector3, fov = 40;
    if (shot === 0) {
      pos = sc.world(0.15, 0.75, 0.45);
      tgt = sc.world(0, 0.02, 0.03);
    } else if (shot === 1 || shot === 2 || shot === 3 || shot === 5) {
      pos = sc.eye();
      tgt = sc.cardCentre();
      fov = cin.portrait ? 70 : 55;
    } else if (shot === 4) {
      pos = sc.cardPoint(-0.45, 0.05, 0.25);
      tgt = sc.cardPoint(-0.2, -0.02, 0);
      fov = 30;
    } else {
      pos = sc.cardPoint(-0.32, 0.02, -0.2);
      tgt = sc.cardPoint(-0.19, -0.02, 0);
      fov = 30;
    }
    cin.shot(pos, tgt, { fov, focus: pos.distanceTo(tgt), aperture: 0.002 });
    st.pose(cin, t, { near: 0.03 });
  },
  lyrics: () => ({ ...RALLY }),
};
export default section;
