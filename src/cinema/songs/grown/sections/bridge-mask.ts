import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { CrackingShoggoth } from './bridge-shog.ts';
import { rig, defaultShoggoth } from '../../../heroes/shoggoth.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { Dust } from '../../../dust.ts';
import { clamp01, easeInOutCubic, easeOutExpo, lerp, noise1, seg, smooth } from '../../../kit/anim.ts';
import { HUD, callout, frameMarks, mono } from '../../../hud.ts';
import { BRIDGE, SHARED } from '../copy.ts';
import { eyeTag, tagK } from './tags.ts';

// ---------------------------------------------------------------- tuning
/** the grade: a product shot (the crack on "friend" adds aberration and glitch in update) */
/**
 * 16:9: a soft dark pool laid over the picture under the read-along (low, centred), from "Train" on, so the creature's
 * striped limbs don't swallow the line's not-yet-sung words (critic 3, sweep 10). `y` and the radii are fractions of
 * the frame; `a` is the darkness at the centre; `fade` (s) is how long it takes to come up. 0 turns it off.
 */
const MASK_LYRIC_SHADE = { a: 0.72, y: 0.8, rx: 0.4, ry: 0.15, fade: 0.4 };
/** the persona rows' glitch on "friend": what it blocks out (▮). English: the vowels. Kana and CJK ideographs are
 *  matched too, and every third of them from the second is blocked (ja and zh-Hans rows have no vowels). */
const MASK_GLITCH = /[AEIOU]|[\u3040-\u30ff\u4e00-\u9fff]/g;

const GRADE = {
  exposure: 1.05,
  bloom: 0.3,
  halation: 0.12,
  /** vignette before / after the pull-back */
  vignette: [0.3, 0.55] as [number, number],
  aberration: 0.5,
  grain: 0.07,
  saturation: 0.7,
  contrast: 1.06,
  lift: [0, 0, 0] as [number, number, number],
};

/**
 * "Train it to talk like a friend all you like / Doesn't make it your friend".
 * The friendly mask, lit like a product shot, turning slowly on a soft studio
 * sweep. The camera pulls back: the studio light falls away and the mask is
 * held up by a tentacle of the shoggoth in the dark. On "Doesn't" the mask
 * tilts away, the eyes behind it open, and on "friend" it cracks.
 */
export class MaskShot {
  readonly group = new THREE.Group();
  shog = new CrackingShoggoth();
  atmo = new Atmosphere();
  dust!: Dust;
  /** fallbacks (shot start, line/word onsets, section end); all set from the clock by bridge.ts / setup */
  t0 = 169.7;
  tTrain = 169.76;
  tLike = 171.16;
  tDoesnt = 171.34;
  tFriend = 172.04;
  tEnd = 172.53;
  origin = new THREE.Vector3(0, 0, 0);

  setup(ctx: SectionCtx) {
    this.group.add(this.atmo.mesh, this.shog.mesh);
    this.dust = new Dust(ctx.cin.lensUniforms, 1200, new THREE.Vector3(12, 8, 12), new THREE.Color(0.8, 0.85, 1.0));
    this.dust.mat.uniforms.uAmt.value = 0.3;
    this.group.add(this.dust.points);
    const lines = ctx.clock.linesIn('bridge');
    const L9 = lines[8];
    const L10 = lines[9];
    this.tTrain = L9?.t0 ?? this.tTrain;
    this.tLike = L9?.words[L9.words.length - 1]?.t0 ?? this.tLike;
    this.tDoesnt = L10?.t0 ?? this.tDoesnt;
    this.tFriend = L10?.words[L10.words.length - 1]?.t0 ?? this.tFriend;
    this.tEnd = ctx.clock.range('bridge')[1];
  }

  params(t: number, camPos: THREE.Vector3) {
    const rev = smooth(seg(t, this.tDoesnt - 0.05, this.tDoesnt + 0.6));
    const eyes = easeOutExpo(seg(t, this.tDoesnt + 0.12, this.tDoesnt + 0.5));
    const crack = easeInOutCubic(seg(t, this.tFriend - 0.02, this.tFriend + 0.35));
    return {
      grow: 1,
      agitation: 0.4, // constant: the rig's tentacle phase is t*agitation
      pulse: Math.exp(-Math.max(0, t - this.tFriend) / 0.15) * (t >= this.tFriend ? 1 : 0),
      eyesOpen: eyes,
      gaze: camPos,
      mask: 1,
      maskLift: 0.12 * rev + 0.05 * crack,
      glow: 0.2 + 0.85 * rev,
      crack,
      lines: 1,
      pos: this.origin,
      scale: 1,
      yaw: -0.25,
    };
  }

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const portrait = cin.portrait;
    // pose once with a provisional gaze to find the mask
    this.shog.update(t, this.params(t, new THREE.Vector3(0, 0, 10)));
    const M = this.shog.last.mask;
    // frame on a steady anchor: the live mask position early (the product shot
    // follows it), a fixed reference pose once the creature starts to writhe
    const ref = rig(this.t0 + 0.4, { ...defaultShoggoth(), ...this.params(this.t0 + 0.4, new THREE.Vector3(0, 0, 10)) }).mask;
    const follow = 1 - smooth(seg(t, this.tTrain + 0.2, this.tTrain + 1.0));
    const mc = ref.c.clone().lerp(M.c, follow);
    const face = new THREE.Vector3(0, 0, 1).applyQuaternion(ref.q.clone().slerp(M.q, follow));
    const pull = easeInOutCubic(seg(t, this.tTrain + 0.35, this.tDoesnt + 0.25));
    const push = smooth(seg(t, this.tDoesnt + 0.2, this.tEnd));
    // product shot: close and slightly low, orbiting the turning mask
    const orbit = 0.42 - 0.3 * (t - this.t0);
    const closeOff = new THREE.Vector3(Math.sin(orbit) * 2.5, -0.12, Math.cos(orbit) * 2.5);
    const close = mc.clone().addScaledVector(face, 0.1).add(closeOff);
    const body = this.origin.clone().add(new THREE.Vector3(0.1, 0.2, 0));
    const wide = mc.clone().lerp(body, 0.5).add(new THREE.Vector3(portrait ? -0.6 : -1.2, 0.65, portrait ? 7.6 : 5.8));
    const pos = close.clone().lerp(wide, pull);
    // after the reveal a slow push toward the eyes
    pos.lerp(body.clone().add(new THREE.Vector3(-0.4, 0.4, 4.2)), push * 0.35);
    // the mask sits high in the product shot: the read-along line lives below it
    const look = mc.clone().add(new THREE.Vector3(0, -0.2, 0)).lerp(mc.clone().lerp(body, 0.55), pull);
    const sh = new THREE.Vector3(noise1(t * 0.8, 1), noise1(t * 0.7, 2), 0).multiplyScalar(0.01 + 0.03 * Math.exp(-Math.max(0, t - this.tFriend) / 0.2) * (t > this.tFriend ? 1 : 0));
    pos.add(sh);
    const focusD = lerp(pos.distanceTo(mc), lerp(pos.distanceTo(mc), pos.distanceTo(body), 0.45), smooth(seg(t, this.tDoesnt, this.tDoesnt + 0.45)));
    cin.shot(pos, look, { fov: lerp(portrait ? 40 : 26, portrait ? 44 : 34, pull), focus: focusD, aperture: lerp(0.02, 0.03, pull) });
    // final pose with the real gaze
    this.shog.update(t, this.params(t, cin.camera.position.clone()));
    // lighting: the product-shot key softens to the creature's own
    const U = this.shog.mat.uniforms;
    U.uKeyDir.value.set(lerp(-0.35, -0.6, pull), lerp(0.55, 0.75, pull), lerp(0.75, 0.35, pull)).normalize();
    U.uKeyCol.value.set(1, 0.97, 0.92).multiplyScalar(lerp(1.25, 1.0, pull));
    U.uRimCol.value.set(0.3, 0.55, 1.2).multiplyScalar(lerp(0.5, 0.8, pull));
    // studio sweep: a soft glow behind the mask that falls away with the pull
    const studio = 1 - smooth(seg(t, this.tTrain + 0.6, this.tDoesnt));
    const A = this.atmo.mat.uniforms;
    A.uGlowDir.value.copy(mc.clone().sub(cin.camera.position).normalize());
    A.uGlowCol.value.setRGB(0.14 * studio + 0.006, 0.14 * studio + 0.008, 0.15 * studio + 0.014);
    A.uTop.value.setRGB(0.02 * studio + 0.004, 0.02 * studio + 0.005, 0.022 * studio + 0.009);
    A.uBottom.value.setRGB(0.01 * studio + 0.001, 0.01 * studio + 0.0015, 0.011 * studio + 0.003);
    this.atmo.update(t);
    this.dust.update(t);
    const G = cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = GRADE.bloom;
    G.halation = GRADE.halation;
    G.vignette = lerp(GRADE.vignette[0], GRADE.vignette[1], pull);
    G.aberration = GRADE.aberration + 1.5 * Math.exp(-Math.max(0, t - this.tFriend) / 0.12) * (t > this.tFriend ? 1 : 0);
    G.grain = GRADE.grain;
    G.saturation = GRADE.saturation;
    G.contrast = GRADE.contrast;
    G.glitch = t > this.tFriend ? 0.3 * Math.exp(-(t - this.tFriend) / 0.12) : 0;
    G.lift = [...GRADE.lift];
    cin.scene.background = new THREE.Color(0x000000);
  }

  hud(ctx: SectionCtx, t: number) {
    const { cin } = ctx;
    const c = cin.hud;
    frameMarks(c, cin.W, cin.H, 0.5);
    if (!cin.portrait && MASK_LYRIC_SHADE.a > 0) {
      const S = MASK_LYRIC_SHADE;
      const sa = S.a * smooth(clamp01((t - this.tTrain + S.fade) / S.fade));
      if (sa > 0.001) {
        const rx = cin.W * S.rx;
        c.save();
        c.translate(cin.W / 2, cin.H * S.y);
        c.scale(1, (cin.H * S.ry) / rx);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, `rgba(3,5,10,${sa})`);
        g.addColorStop(0.55, `rgba(3,5,10,${sa * 0.6})`);
        g.addColorStop(1, 'rgba(3,5,10,0)');
        c.fillStyle = g;
        c.fillRect(-rx, -rx, 2 * rx, 2 * rx);
        c.restore();
      }
    }
    const M = this.shog.last?.mask;
    if (!M) return;
    // the persona readout, product-label style, glitching to red on "friend"
    const a = clamp01((t - this.tTrain - 0.2) / 0.3);
    const cracked = t > this.tFriend;
    const rows = BRIDGE.mask.persona;
    c.save();
    c.globalAlpha = a;
    const x0 = cin.portrait ? 60 : 96;
    const y0 = cin.portrait ? cin.H * 0.14 : 130;
    rows.forEach((r, i) => {
      const k = clamp01((t - this.tTrain - 0.25 - i * 0.14) / 0.12);
      if (k <= 0) return;
      mono(c, i === 0 ? 12 : 22, i === 0 ? 500 : 400);
      const glitch = cracked && i > 0 && Math.floor(t * 24 + i) % 3 === 0;
      c.fillStyle = cracked && i > 0 ? HUD.red : i === 0 ? HUD.dim : HUD.bone;
      // English blocks its vowels; a ja or zh-Hans row (no vowels to find) blocks every third character from the
      // second (友▮的, 乐▮助人), so the line glitches as much as English and still reads. English is unchanged.
      const txt = glitch ? r.replace(MASK_GLITCH, (ch, k: number) => (/[AEIOU]/.test(ch) || k % 3 === 1 ? '▮' : ch)) : r;
      c.globalAlpha = a * k;
      c.fillText(txt, x0 + (glitch ? 4 : 0), y0 + i * 34 + (i > 0 ? 8 : 0));
      if (i > 0) {
        mono(c, 11, 400);
        c.fillStyle = cracked ? HUD.red : HUD.blue;
        c.fillText(cracked ? BRIDGE.mask.unverified : BRIDGE.mask.trained, x0 + 190, y0 + i * 34 + 8);
      }
    });
    // eyes behind it
    const eyesA = clamp01((t - this.tDoesnt - 0.25) / 0.2);
    if (eyesA > 0) {
      const eyes = this.shog.eyesOnScreen(cin);
      // label rows per side, pushed apart so chips never overlap
      const tk = tagK(cin.portrait);
      const items = eyes
        .map((e, i) => ({ e, i }))
        .filter(({ e, i }) => i < 6 && SHARED.eyeLabels[i] && e.visible)
        .map(({ e, i }) => ({ e, i, right: e.x > cin.cx, ly: e.y - 40 }));
      for (const side of [false, true]) {
        const col = items.filter((it) => it.right === side).sort((a, b) => a.ly - b.ly);
        for (let k = 1; k < col.length; k++) col[k].ly = Math.max(col[k].ly, col[k - 1].ly + 46 * tk);
        // keep the whole column above the lyric zone
        const over = (col[col.length - 1]?.ly ?? 0) - cin.H * 0.66;
        if (over > 0) col.forEach((it) => (it.ly -= over));
      }
      items.forEach(({ e, i, right, ly }) => {
        const lx = right ? Math.max(e.x + 90, cin.W * 0.7) : Math.min(e.x - 90, cin.W * 0.3);
        eyeTag(c, cin.W, cin.H, e.x, e.y, 16 + e.r * 60, lx, ly, SHARED.eyeLabels[i]!, eyesA * clamp01((t - this.tDoesnt - 0.25 - i * 0.07) / 0.1), i === 0 ? HUD.red : HUD.blue, tk, cin.H * 0.12);
      });
    }
    c.restore();
  }
}
