import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp } from '../../../kit/anim.ts';
import { AnatomyFigure, PaperPiece, signalsReady, amate, cnv, tex, paperMat } from '../../../heroes/ps-signals.ts';
import { VOICES, VOICES_ON_PAPER } from '../look.ts';
import { br1Times, type Br1Times } from './br1-time.ts';

/** WIP: the anatomy shot only (look-dev). */

let T: Br1Times;
let fig: AnatomyFigure;
let key: THREE.SpotLight;
let rim: THREE.DirectionalLight;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = br1Times(ctx);
    const cin = ctx.cin;
    await signalsReady();
    cin.renderer.shadowMap.enabled = true;
    cin.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    fig = new AnatomyFigure(cin, {});
    ctx.group.add(fig.root);
    // ground: night amate
    const [cv, c] = cnv(2048, 2048);
    amate(c, 2048, 2048, { tone: 'night', seed: 9 });
    const t = tex(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), paperMat(cin, { map: t, rough: 0.95 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ctx.group.add(ground);
    key = new THREE.SpotLight(0xffb070, 22, 12, 0.36, 0.75, 1.6);
    key.position.set(1.6, 2.4, 2.6);
    key.target.position.set(0, 0.8, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    ctx.group.add(key, key.target);
    rim = new THREE.DirectionalLight(0x6f8fd8, 0.9);
    rim.position.set(2.5, 2.5, -1.5);
    ctx.group.add(rim);
    ctx.group.add(new THREE.HemisphereLight(0x1a2240, 0x0a0806, 0.25));
    const page = new PaperPiece(cin, {
      rect: [4.2, 2.6],
      thick: 0.003,
      px: 480,
      seed: 21,
      draw: (c, u) => {
        // codex register lines in cochineal
        c.strokeStyle = 'rgba(184,50,42,0.55)';
        c.lineWidth = u.s(0.008);
        for (const y of [-1.0, 0.2, 1.05]) {
          c.beginPath();
          c.moveTo(u.x(-2.1), u.y(y));
          c.lineTo(u.x(2.1), u.y(y));
          c.stroke();
        }
      },
    });
    page.root.position.set(0.1, 1.3, -0.55);
    ctx.group.add(page.root);
  },
  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const stand = smooth(seg(t, T.stand - 0.25, T.stand + 0.55));
    fig.update({
      t,
      stand,
      pulses: [
        { t0: T.signals, branches: 'legs' },
        { t0: T.signals + 0.35, branches: 'legs' },
        { t0: T.down + 0.1, branches: 'all' },
        { t0: T.stand - 0.35, branches: 'legs' },
      ],
      brain: smooth(seg(t, T.are, T.skull)),
      nerves: smooth(seg(t, T.signals - 0.3, T.signals + 0.3)) * 0.6,
      skullBox: seg(t, T.skull - 0.1, T.skull + 0.6),
    });
    const P = cin.portrait;
    const tgt = V(P ? 0.05 : 0.35, P ? 1.0 : 0.95, 0);
    const pos = V(1.5, 1.15, P ? 3.4 : 2.6);
    cin.shot(pos, tgt, { fov: P ? 42 : 32, aperture: 0.012 });
    cin.scene.background = new THREE.Color(0x05060a);
    cin.grade.exposure = 1.0;
    cin.grade.vignette = 0.5;
    void lerp;
  },
  lyrics: (ctx, t): LyricLook => (ctx.cin.portrait ? { ...VOICES_ON_PAPER, place: 0.13 } : { ...VOICES_ON_PAPER, place: 0.42, x: 0.72, width: 0.42 }),
};
export default section;
