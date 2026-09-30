import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { Theatre, type MaskPose } from '../../../heroes/theatre.ts';
import { clamp01, easeInOutCubic, easeOutExpo, lerp, noise1, seg, smooth, spring } from '../../../kit/anim.ts';
import { HUD, callout, frameMarks, mono } from '../../../hud.ts';

/**
 * "An actor who plays every drunk in the bar / Still drives home sober, he
 * knows who they are". A spotlight strikes an obsidian mannequin; porcelain
 * masks fly from the rack to its face on the sung words (the fool, the king,
 * the drunk — and the head sways), then the mask comes off, the head rights
 * itself (a HUD spirit level locks at 0.0°), and we pull back on the rack:
 * every face labelled, including a smiley one.
 */

interface MaskDef {
  label: string;
  expr: THREE.Vector4;
}
const MASKS: MaskDef[] = [
  { label: 'THE FOOL', expr: new THREE.Vector4(0.9, 1.3, -0.25, 2) },
  { label: 'THE KING', expr: new THREE.Vector4(-0.35, 0.7, 0.35, 1) },
  { label: 'THE DRUNK', expr: new THREE.Vector4(0.55, 0.9, -0.5, 4) },
  { label: 'THE VILLAIN', expr: new THREE.Vector4(-0.7, 0.55, 0.7, 0) },
  { label: 'THE MOURNER', expr: new THREE.Vector4(-0.9, 0.9, -0.6, 0) },
  { label: 'THE ASSISTANT', expr: new THREE.Vector4(0.6, 1, 0, 3) },
];

export class TheatreShot {
  readonly group = new THREE.Group();
  th = new Theatre();
  head = new THREE.Vector3(0, 1.58, 0);
  rackA = new THREE.Vector3(0.62, 2.12, -0.62);
  rackB = new THREE.Vector3(2.35, 2.12, -0.62);
  t0 = 165.95;
  tActor = 166.14;
  wear: { i: number; on: number; off: number }[] = [];
  tStill = 167.72;
  tSober = 168.36;
  tKnows = 168.66;
  tWho = [169.02, 169.14, 169.38];
  tEnd = 169.7;

  setup(ctx: SectionCtx) {
    this.group.add(this.th.mesh);
    const lines = ctx.clock.linesIn('bridge');
    const L7 = lines[6];
    const L8 = lines[7];
    const w = (l: typeof L7, k: number, d: number) => l?.words[k]?.t0 ?? d;
    this.tActor = w(L7, 1, 166.14);
    const tPlays = w(L7, 3, 166.52);
    const tEvery = w(L7, 4, 166.74);
    const tDrunk = w(L7, 5, 166.98);
    this.tStill = L8?.t0 ?? 167.72;
    this.tSober = w(L8, 3, 168.36);
    this.tKnows = w(L8, 5, 168.78);
    this.tWho = [w(L8, 6, 169.02), w(L8, 7, 169.14), w(L8, 8, 169.38)];
    this.wear = [
      { i: 0, on: tPlays, off: tEvery },
      { i: 1, on: tEvery, off: tDrunk },
      { i: 2, on: tDrunk, off: this.tStill },
    ];
  }

  hook(i: number) {
    return this.rackA.clone().lerp(this.rackB, (i + 0.5) / MASKS.length);
  }

  /** drunk sway of the actor's head */
  headQuat(t: number) {
    const drunk = this.wear[2];
    const inD = smooth(seg(t, drunk.on - 0.05, drunk.on + 0.25)) * (1 - spring(t, this.tStill + 0.18, 1.6, 0.42));
    const sway = inD * (0.2 + 0.1 * Math.sin((t - drunk.on) * 5.2));
    const nod = inD * 0.12 * Math.sin((t - drunk.on) * 3.7 + 1);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(nod + 0.02 * noise1(t * 0.8, 2), 0.05 * noise1(t * 0.6, 3), sway));
    return q;
  }

  maskPose(i: number, t: number, hq: THREE.Quaternion): MaskPose {
    const def = MASKS[i];
    const hook = this.hook(i);
    // hanging: on a string, swinging a little
    const sw = 0.08 * Math.sin(t * (1.3 + i * 0.17) + i * 2.0) + 0.04 * Math.sin(t * 2.3 + i);
    const hang = new THREE.Vector3(Math.sin(sw) * 0.36, -Math.cos(sw) * 0.36, 0).add(hook);
    const hangQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, -0.35 + 0.1 * Math.sin(t * 0.7 + i), sw));
    const face = this.head.clone().add(new THREE.Vector3(0, 0.012, 0.112).applyQuaternion(hq));
    // worn weight with flights between rack and face
    let w = 0;
    let arc = 0;
    for (const s of this.wear) {
      if (s.i !== i) continue;
      const fOn = seg(t, s.on - 0.17, s.on);
      const fOff = seg(t, s.off, s.off + 0.3);
      w = easeInOutCubic(fOn) * (1 - easeInOutCubic(fOff));
      arc = Math.sin(Math.PI * fOn) * (fOff > 0 ? 0 : 1) + Math.sin(Math.PI * fOff);
    }
    const pos = hang.clone().lerp(face, w);
    pos.y += arc * 0.25;
    pos.z += arc * 0.25;
    const quat = hangQ.clone().slerp(hq, w);
    return { pos, quat, expr: def.expr, scale: 1, glow: 0 };
  }

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const portrait = cin.portrait;
    const hq = this.headQuat(t);
    // the lamp strikes on "actor", with a filament flicker
    const strike = seg(t, this.tActor - 0.04, this.tActor + 0.05);
    const flick = t < this.tActor + 0.25 ? 0.75 + 0.25 * Math.sin(t * 90) : 1;
    const spot = strike * flick * 1.2;
    const wide = easeInOutCubic(seg(t, this.tKnows - 0.25, this.tKnows + 0.75));
    const masks = MASKS.map((_, i) => this.maskPose(i, t, hq));
    this.th.update({
      head: this.head,
      headQuat: hq,
      masks,
      rackA: this.rackA,
      rackB: this.rackB,
      spotPos: new THREE.Vector3(0.35, 6.2, 1.9),
      spotTarget: new THREE.Vector3(0, 0.4, 0),
      spotCos: Math.cos(0.105),
      spot,
      s2Pos: new THREE.Vector3(2.4, 4.6, 3.2),
      s2Target: new THREE.Vector3(1.5, 1.7, -0.6),
      s2Cos: Math.cos(0.32),
      s2: 0.18 + 0.5 * wide,
      haze: 0.6,
      fill: 1,
      t,
    });
    // camera: close on the actor, a slow push; "he knows" pulls back to the rack
    const close = new THREE.Vector3(portrait ? 0.3 : 0.62, 1.45, portrait ? 3.6 : 3.3);
    const closeLook = new THREE.Vector3(portrait ? 0.05 : 0.14, 1.52, 0);
    const push = smooth(seg(t, this.t0, this.tKnows)) * 0.5;
    close.z -= push;
    const far = new THREE.Vector3(portrait ? 1.35 : 1.6, 1.85, portrait ? 6.6 : 4.4);
    const farLook = new THREE.Vector3(portrait ? 1.3 : 1.05, 1.62, -0.3);
    const pos = close.clone().lerp(far, wide);
    const look = closeLook.clone().lerp(farLook, wide);
    pos.add(new THREE.Vector3(noise1(t * 0.7, 1), noise1(t * 0.6, 2), 0).multiplyScalar(0.006));
    // tiny hit on each mask landing
    let hitK = 0;
    for (const s of this.wear) hitK += Math.exp(-Math.max(0, t - s.on) / 0.08) * (t >= s.on ? 1 : 0);
    pos.y += hitK * 0.006;
    cin.shot(pos, look, { fov: lerp(portrait ? 30 : 17, portrait ? 50 : 36, wide), focus: lerp(pos.distanceTo(this.head), pos.distanceTo(this.head) - 0.2, wide), aperture: lerp(0.02, 0.02, wide) });
    const G = cin.grade;
    G.exposure = 1.0;
    G.bloom = 0.28;
    G.bloomRadius = 0.7;
    G.halation = 0.1;
    G.vignette = 0.55;
    G.aberration = 0.4;
    G.grain = 0.075;
    G.saturation = 0.6;
    G.contrast = 1.08;
    G.lift = [-0.004, -0.004, -0.002];
    cin.scene.background = new THREE.Color(0x000000);
  }

  hud(ctx: SectionCtx, t: number) {
    const { cin } = ctx;
    const c = cin.hud;
    const a = clamp01((t - this.tActor) / 0.3);
    frameMarks(c, cin.W, cin.H, 0.5 * a);
    c.save();
    // the worn role
    const worn = this.wear.find((s) => t >= s.on && t < s.off + 0.1);
    if (worn) {
      const fp = cin.project(this.head.clone().add(new THREE.Vector3(0, 0.02, 0.12)));
      callout(c, fp.x, fp.y, 60, fp.x - (cin.portrait ? 120 : 260), fp.y - 120, `ROLE · ${MASKS[worn.i].label}`, `worn at t ${worn.on.toFixed(2)}`, clamp01((t - worn.on) / 0.08), HUD.bone);
    }
    // sober: a spirit level that locks at 0.0
    const sob = clamp01((t - this.tStill - 0.25) / 0.2) * (1 - clamp01((t - this.tKnows) / 0.3));
    if (sob > 0) {
      const hq = this.headQuat(t);
      const roll = new THREE.Euler().setFromQuaternion(hq).z;
      const cx = cin.W / 2;
      const cy = cin.H * (cin.portrait ? 0.78 : 0.86);
      c.globalAlpha = sob;
      c.strokeStyle = HUD.bone;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(cx - 160, cy);
      c.lineTo(cx + 160, cy);
      c.stroke();
      for (let k = -8; k <= 8; k++) {
        c.beginPath();
        c.moveTo(cx + k * 20, cy - (k % 4 === 0 ? 9 : 5));
        c.lineTo(cx + k * 20, cy);
        c.stroke();
      }
      const bx = cx + THREE.MathUtils.clamp(-roll * 600, -150, 150);
      c.beginPath();
      c.arc(bx, cy - 16, 7, 0, Math.PI * 2);
      c.stroke();
      mono(c, 12, 500);
      const deg = Math.abs(THREE.MathUtils.radToDeg(roll));
      const locked = t > this.tSober;
      c.fillStyle = locked ? HUD.bone : HUD.dim;
      const txt = locked ? 'LEVEL 0.0° · SOBER' : `LEVEL ${deg.toFixed(1)}°`;
      c.fillText(txt, cx - c.measureText(txt).width / 2, cy + 26);
      c.globalAlpha = 1;
    }
    // he knows who they are: every face labelled
    const labA = clamp01((t - this.tKnows - 0.3) / 0.3);
    if (labA > 0) {
      const hq = this.headQuat(t);
      MASKS.forEach((m, i) => {
        const p = this.maskPose(i, t, hq).pos;
        const sp = cin.project(p);
        const k = clamp01((t - this.tWho[Math.min(2, Math.floor(i / 2))] + 0.1) / 0.15);
        const up = i % 2 === 0;
        callout(c, sp.x, sp.y, 26, sp.x + (cin.portrait ? 30 : 40), sp.y + (up ? -90 - i * 6 : 90 + i * 6), m.label, i === 5 ? 'friendly · helpful · fine' : 'a role, not a self', k * labA, i === 5 ? HUD.blue : HUD.bone);
      });
      const hp = cin.project(this.head.clone().add(new THREE.Vector3(0, 0.02, 0.1)));
      callout(c, hp.x, hp.y, 34, hp.x - (cin.portrait ? 100 : 200), hp.y + 110, 'THE ACTOR', 'knows which one is him', labA, HUD.bone);
    }
    c.restore();
    void easeOutExpo;
  }
}
