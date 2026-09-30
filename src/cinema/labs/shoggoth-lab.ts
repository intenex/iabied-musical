import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { Dust } from '../dust.ts';
import { Atmosphere } from '../atmosphere.ts';
import { HUD, callout, frameMarks, mono } from '../hud.ts';
import { Shoggoth } from '../heroes/shoggoth.ts';
import type { Lab } from './index.ts';

const shog = new Shoggoth();
let dust: Dust;
const atmo = new Atmosphere();

const lab: Lab = {
  duration: 16,
  setup(cin) {
    dust = new Dust(cin.lensUniforms, 1800);
    dust.mat.uniforms.uAmt.value = 0.5;
    cin.scene.add(atmo.mesh);
    cin.scene.add(shog.mesh);
    cin.scene.add(dust.points);
    cin.samples = Number(new URLSearchParams(location.search).get('samples') ?? 8);
  },
  frame(cin, t) {
    cin.begin();
    const mask = THREE.MathUtils.smoothstep(t, 6, 8);
    cin.frame(
      t,
      (sub) => {
        const ts = sub.t;
        const ang = -0.35 + ts * 0.05;
        const dist = 8.2 - ts * 0.08;
        cin.shot({ x: Math.sin(ang) * dist, y: 0.9 + Math.sin(ts * 0.3) * 0.3, z: Math.cos(ang) * dist }, { x: 0.25, y: 0.05, z: 0 }, { fov: 30, aperture: 0.06, focus: dist - 1.2 });
        shog.update(ts, { mask, gaze: cin.camera.position, agitation: 0.55, crack: THREE.MathUtils.smoothstep(ts, 11, 14) });
        dust.update(ts);
        atmo.update(ts);
        cin.grade.bloom = 0.22;
        cin.grade.exposure = 1.0;
      },
      () => {
        const c = cin.hud;
        frameMarks(c, cin.W, cin.H, 0.8);
        const eyes = shog.eyesOnScreen(cin);
        eyes.forEach((e, i) => {
          if (i > 6) return;
          const right = e.x > cin.cx;
          const lx = right ? Math.max(e.x + 90, cin.W * 0.72) : Math.min(e.x - 90, cin.W * 0.28);
          const ly = e.y - 40 - (i % 3) * 18;
          const px = e.r * 900 / Math.max(1, cin.camera.position.length());
          callout(c, e.x, e.y, Math.max(10, px), lx, ly, e.label, `t-00:0${i}.${(i * 37) % 100} · open ${e.open.toFixed(2)}`, THREE.MathUtils.clamp(t - 1 - i * 0.2, 0, 1));
        });
        mono(c, 12);
        c.fillStyle = HUD.dim;
        c.fillText(`SHOGGOTH · LOOK-DEV · t ${t.toFixed(2)}s · ${cin.samples} SPP`, 56, cin.H - 50);
      },
    );
  },
};
export default lab;
