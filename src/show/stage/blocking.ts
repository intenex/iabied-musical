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
 *   @do NAME open <opening> [ajar|half]  open the door, the window or the freezer by its handle: walks to the
 *   @do NAME close <opening>      opening's handle mark first (standing up if seated); the prop changes
 *                                 when the hand is on the handle (`since`), with `by` = NAME. `ajar`
 *                                 opens it part way (someone keeping hold of it, talking through the gap)
 *                                 (about 25°); `half` about 50° (wide enough to see who's on the porch past them)
 *   @do NAME switch lamp off|on   the lamp by its wall switch beside the hall doorway: a walk to the
 *                                 lamp-switch mark first (standing up if seated), the prop changes when the
 *                                 hand is on the switch (`since`), `by` = NAME, like an opening; follow with
 *                                 a sit or go to bring them back
 *   A trailing ~ starts the action with the next line instead of in the gap after the previous one.
 *
 * ── @set ─────────────────────────────────────────────────────────────────
 *   @set <prop> <value>           e.g. lamp off · window open · door open · phone up · icecube 0.3
 *                                 · kettle hiss · laptop dim. Values are words or numbers; the look
 *                                 animates the change over its own transition time from `since`.
 *
 * Marks (every look provides these): chair-june, chair-felix, table (standing by it), door (just
 * inside the front door), porch (just outside it, seen through the open door), doorway (to the hall
 * and Ada's room), window, freezer, counter, stove, fridge; offstage: outside, hall. Handle marks
 * (where someone stands to work an opening, clear of its swing): door-handle, window-handle,
 * freezer-handle; door-hold (beyond the open front door's swing, holding it wide by its free edge,
 * then letting go so the closer shuts it away from them).
 *
 * Doors are opened by hands: a walk between the flat and the porch/outside goes through the front
 * door, so it waits until the door is (nearly) open, and if the door is shut the walker opens it on
 * the way. Nobody walks through a closed door, and no opening moves without someone at its handle,
 * unless a script uses a bare `@set door open` (the toy QA flags those).
 *
 * Props and lights the scenes set (looks show what they can): lamp on|off (by hand: `switch`), window open|closed,
 * door open|closed, freezer open|closed, phone up|down, laptop on|closed, icecube 0..1 (what's left
 * of it), kettle on|hiss|shriek|off, letter facedown, blackout 0|1 (the act-end blackout).
 * Held props: letter, box, glass, phone, sandwich, carton, spoon, kettle, mug.
 */

export const MARKS = ['chair-june', 'chair-felix', 'table', 'door', 'porch', 'doorway', 'window', 'freezer', 'counter', 'stove', 'fridge', 'outside', 'hall', 'door-handle', 'window-handle', 'freezer-handle', 'door-hold'] as const;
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
/** a door, the window or the freezer: how long its leaf swings (s); looks animate it over this from `since` */
export const SWING = 0.9;
/** from arriving at a handle mark to the hand on the handle, when an operated prop's `since` lands (s) */
export const REACH = 0.35;
/** a step to a handle mark from right beside it (s) */
export const STEP = 0.6;

/** where someone stands to work each opening (or the lamp), from inside the flat and from the porch side;
 *  `from`: marks it can be worked from without moving */
export const OPERATE: Record<string, { inside: string; outside: string; near: string[]; closeFrom?: string[]; from?: string[] }> = {
  // an ajar or open front door is pushed shut from the room side of its leaf: from just inside it too
  door: { inside: 'door-handle', outside: 'porch', near: ['door', 'porch', 'door-hold'], closeFrom: ['door-handle', 'door', 'door-hold'] },
  window: { inside: 'window-handle', outside: 'window-handle', near: ['window'] },
  freezer: { inside: 'freezer-handle', outside: 'freezer-handle', near: ['freezer', 'fridge', 'counter'] },
  // the lamp is switched at the wall by the hall doorway: a cord high enough to clear faces was out of every reach
  lamp: { inside: 'lamp-switch', outside: 'lamp-switch', near: ['doorway'] },
};
/** the hand stays on the lamp's switch this long after the click (s) */
export const PULL = 0.3;
const PORCH_SIDE: ReadonlySet<string> = new Set(['porch', 'outside']);
/** walking between these two marks goes through the front door */
export const crossesDoor = (a: string, b: string) => PORCH_SIDE.has(a) !== PORCH_SIDE.has(b);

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
  /** who changed it by hand (open/close), when someone did */
  by?: string;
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
    // per-actor: their walks in order, and when the current posture change started
    // each walk keeps its own from/to, so settling at any time (even one ahead of the op being
    // replayed, as `sit <mark>` does when it schedules the sit after the walk, or an opening does
    // when it walks to the handle first) never loses where a walk began
    type Walk = { t0: number; dur: number; from: string; to: string };
    const walks: Record<string, Walk[]> = {};
    const lastWalk = (id: string): Walk | undefined => walks[id]?.[walks[id].length - 1];
    const post: Record<string, { t0: number; dur: number }> = {};
    /** an actor busy at a handle until then (s) */
    const busy: Record<string, number> = {};
    /** prop changes made by hand, landing when the hand reaches the handle (after the op that asked) */
    const pending: { t: number; prop: string; value: string; by: string }[] = [];
    const looks: Record<string, { what: string; t1: number }> = {};
    const gest: Record<string, { name: string; t0: number }> = {};
    /** instant if the op comes before the first moment of the scene */
    const instant = (op: Op) => op.t < 0.05;
    /** when this actor is free again (after an ongoing stand-up or walk) */
    const freeAt = (id: string) => {
      const w = lastWalk(id);
      return Math.max(post[id] ? post[id].t0 + post[id].dur : -1e9, w ? w.t0 + w.dur : -1e9, busy[id] ?? -1e9);
    };
    const applyPending = (upTo: number) => {
      pending.sort((x, y) => x.t - y.t);
      while (pending.length && pending[0].t <= upTo) {
        const p = pending.shift()!;
        props[p.prop] = { value: p.value, prev: props[p.prop]?.value, since: p.t, by: p.by };
      }
    };
    /** a prop's value and since at time `at`, counting hand changes still to land */
    const propAt = (prop: string, at: number) => {
      let v = props[prop] ? { value: props[prop].value, since: props[prop].since } : { value: '' as string | number, since: -1e9 };
      for (const p of pending) if (p.prop === prop && p.t <= at && p.t >= v.since) v = { value: p.value, since: p.t };
      return v;
    };

    const settle = (a: ActorState, upTo: number) => {
      // resolve progress of the actor's current walk / posture change at time upTo
      const ws = walks[a.id];
      if (ws?.length) {
        let w = ws[0];
        for (const x of ws) if (x.t0 <= upTo) w = x;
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
      const from = lastWalk(a.id)?.to ?? a.to;
      (walks[a.id] ??= []).push({ t0, dur, from, to });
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

    /** work an opening by hand from t0: to its handle mark if not there, then the hand on the handle; returns when */
    const operate = (a: ActorState, prop: string, value: string, t0: number) => {
      settle(a, t0);
      const here = lastWalk(a.id)?.to ?? a.to;
      const o = OPERATE[prop];
      const mark = !o ? here : o.from?.includes(here) || (value === 'closed' && o.closeFrom?.includes(here)) ? here : PORCH_SIDE.has(here) ? o.outside : o.inside;
      let tHand = t0 + REACH;
      if (here !== mark) {
        const start = startPosture(a, 'stand', t0);
        const dur = o?.near.includes(here) ? STEP : WALK;
        startWalk(a, mark, start, dur);
        tHand = start + dur + REACH;
      }
      pending.push({ t: tHand, prop, value, by: a.id });
      // a close is a push (the set's closers carry the leaf home), so the hand is free at once; a switch is a short press
      busy[a.id] = tHand + (prop === 'lamp' ? PULL : value === 'closed' ? 0.15 : SWING * 0.6);
      return tHand;
    };
    /** a walk through the front door starting at t0: when it can set off (the door nearly open, opened by the walker if shut) */
    const throughDoor = (a: ActorState, t0: number) => {
      const d = propAt('door', t0);
      if (d.value === 'open') return Math.max(t0, d.since + SWING * 0.8);
      return operate(a, 'door', 'open', t0) + SWING * 0.8;
    };

    for (const op of this.ops) {
      // the opening staging holds from before the first frame too (a shutter's sub-frames sample t < 0)
      if (op.t > t && !instant(op)) break;
      applyPending(op.t);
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
          delete walks[a.id];
          break;
        case 'enter':
          a.from = a.to = x;
          a.u = 1;
          a.present = true;
          delete walks[a.id];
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
          let start = startPosture(a, 'stand', t0);
          if (instant(op)) {
            a.from = a.to = x;
            a.present = !OFFSTAGE.has(x);
          } else {
            settle(a, start);
            if (crossesDoor(lastWalk(a.id)?.to ?? a.to, x)) start = throughDoor(a, start);
            startWalk(a, x, start, dur);
          }
          break;
        }
        case 'open':
        case 'close': {
          const value = op.verb === 'open' ? (y === 'ajar' || y === 'half' ? y : 'open') : 'closed';
          if (instant(op)) props[x] = { value, prev: props[x]?.value, since: -1e9, by: a.id };
          else operate(a, x, value, t0);
          break;
        }
        case 'switch': {
          // `switch lamp off|on`: at the wall switch
          if (instant(op)) props[x] = { value: y, prev: props[x]?.value, since: -1e9, by: a.id };
          else operate(a, x, y, t0);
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
    applyPending(t);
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
