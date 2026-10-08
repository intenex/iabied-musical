import type { SceneTiming, TimedEvent } from '../types.ts';

/**
 * BLOCKING: where everyone is, and what state every prop and light is in, at
 * any time t of a scene. It reads the `@do` / `@set` lines of the script (timed
 * by tools/voice into SceneTiming.events) and is style-independent: a look
 * resolves the marks and props into its own set.
 *
 * Pure function of time: at(t) replays every event up to t (scenes have a few
 * dozen), so frames can render out of order.
 *
 * ── @do vocabulary ───────────────────────────────────────────────────────
 *   @do NAME at <mark>            place instantly (offstage marks: outside, hall)
 *   @do NAME sit [mark]           sit (walking to the mark first if it's given and elsewhere)
 *   @do NAME stand                stand up where they are
 *   @do NAME go <mark> [secs]     walk there (default WALK s); stands up first if seated
 *   @do NAME enter <mark>         appear at an offstage mark (outside, hall); follow with go/sit
 *   @do NAME exit <mark> [secs]   walk to an offstage mark and leave
 *   @do NAME face <target>        turn the body toward a mark or another actor (until changed)
 *   @do NAME look <target> [secs] eyes (and head) on a prop, mark or actor for secs (default 2)
 *   @do NAME hold <prop> [L|R]    pick up / keep holding (default right hand)
 *   @do NAME drop <prop>          put it down where they are (the look decides the spot)
 *   @do NAME give <prop> <NAME>   hand it over
 *   @do NAME gesture <name>       a one-shot gesture (GESTURES below)
 *   A trailing ~ starts the action with the next line instead of in the gap after the previous one.
 *
 * ── @set ─────────────────────────────────────────────────────────────────
 *   @set <prop> <value>           e.g. lamp off · window open · door open · phone up · icecube 0.3
 *                                 · kettle hiss · laptop dim. Values are words or numbers; the look
 *                                 animates the change over its own transition time from `since`.
 *
 * Marks (every look provides these): chair-june, chair-felix, table (standing by it), door (just
 * inside the front door), porch (just outside it, seen through the open door), doorway (to the hall
 * and Ada's room), window, freezer, counter, stove, fridge; offstage: outside, hall.
 *
 * Props and lights the scenes set (looks show what they can): lamp on|off, window open|closed,
 * door open|closed, freezer open|closed, phone up|down, laptop on|closed, icecube 0..1 (what's left
 * of it), kettle on|hiss|shriek|off, letter facedown, blackout 0|1 (the act-end blackout).
 * Held props: letter, box, glass, phone, sandwich, carton, spoon, kettle, mug.
 */

export const MARKS = ['chair-june', 'chair-felix', 'table', 'door', 'porch', 'doorway', 'window', 'freezer', 'counter', 'stove', 'fridge', 'outside', 'hall'] as const;
export type Mark = (typeof MARKS)[number];
export const OFFSTAGE: ReadonlySet<string> = new Set(['outside', 'hall']);
export const GESTURES = ['point', 'shrug', 'raise', 'laugh', 'rub-eyes', 'facepalm', 'nod', 'shake', 'wave', 'sip', 'count', 'spread', 'lean-in', 'sit-back'] as const;

/** default walk time between marks (s) */
export const WALK = 1.6;
/** sitting down / standing up (s) */
export const SIT = 0.9;
/** a one-shot gesture (s) */
export const GESTURE = 1.3;
/** a look override lasts this long unless given (s) */
export const LOOK = 2;

export type Posture = 'sit' | 'stand';

export interface ActorState {
  id: string;
  /** on stage (false when at an offstage mark and not walking) */
  present: boolean;
  /** walking from → to; u = 0..1 eased progress (from === to when settled) */
  from: string;
  to: string;
  u: number;
  /** raw 0..1 progress of the walk (for a gait cycle) and its duration */
  walkT: number;
  walkDur: number;
  posture: Posture;
  /** blending from the previous posture: 0 = still in `postureFrom`, 1 = fully in `posture` */
  postureFrom: Posture;
  postureU: number;
  face?: string;
  look?: string;
  hold: { L?: string; R?: string };
  gesture?: { name: string; u: number };
}

export interface PropState {
  value: string | number;
  prev: string | number | undefined;
  /** when it changed (s) */
  since: number;
}

export interface StageState {
  t: number;
  actors: Record<string, ActorState>;
  props: Record<string, PropState>;
}

const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

interface Op {
  t: number;
  who?: string;
  verb: string;
  args: string[];
  src: number;
}

export class Blocking {
  private ops: Op[];

  /**
   * @param timing the scene's timing (events of kind 'do' / 'set')
   * @param cast   actor ids the scene uses (each starts offstage at `outside` unless placed)
   * @param initialProps prop values before any @set (e.g. { lamp: 'on' })
   */
  constructor(
    timing: Pick<SceneTiming, 'events'>,
    readonly cast: string[],
    private initialProps: Record<string, string | number> = {},
  ) {
    this.ops = timing.events
      .filter((e: TimedEvent) => e.kind === 'do' || e.kind === 'set')
      .map((e) => {
        const words = e.text.trim().split(/\s+/);
        if (e.kind === 'set') return { t: e.t, verb: 'set', args: words, src: e.src };
        const [who, verb, ...args] = words;
        return { t: e.t, who, verb, args, src: e.src };
      })
      .sort((a, b) => a.t - b.t);
  }

  at(t: number): StageState {
    const actors: Record<string, ActorState> = {};
    for (const id of this.cast)
      actors[id] = { id, present: false, from: 'outside', to: 'outside', u: 1, walkT: 1, walkDur: WALK, posture: 'stand', postureFrom: 'stand', postureU: 1, hold: {} };
    const props: Record<string, PropState> = {};
    for (const [k, v] of Object.entries(this.initialProps)) props[k] = { value: v, prev: undefined, since: -1e9 };
    // per-actor: when the current walk / posture change started, and its target times
    // a walk keeps its own from/to, so settling it at any time (even one ahead of the op being
    // replayed, as `sit <mark>` does when it schedules the sit after the walk) never loses where it began
    const walk: Record<string, { t0: number; dur: number; from: string; to: string }> = {};
    const post: Record<string, { t0: number; dur: number }> = {};
    const looks: Record<string, { what: string; t1: number }> = {};
    const gest: Record<string, { name: string; t0: number }> = {};
    /** instant if the op comes before the first moment of the scene */
    const instant = (op: Op) => op.t < 0.05;
    /** when this actor is free again (after an ongoing stand-up or walk) */
    const freeAt = (id: string) => Math.max(post[id] ? post[id].t0 + post[id].dur : -1e9, walk[id] ? walk[id].t0 + walk[id].dur : -1e9);

    const settle = (a: ActorState, upTo: number) => {
      // resolve progress of the actor's current walk / posture change at time upTo
      const w = walk[a.id];
      if (w) {
        const r = Math.min(1, Math.max(0, (upTo - w.t0) / w.dur));
        a.walkT = r;
        a.walkDur = w.dur;
        a.u = ease(r);
        a.from = w.from;
        a.to = w.to;
        a.present = true;
        if (r >= 1) {
          a.from = w.to;
          a.u = 1;
          a.walkT = 1;
          if (OFFSTAGE.has(w.to)) a.present = false;
        }
      }
      const p = post[a.id];
      if (p) a.postureU = ease(Math.min(1, Math.max(0, (upTo - p.t0) / p.dur)));
    };
    const startWalk = (a: ActorState, to: string, t0: number, dur: number) => {
      settle(a, t0);
      // a new walk starts from where the last one was heading (a snap if it was cut short; rare)
      const from = a.u < 1 ? a.to : a.from;
      walk[a.id] = { t0, dur, from, to };
      settle(a, t0);
    };
    const startPosture = (a: ActorState, p: Posture, t0: number) => {
      settle(a, t0);
      if (a.posture === p) return t0;
      a.postureFrom = a.posture;
      a.posture = p;
      a.postureU = 0;
      post[a.id] = { t0, dur: SIT };
      return t0 + SIT;
    };

    for (const op of this.ops) {
      // the opening staging holds from before the first frame too (a shutter's sub-frames sample t < 0)
      if (op.t > t && !instant(op)) break;
      if (op.verb === 'set') {
        const [prop, ...rest] = op.args;
        const raw = rest.join(' ');
        const num = Number(raw);
        const value: string | number = raw !== '' && Number.isFinite(num) ? num : raw;
        props[prop] = { value, prev: props[prop]?.value, since: instant(op) ? -1e9 : op.t };
        continue;
      }
      const a = op.who ? actors[op.who] : undefined;
      if (!a) continue;
      const [x, y] = op.args;
      const t0 = Math.max(op.t, freeAt(a.id));
      switch (op.verb) {
        case 'at':
          a.from = a.to = x;
          a.u = 1;
          a.walkT = 1;
          a.present = !OFFSTAGE.has(x);
          delete walk[a.id];
          break;
        case 'enter':
          a.from = a.to = x;
          a.u = 1;
          a.present = true;
          delete walk[a.id];
          break;
        case 'sit': {
          if (instant(op)) {
            if (x) a.from = a.to = x;
            a.present = true;
            a.posture = a.postureFrom = 'sit';
            a.postureU = 1;
            break;
          }
          let start = t0;
          if (x && x !== a.to) {
            start = startPosture(a, 'stand', start);
            startWalk(a, x, start, Number(y) || WALK);
            start += Number(y) || WALK;
          }
          startPosture(a, 'sit', start);
          break;
        }
        case 'stand':
          if (instant(op)) {
            a.posture = a.postureFrom = 'stand';
            a.postureU = 1;
          } else startPosture(a, 'stand', t0);
          break;
        case 'go':
        case 'exit': {
          const dur = Number(y) || WALK;
          const start = startPosture(a, 'stand', t0);
          if (instant(op)) {
            a.from = a.to = x;
            a.present = !OFFSTAGE.has(x);
          } else startWalk(a, x, start, dur);
          break;
        }
        case 'face':
          a.face = x;
          break;
        case 'look':
          looks[a.id] = { what: x, t1: op.t + (Number(y) || LOOK) };
          break;
        case 'hold':
          a.hold[(y === 'L' ? 'L' : 'R') as 'L' | 'R'] = x;
          break;
        case 'drop':
          if (a.hold.L === x) delete a.hold.L;
          if (a.hold.R === x) delete a.hold.R;
          break;
        case 'give': {
          if (a.hold.L === x) delete a.hold.L;
          if (a.hold.R === x) delete a.hold.R;
          const b = y ? actors[y] : undefined;
          if (b) b.hold.R = x;
          break;
        }
        case 'gesture':
          gest[a.id] = { name: x, t0: op.t };
          break;
      }
    }
    for (const a of Object.values(actors)) {
      settle(a, t);
      const l = looks[a.id];
      if (l && t < l.t1) a.look = l.what;
      const g = gest[a.id];
      if (g && t >= g.t0 && t < g.t0 + GESTURE) a.gesture = { name: g.name, u: (t - g.t0) / GESTURE };
    }
    return { t, actors, props };
  }
}

/** a prop's value as a number (0..1 transitions use `since`), with a default */
export function propNum(s: StageState, prop: string, dflt: number): number {
  const v = s.props[prop]?.value;
  return typeof v === 'number' ? v : dflt;
}

/** 0..1 how far a prop is into its current value (for animating a change over `dur` s) */
export function propChange(s: StageState, prop: string, dur: number): number {
  const p = s.props[prop];
  if (!p) return 1;
  return Math.max(0, Math.min(1, (s.t - p.since) / dur));
}
