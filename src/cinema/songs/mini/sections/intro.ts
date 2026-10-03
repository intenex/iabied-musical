import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { VOICES } from '../look.ts';
import { MnPhone, ROOM_GRADE } from '../../../heroes/mn-phone.ts';
import { wallpaper, statusBar, lockClock, bannerStack, chatThread, type Banner } from '../../../heroes/mn-ui.ts';
import { drawOrb, orbBreath, MnOrb } from '../../../heroes/mn-orb.ts';
import { SHARED } from '../copy.ts';

/** WORK IN PROGRESS (builder A): the intro; a first test of the phone, the UI kit and the orb. */
let phone: MnPhone;
let orb: MnOrb;

const banners: Banner[] = [
  { app: 'THE LOG', body: SHARED.framing.continues, t0: 2.0, icon: 'log', mono: true },
  { app: 'THE LOG', body: `${SHARED.framing.oneWay} ${SHARED.framing.oneWaySub}`, t0: 6.3, icon: 'log', mono: true },
];

const section: CinemaSection = {
  async setup(ctx) {
    phone = await MnPhone.create(ctx.cin);
    ctx.group.add(phone.group);
    orb = new MnOrb();
    ctx.group.add(orb.mesh);
    phone.screen.draw = (c, t) => {
      wallpaper(c, { x: 0, y: 0, w: 390, h: 844 }, t);
      statusBar(c, 390);
      if (t < 14) {
        lockClock(c, { x: 0, y: 90, w: 390, h: 130 }, { date: 'Tuesday, 2:14' });
        bannerStack(c, 12, 250, 366, banners, t);
      } else {
        chatThread(c, { x: 0, y: 44, w: 390, h: 800 }, [
          { from: 'sable', text: SHARED.orb.hi, t0: 14.54 },
          { from: 'sable', text: SHARED.orb.here, t0: 16.68, typeOut: 0.9 },
        ], t, { look: { t, breath: 0.5 } });
      }
      if (t > 9 && t < 14) drawOrb(c, 195, 600, 60, { t, breath: 0.5 });
    };
  },
  prepare(ctx, t) {
    phone.prepare(t);
  },
  update(ctx, sub) {
    const t = sub.t;
    phone.update(t, { pose: 'held', thumb: phone.tapAt(t, [{ x: 195, y: 585, t: 16.0 }]), taps: [16.0] });
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('mnshot') : null;
    orb.mesh.visible = false;
    if (dbg && dbg.startsWith('orb')) {
      const core = dbg.startsWith('orbcore') ? 1 : dbg.startsWith('orbhalf') ? 0.5 : 0;
      // the orb floating over the phone's screen, refracting its UI (as in mn-b's chorus)
      const C = phone.ptToWorld(195, 420).addScaledVector(phone.screenNormal(), 0.45);
      orb.backdropPhone(phone);
      orb.update({ center: C, radius: 0.32, t, breath: orbBreath(ctx.clock, t), core, spin: t * 0.2 });
      const dist = dbg.endsWith('close') ? 0.42 : 0.85;
      const cam = C.clone().addScaledVector(phone.screenNormal(), dist).add(new THREE.Vector3(0.08, 0.1, 0));
      ctx.cin.shot(cam, C, { fov: 40, aperture: 0.0008, focus: cam.distanceTo(C) - 0.32 * 0.85 });
    } else if (dbg) {
      const c = phone.phone.position.clone();
      const n = phone.screenNormal();
      const views: Record<string, [THREE.Vector3, number]> = {
        front: [c.clone().addScaledVector(n, 4.5), 28],
        side: [c.clone().add(new THREE.Vector3(4.5, 0, 0)), 28],
        back: [c.clone().addScaledVector(n, -4.5), 28],
        left: [c.clone().add(new THREE.Vector3(-4.5, 0.5, 0)), 28],
        fingers: [phone.screenPoint(-0.05, 0.6).addScaledVector(n, 1.6).add(new THREE.Vector3(-0.5, 0, 0)), 24],
        wide: [new THREE.Vector3(9, 9, 16), 40],
      };
      if (views[dbg]) {
        const [p, fov] = views[dbg];
        ctx.cin.shot(p, dbg === 'fingers' ? phone.screenPoint(-0.05, 0.6) : c, { fov, aperture: 0 });
      } else {
        const f = dbg === 'macro' ? phone.framing('macro', { u: 0.5, v: 0.33, size: 3 }) : dbg === 'macro20' ? phone.framing('macro', { u: 0.5, v: 0.71, size: 200 }) : phone.framing(dbg as 'screen');
        ctx.cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: f.aperture });
      }
    } else {
      const shot = Math.floor(sub.frameT / 3) % 3;
      const f = shot === 0 ? phone.framing('screen', { fill: 0.75 }) : shot === 1 ? phone.framing('overShoulder') : phone.framing('macro', { u: 0.5, v: 0.33, size: 3 });
      ctx.cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: f.aperture });
    }
    Object.assign(ctx.cin.grade, ROOM_GRADE);
    void orbBreath;
  },
  lyrics: () => ({ ...VOICES }),
};
export default section;
