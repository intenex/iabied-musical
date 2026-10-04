import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { REEL } from '../look.ts';
import { SHARED } from '../copy.ts';
import { FilmStock, Intertitle, loadFilmFonts, silverMat, stencilDye } from '../../../heroes/al-film.ts';
import { introTimes, type IntroTimes } from './a-time.ts';
import { House, houseGrade } from '../../../heroes/al-house.ts';

/**
 * INTRO (0 → 19.95; builder A). WORK IN PROGRESS: a film-stock test bed until the house and the crooner land.
 */

let film: FilmStock;
let card: Intertitle;
let T: IntroTimes;
let house: House;
const props: THREE.Mesh[] = [];

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    await loadFilmFonts();
    T = introTimes(ctx);
    film = new FilmStock(ctx.group, { seed: 1 });
    card = new Intertitle(ctx.group);
    const cin = ctx.cin;
    house = await House.create(cin);
    ctx.group.add(house.group);
    house.group.visible = false;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), silverMat(cin, 0.35, { rough: 0.8 }));
    floor.rotation.x = -Math.PI / 2;
    ctx.group.add(floor);
    const drape = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 8, 64, 1, true, Math.PI * 0.6, Math.PI * 0.8), silverMat(cin, 0.5, { rough: 0.9, side: THREE.DoubleSide }));
    drape.position.set(0, 4, 0);
    ctx.group.add(drape);
    const bust = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 32), silverMat(cin, 0.7, { rough: 0.45 }));
    bust.position.set(0, 1.6, 0);
    ctx.group.add(bust);
    props.push(bust);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.02), silverMat(cin, 0.78, { rough: 0.4 }));
    needle.position.set(0.9, 1.4, 0.2);
    needle.rotation.z = -0.5;
    stencilDye(needle, 'reading');
    ctx.group.add(needle);
    const key = new THREE.SpotLight(0xffffff, 60, 30, 0.5, 0.5, 1.5);
    key.position.set(-4, 6, 6);
    ctx.group.add(key, key.target);
    const back = new THREE.SpotLight(0xffffff, 40, 30, 0.4, 0.6, 1.5);
    back.position.set(2, 5, -4);
    back.target.position.set(0, 1.6, 0);
    ctx.group.add(back, back.target);
  },
  prepare(ctx, t) {
    if (t >= T.the - 0.2 && t < T.oh - 0.3) card.set(ctx.cin, { style: 'fact', text: SHARED.premise.card });
    else if (t >= T.oh - 0.3 && t < T.why) card.set(ctx.cin, { style: 'tiny', text: SHARED.premise.teeny });
    else if (t >= T.why) card.set(ctx.cin, { style: 'reel', reel: 0 });
    else card.set(ctx.cin, { style: 'programme', lines: SHARED.house.presents });
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const cin = ctx.cin;
    cin.scene.background = new THREE.Color(0x050404);
    const ft = sub.frameT;
    const inHouse = ft < 2.9;
    for (const o of ctx.group.children) if (o !== house.group && o !== film.group) o.visible = !inHouse;
    if (inHouse) {
      house.group.visible = true;
      film.look(cin, sub, { on: false });
      house.update(sub.t, { house: 0.05, beam: ft > 0.6 ? 1 : 0, screen: { on: ft > 0.6 ? 1 : 0 }, tabs: Math.min(1, Math.max(0, (ft - 0.9) / 1.2)), pit: 0.8 });
      const names = ['wideBack', 'aisle', 'booth', 'box', 'apron', 'stage'] as const;
      house.frame(cin, names[Math.min(5, Math.floor(ft / 0.5))]);
      houseGrade(cin);
      return;
    }
    house.group.visible = false;
    const onCard = ft < T.folks || (ft >= T.the - 0.2 && ft < T.ones + 0.8);
    card.mesh.visible = onCard;
    for (const o of ctx.group.children) if (o !== house.group && o !== film.group && o !== card.mesh) o.visible = true;
    if (onCard) card.shoot(cin, { push: (sub.t % 4) / 4 });
    else cin.shot(new THREE.Vector3(0, 1.6, 4.2), new THREE.Vector3(0, 1.5, 0), { fov: 30, aperture: 0.03 });
    film.look(cin, sub, { tint: onCard ? 'none' : 'amber', cut: onCard ? T.the - 0.2 : T.folks, cueAt: T.reel1, hair: 0.6, iris: ft > 18.6 ? { r: Math.max(0, 1 - (ft - 18.6) / 1.2) } : null });
  },
  lyrics: () => ({ ...REEL }),
};
export default section;
