import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { houseGrade } from '../../../heroes/al-house.ts';
import { REEL } from '../look.ts';
import { getStage, type EStage } from './e-stage.ts';
import { shotsFor, camAt, AL_LIT, LIT, AL_ROW, ROW_FRAME, AL_ROWP, ROW_TALL, AL_TODAYP, PARLOUR_TALL, type Shot } from './e-cam.ts';

/**
 * FINAL · 173.98–207.50 · LIVE: THE HOUSE IS ON FIRE (builder E). Storyboard: docs/storyboard-16.md › FINAL.
 * Brief: docs/book/16-i-dont-want-to-be-alarmist.md (Ch. 12's downplaying, "the standard template for disaster";
 * Ch. 10's "a game of calm words"). The film burned in the gate on "no second ship"; now everything is live, in colour,
 * in THE TRANQUIL (A's house): the follow-spot snaps on the crooner (C's, live) on the apron before the dead screen,
 * the tab curtains and the proscenium ablaze (B's fire), the six gauges along the footlights (B's row), the quartet
 * in the box, my annunciator easel at the proscenium's side. He sings the calmest chorus of all.
 *
 * Shots (cuts by the FRAME's time, moves on sub.t; the framings are the shot list in e-cam.ts, the world in e-stage.ts):
 *   F0  173.98  the spot snaps on; "I don't wanna be alarmin'": him, the burning tabs and proscenium, the row; a push
 *   F1  176.86  "(no, no)": the quartet pops up in the box
 *   F2  177.78  "Wouldn't wanna make a scene": low by the footlights: his hand turns the parlour gauge's ALARM down;
 *               its black hand settles on TEENY on "scene" (the red stays at ALARMING, trembling)
 *   F3  180.48  "(no, no)": the quartet, from below the box
 *   F4  181.29  "Just a teeny chance the AI kills us, dears": the easel flips to A TEENY CHANCE on "teeny"
 *   F5  184.93  "Say ten percent, or twenty, or between": the numbers card, each with who said it; bulbs light on
 *               "ten" (the two 10s) and "twenty" (1 IN 5), all flash on "between"
 *   F6a 188.61  "I don't wanna be alarmin'": the row settles gauge by gauge (red to its reading, black to its polite
 *               word): lead + ship, then a slide to dose + radio
 *   F6b 191.32  "(no, no)": the quartet, wide
 *   F6c 192.18  "Wouldn't wanna sound absurd": today and the parlour, him behind; the parlour's red slams FIRE! on
 *               "absurd"; focus pulls to his smile
 *   F7  195.67  "So I'll whisper that the house is on fire": the megaphone the wrong way round on "whisper"; the long
 *               pull back up the aisle to the back of the house; everything flares on "fire"
 *   F8a 201.96  "In the calmest...": the easel flips to the vast card with the tiniest type (SHARED.calm); push in
 *   F8b 204.78  "...little words": the widest frame; embers past the lens; he bows on "words"
 * Words: copy.ts › E_FINAL (+ SHARED.estimates, SHARED.calm, SHARED.gauge). Word times: e-time.ts. Edit map: ../EDIT.md › E.
 */

// ---------------------------------------------------------------- tweakables
/** the live grade: exposure and bloom (the fire is bright: hold the bloom so the gilt stays gilt) */
export const GRADE = { exposure: 0.82, bloom: 0.22, halation: 0.12 };
/** the shutter for fast moves (the easel's flips, the row's slide), as a fraction of the frame */
export const SHUTTER_FAST = 0.25;
/** (sweep 10) whether the row of five gauges along the footlights shows in the first colour shot (F0) */
const ROW_IN_F0 = false;
/** where the sing-along sits per shot: 'low' by default; these shots move it (16:9 / 9:16 fractions of the height) */
export const LYRIC = {
  /** over the numbers card (F5) and the tiny card (F8a) the slide sits below the card; F4 too, since F4 -> F5 is one
   *  camera now (e-cam.ts F5_PUSH: the slide can't jump at a cut that isn't there) */
  card: { land: 0.885, port: 0.86 },
  /** the knob shot (F2): his hand and the gauge are low in the frame; the slide sits high */
  knob: { land: 0.13, port: 0.12 },
  /** (sweep 10, round 4, critic #7) the first colour shot (F0): he is the only thing on the stage and the slide lay across
   *  his thighs. It sits high, on the plain cloth of the screen above the burn hole; `null` = low, as before */
  first: { land: 0.13, port: 0.12 } as { land: number; port: number } | null,
};

interface St {
  st: EStage;
  shots: { land?: Shot[]; port?: Shot[] };
}
const ST = new WeakMap<SectionCtx, St>();

export function shotsOf(s: St, portrait: boolean) {
  const k = portrait ? 'port' : 'land';
  return (s.shots[k] ??= shotsFor(s.st, portrait));
}

const section: CinemaSection = {
  async setup(ctx) {
    const st = await getStage(ctx);
    st.attach(ctx);
    ST.set(ctx, { st, shots: {} });
  },
  prepare(ctx, t) {
    ST.get(ctx)?.st.prepare(t);
  },
  update(ctx, sub) {
    const s = ST.get(ctx)!;
    s.st.attach(ctx);
    const cam = camAt(shotsOf(s, ctx.cin.portrait), sub.t, sub.frameT);
    s.st.update(sub.t, sub.frameT, { haze: cam.haze, sub });
    // (sweep 10, critic round 3 #6) the footlights' row of gauges stays out of the first colour shot: the frame's foot cut the
    // five faces in half and the sing-along sat on the middle two (ROW_IN_F0 true = as before)
    const rowG = s.st.row.group.parent;
    if (rowG) rowG.visible = ROW_IN_F0 || !cam.id.startsWith('F0');
    // (sweep 10, round 8) F6a's second pair of gauges in 16:9: the frame cut him off at the neck behind them; the
    // gauges stand alone there (e-cam.ts ROW_FRAME). After st.update, which sets his visibility every frame
    if (AL_ROW && ROW_FRAME.alone && !ctx.cin.portrait && cam.id === 'F6a row 2') s.st.crooner.group.visible = false;
    // (round 9) and in 9:16, where the frame cut him down the middle at its right edge (e-cam.ts ROW_TALL)
    if (AL_ROWP && ROW_TALL.alone && ctx.cin.portrait && cam.id === 'F6a row 2') s.st.crooner.group.visible = false;
    // (round 10) and the today gauge out of the 9:16 megaphone shot, where the frame's foot cut it (e-cam.ts PARLOUR_TALL).
    // Set every frame (nothing else sets it), so it is back in every other shot and in the outro
    if (AL_TODAYP) s.st.row.gauges.today.group.visible = PARLOUR_TALL.today || !ctx.cin.portrait || cam.id !== 'F6c parlour';
    ctx.cin.shot(cam.pos, cam.tgt, { fov: cam.fov, aperture: cam.ap, focus: cam.focus });
    houseGrade(ctx.cin, { exposure: GRADE.exposure * cam.exposure, bloom: GRADE.bloom * cam.glow });
    ctx.cin.grade.halation = GRADE.halation * cam.glow;
    // (sweep 10, round 4) the shots that hold his face before the fire: the film's tight halation in place of the wide
    // glow that veiled him (e-cam.ts LIT); it fades out as a shot's glow rises (F7's pull back)
    const lit = AL_LIT ? Math.min(1, Math.max(0, (LIT.until - cam.glow) / (LIT.until - LIT.glow))) : 0;
    if (lit > 0) {
      ctx.cin.grade.halo = LIT.halo * lit;
      ctx.cin.grade.haloRadius = LIT.haloRadius;
    }
  },
  shutter: (ctx, t) => {
    const s = ST.get(ctx);
    if (!s) return 0.5;
    const cam = camAt(shotsOf(s, ctx.cin.portrait), t, t);
    if (cam.fast && t > cam.fast[0] - 0.05 && t < cam.fast[1] + 0.05) return SHUTTER_FAST;
    if (s.st.easel.flipping(t)) return SHUTTER_FAST;
    return 0.5;
  },
  lyrics: (ctx, t): LyricLook => {
    const s = ST.get(ctx);
    if (!s) return { ...REEL };
    const P = ctx.cin.portrait;
    const id = camAt(shotsOf(s, P), t, t).id;
    if (id.startsWith('F4') || id.startsWith('F5') || id.startsWith('F8a')) return { ...REEL, place: P ? LYRIC.card.port : LYRIC.card.land };
    if (id.startsWith('F2')) return { ...REEL, place: P ? LYRIC.knob.port : LYRIC.knob.land };
    if (id.startsWith('F0') && LYRIC.first) return { ...REEL, place: P ? LYRIC.first.port : LYRIC.first.land };
    return { ...REEL, place: 'low' };
  },
};
export default section;
