import type { Act, Film } from '../content/catalog.ts';

/**
 * THE SHOW: the whole musical as one continuous film. Spoken book scenes
 * (show/book/*.md) stitch the 19 songs together; see docs/16-the-show.md.
 *
 * Data flow:
 *   show/book/NN-slug.md ──parseScript (src/show/script.ts)──► SceneScript
 *        │                                                        │
 *        └── tools/voice (ElevenLabs v4, cached in show/voice/) ──► public/show/timing/<id>.json (SceneTiming)
 *                                                                 public/show/audio/<id>.m4a
 *   SceneTiming drives the scene renderer (lip-sync, acting, camera) and the
 *   site's subtitles; src/show/running-order.ts strings scenes and songs together.
 */

/** the scene file's front matter */
export interface SceneMeta {
  /** 'book-01' … (file show/book/01-prologue.md → id book-01; 09b-knock.md → book-09b) */
  id: string;
  title: string;
  /** the kitchen clock, e.g. '11:52 PM' (drives the window light: night → dawn) */
  clock?: string;
  /** set name, e.g. 'kitchen' */
  set?: string;
  act?: Act;
  /** catalog id of the song this scene leads into */
  before?: string;
  /** catalog id of the song that played before it */
  after?: string;
  /** fade the next song's instrumental in under the last `lead` seconds of the scene */
  underscore?: { song: string; lead: number };
  /** room tone under the whole scene, as a sound-generation prompt ("a quiet kitchen at night, fridge hum") */
  ambience?: string;
  /** 'medley': the scene's audio is cut from the songs' stems by tools/voice/medley.ts (overture, curtain call), not voiced */
  audio?: string;
}

/** one spoken line: `JUNE: [tired] They're going to *build* it--` */
export interface ScriptLine {
  kind: 'line';
  /** cast id (show/cast.json), e.g. 'JUNE' */
  speaker: string;
  /** exactly what the voice model gets, audio tags included: "[tired] They're going to build it—" */
  tts: string;
  /** what the subtitles show: tags removed, *emphasis* markers removed */
  text: string;
  /** every [audio tag] in the line, in order ('tired', 'laughs' …) */
  tags: string[];
  /** words marked *like this* (gesture and camera hits) */
  emph: string[];
  /** the line ends in -- : the next speaker cuts in before it finishes */
  interrupted: boolean;
  /** inside a play-along side question block */
  side?: string;
  /** 1-based source line in the .md, for error messages and edit maps */
  src: number;
}

export interface ScriptDirection {
  kind: 'direction';
  /** "(FELIX picks up the letter.)" without the brackets */
  text: string;
  side?: string;
  src: number;
}

/** `@shot close JUNE`, `@shot wide`, `@shot push FELIX` — camera override for the next line */
export interface ScriptShot {
  kind: 'shot';
  spec: string;
  side?: string;
  src: number;
}

/** `@beat 1.5` — silence, in seconds, before the next line */
export interface ScriptBeat {
  kind: 'beat';
  seconds: number;
  side?: string;
  src: number;
}

/**
 * `@sfx 1.8 three hard knocks on an apartment door` — a sound effect (ElevenLabs sound generation,
 * cached like the voices) that holds the timeline for its length; `@sfx~ 6 a kettle starting to hiss`
 * plays UNDER what follows without holding it.
 */
export interface ScriptSfx {
  kind: 'sfx';
  seconds: number;
  prompt: string;
  under: boolean;
  side?: string;
  src: number;
}

/**
 * Staging the animation reads (the voice tool only times them). Both happen in the gap after
 * the previous line, unless the spec ends in `~`, which starts them with the NEXT line instead.
 *   @do FELIX go window         an actor's action (vocabulary: src/show/stage/blocking.ts)
 *   @set lamp off               a prop or light changes state
 */
export interface ScriptDo {
  kind: 'do' | 'set';
  spec: string;
  side?: string;
  src: number;
}

export type ScriptItem = ScriptLine | ScriptDirection | ScriptShot | ScriptBeat | ScriptSfx | ScriptDo;

/** `? side why-birds "Why birds?"` … `?end`: an optional question the viewer can ask in play-along mode */
export interface SideQuestion {
  id: string;
  /** the chip's label */
  label: string;
}

export interface SceneScript {
  meta: SceneMeta;
  /** every item in file order (side items carry `side`) */
  items: ScriptItem[];
  sides: SideQuestion[];
}

// ---------------------------------------------------------------- timing (tools/voice output)

export interface TimedWord {
  text: string;
  t0: number;
  t1: number;
}

export interface TimedDialogue {
  /** index among the clip's spoken lines */
  i: number;
  speaker: string;
  text: string;
  tags: string[];
  emph: string[];
  t0: number;
  t1: number;
  words: TimedWord[];
  /** character-level timing of `text` (for visemes): chars[k] spans t0[k]..t1[k] */
  chars?: { text: string; t0: number[]; t1: number[] };
  /** when each [audio tag] sounds (a laugh, a sigh), and where it sits in `text` (index of the next character) */
  tagTimes?: { tag: string; t0: number; t1: number; at: number }[];
  /** the cached voice clip this line came from (show/voice/<hash>.mp3) */
  clip: string;
  src: number;
}

export interface TimedEvent {
  t: number;
  kind: 'direction' | 'shot' | 'beat' | 'sfx' | 'do' | 'set';
  text: string;
  /** the spoken line this event precedes */
  line?: number;
  src: number;
}

/** public/show/timing/<id>.json (a side question's clip: <id>~<side>.json) */
export interface SceneTiming {
  version: 1;
  id: string;
  side?: string;
  duration: number;
  /** voiced with the scratch voices (macOS say), not ElevenLabs: placeholder timing */
  scratch: boolean;
  generatedAt: string;
  /** the mixed scene audio (dialogue + underscore), a public path */
  audio: string;
  lines: TimedDialogue[];
  events: TimedEvent[];
  /**
   * The next song's band vamping under the scene's end: from t0 to the end, ending on a bar line.
   * `downbeat` is the song's first downbeat in its own film (seconds): start the film there when
   * this scene ends, and the vamp's bar runs straight into the song's first bar. `bar` is the bar length (s).
   */
  music?: { underscore?: { song: string; t0: number; bar?: number; downbeat?: number } };
  /**
   * Beats shortened in the mixed audio by tools/voice/retime.ts (on a machine without the songs' stems, so no
   * re-assembly): each pass's cuts, [start, end) in the seconds of the timing before that pass. Anything keyed to the
   * old times (the released films' camera pins) maps a time back with beforeRetime (src/show/retime-map.ts). A
   * re-assembly (voice.ts scene NN) writes a fresh timing without it.
   */
  retimed?: { cuts: [number, number][] }[];
}

// ---------------------------------------------------------------- running order

export type ShowItem =
  | {
      kind: 'scene';
      /** 'book-01' … */
      id: string;
      title: string;
      act: Act;
      /** the rendered scene; until it exists the show plays it as a radio play (audio + subtitles) */
      film?: Film;
    }
  | {
      kind: 'song';
      /** catalog song id */
      id: string;
    }
  | {
      kind: 'break';
      id: 'intermission';
      title: string;
    };
