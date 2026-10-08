import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../cinema/song.ts';
import type { SubFrame } from '../../cinema/cinema.ts';
import type { Look, SceneInfo, StageFrame } from './look.ts';

/**
 * The stage: runs one book scene. Each sub-frame it asks the Blocking where
 * everyone is, the Director for the acting cues and the shot, and hands a
 * StageFrame to the look on screen.
 *
 * Two looks: the Designer Toy kitchen, and Lumen (lines of light) whenever the
 * lamp is off (Act II: June switches it off in scene 10 and back on in 13).
 * The switch: the toy kitchen plays the lamp going out over TOY_LIGHTS_OUT s
 * (from the @set's time), then Lumen takes over and draws itself on; when the
 * lamp comes back on, the toy kitchen takes over at once and lights up.
 *
 * Looks register in LOOKS; `?look=preview` forces the blocking preview (grey
 * stand-ins) for checking a scene's staging before the real looks exist.
 */

/** how long the toy kitchen plays the lamp going out before Lumen takes over (s) */
export const TOY_LIGHTS_OUT = 0.8;

const LOOKS: Record<string, () => Promise<{ createLook(): Look }>> = {
  toy: () => import('../../cinema/look/toy/look.ts'),
  lumen: () => import('../../cinema/look/lumen/look.ts'),
  preview: () => import('./preview-look.ts'),
  // the overture and curtain call: the city outside, wrapping the toy kitchen for its interior
  exterior: () => import('../../cinema/look/exterior/look.ts'),
};

const forced = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('look') : null;

interface Loaded {
  name: string;
  look: Look;
  group: THREE.Group;
}

/** which look is on screen at frame time t */
function lookName(scene: SceneInfo, t: number): string {
  if (forced) return forced;
  if (scene.meta.set === 'city' || scene.meta.set === 'city-dawn') return 'exterior';
  const lamp = scene.blocking.at(t).props.lamp;
  if (!lamp || lamp.value !== 'off') return 'toy';
  return t >= lamp.since + TOY_LIGHTS_OUT ? 'lumen' : 'toy';
}

/** when the look on screen at t took over */
function switchedAt(scene: SceneInfo, t: number): number {
  const name = lookName(scene, t);
  let lo = 0;
  // scan back in 0.1 s steps (scenes are short; this runs once per frame)
  for (let s = t; s >= 0; s -= 0.1) {
    if (lookName(scene, s) !== name) {
      lo = s + 0.1;
      break;
    }
  }
  return lo;
}

function looksUsed(scene: SceneInfo): string[] {
  if (forced) return [forced];
  const names = new Set<string>();
  const end = scene.timing.duration;
  for (let s = 0; s <= end; s += 0.25) names.add(lookName(scene, s));
  return [...names];
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    const scene = ctx.shared.scene as SceneInfo;
    const loaded: Loaded[] = [];
    for (const name of looksUsed(scene)) {
      const mod = await (LOOKS[name] ?? LOOKS.preview)();
      const look = mod.createLook();
      const group = new THREE.Group();
      group.name = `look-${name}`;
      ctx.group.add(group);
      await look.setup(ctx.cin, scene, group);
      loaded.push({ name, look, group });
    }
    ctx.shared.looks = loaded;
  },
  async prepare(ctx, t) {
    const f = frameAt(ctx, t, t);
    const cur = current(ctx, t);
    if (cur?.look.prepare) await cur.look.prepare(ctx.cin, f);
  },
  update(ctx, sub: SubFrame) {
    const cur = current(ctx, sub.frameT);
    const all = ctx.shared.looks as Loaded[];
    for (const l of all) l.group.visible = l === cur;
    if (!cur) return;
    cur.look.frame(ctx.cin, frameAt(ctx, sub.t, sub.frameT), sub);
  },
  hud(ctx, t) {
    const cur = current(ctx, t);
    if (cur?.look.hud) cur.look.hud(ctx.cin, frameAt(ctx, t, t));
  },
  samples: (ctx, t) => current(ctx, t)?.look.samples ?? 4,
};

function current(ctx: SectionCtx, frameT: number): Loaded | undefined {
  const all = ctx.shared.looks as Loaded[] | undefined;
  if (!all?.length) return undefined;
  const name = lookName(ctx.shared.scene as SceneInfo, frameT);
  return all.find((l) => l.name === name) ?? all[0];
}

function frameAt(ctx: SectionCtx, t: number, frameT: number): StageFrame {
  const scene = ctx.shared.scene as SceneInfo;
  const state = scene.blocking.at(t);
  const cues: StageFrame['cues'] = {};
  for (const id of scene.cast) cues[id] = scene.director.actor(id, t);
  return {
    t,
    frameT,
    state,
    cues,
    shot: scene.director.shot(frameT),
    clock: scene.clock0 + t / 3600,
    scene,
    sinceSwitch: frameT - switchedAt(scene, frameT),
  };
}

export default section;
