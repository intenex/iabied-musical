import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { REEL } from '../look.ts';
import { AL } from '../palette.ts';
import { SHARED } from '../copy.ts';
import { seg } from '../../../kit/anim.ts';
import { Newspaper, LanternSlide, PrintedCard, PAPER, frameDistance } from '../../../heroes/al-press.ts';

/** WORK IN PROGRESS (builder D): a look-dev harness for the press hero; the real v3 replaces it. */
let page: Newspaper;
let slide: LanternSlide;
let card: PrintedCard;
let stampI = 0;

const section: CinemaSection = {
  async setup(ctx) {
    const g = ctx.group;
    page = await Newspaper.create(ctx.cin, {
      id: 'alarm/v3/test-page',
      date: 'NEW YORK, TUESDAY, MARCH 3, 2026',
      headline: SHARED.facts.today.headline,
      deck: SHARED.facts.today.deck,
      photo: (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, '#222');
        gr.addColorStop(1, '#eee');
        c.fillStyle = gr;
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#111';
        c.fillRect(w * 0.3, h * 0.25, w * 0.4, h * 0.55);
        c.fillStyle = '#888';
        c.beginPath();
        c.arc(w * 0.5, h * 0.5, h * 0.15, 0, Math.PI * 2);
        c.fill();
      },
      caption: 'The sealed test box, after.',
    });
    g.add(page.group);
    slide = await LanternSlide.create(ctx.cin, {
      id: 'alarm/v3/test-slide',
      dye: (k) => {
        k.c.fillStyle = AL.slideLemon;
        k.c.fillRect(k.win.x, k.win.y, k.win.w, k.win.h * 0.5);
        k.c.fillStyle = AL.slideRose;
        k.c.fillRect(k.win.x + k.win.w * 0.1, k.win.y + k.win.h * 0.55, k.win.w * 0.8, k.win.h * 0.35);
      },
      ink: (k) => {
        k.title('ETHYL', { x: k.win.x, y: k.win.y + k.win.h * 0.05, w: k.win.w, h: k.win.h * 0.45 });
        k.text('THE KNOCK-OUT FUEL!', { x: k.win.x + k.win.w * 0.1, y: k.win.y + k.win.h * 0.58, w: k.win.w * 0.8, h: k.win.h * 0.3 }, { italic: true });
      },
    });
    g.add(slide.projected);
    card = await PrintedCard.create(ctx.cin, { id: 'alarm/v3/test-doily', kind: 'doily', lines: ['the makers announce', SHARED.facts.today.response] });
    stampI = card.addStamp({ text: 'HIGHLY EMOTIONAL', x: 0.5, y: 0.62, rot: -0.15, size: 0.55 });
    g.add(card.group);
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(-1, 1.5, 2);
    g.add(key, new THREE.AmbientLight(0xffffff, 0.5));
  },
  update(ctx, sub) {
    const cin = ctx.cin;
    const t = sub.t;
    cin.scene.background = new THREE.Color(0x0a0a0a);
    const ft = sub.frameT;
    const which = ft < 121 ? 0 : ft < 126 ? 1 : 2;
    page.group.visible = which === 0;
    slide.projected.visible = which === 1;
    card.group.visible = which === 2;
    const asp = cin.W / cin.H;
    if (which === 0) {
      page.spinIn(seg(t, 116.5, 117.4));
      const d = frameDistance(30, asp, PAPER.w, PAPER.h * (ft > 119 ? 0.5 : 1), 0.95);
      const look = ft > 119 ? page.local('headline') : new THREE.Vector3();
      cin.shot(new THREE.Vector3(look.x, look.y, d), look, { fov: 30, focus: d, aperture: 0.002 });
    } else if (which === 1) {
      slide.project({ gain: 1.3 });
      const d = frameDistance(30, asp, SLIDE.aspect, 1, 0.98);
      cin.shot(new THREE.Vector3(0, 0, d), new THREE.Vector3(), { fov: 30, focus: d, aperture: 0 });
    } else {
      card.stamp(stampI, t > 128 ? 1 : 0);
      const d = frameDistance(30, asp, 0.24, 0.24, 0.9);
      cin.shot(new THREE.Vector3(0, -0.02, d), new THREE.Vector3(), { fov: 30, focus: d, aperture: 0.001 });
    }
    cin.grade.saturation = which === 1 ? 1 : 0.15;
  },
  lyrics: () => ({ ...REEL }),
};
const SLIDE = { aspect: 4 / 3.25 };
export default section;
