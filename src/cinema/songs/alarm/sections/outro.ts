import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { houseGrade } from '../../../heroes/al-house.ts';
import { REEL } from '../look.ts';
import { getStage, type EStage } from './e-stage.ts';
import { shotsFor, camAt, GLIDE, AL_TODAYP, type Shot } from './e-cam.ts';

/**
 * OUTRO · 207.50–234.37 · THE FIRE CURTAIN (builder E). Storyboard: docs/storyboard-16.md › OUTRO. Brief:
 * docs/book/16-i-dont-want-to-be-alarmist.md (Ch. 12: Freon, 1928, by Midgley; it holed the ozone layer; an
 * international ban worked: the Montreal Protocol, 1987). Picture palaces painted their safety curtains with
 * advertisements; ours drops behind the crooner on "Oh," and he tells us about Freon in front of it, "in one", in the
 * follow-spot. Its central cartouche is the Freon ad (a cheerful icebox breathing cold gas at a globe wearing THE
 * OZONE LAYER); the other ads are callbacks to the night's reels. The fire still burns behind it: a glow and a curl of
 * smoke under the hem.
 *
 * Shots (e-cam.ts; the curtain and its bills in e-curtain.ts, e-curtain-art.ts, e-bill.ts):
 *   O0 207.50  "Oh, and Midgley?": from the widest frame the curtain drops over the burning stage; push in
 *   O1 209.55  "He invented Freon, too!": a second spot opens on the cartouche; "The stuff that tore a hole in the
 *              ozone.": the layer tears open over the South Pole on "hole"; in to the globe
 *   O2 213.62  "Took the whole world banning it to fix that one.": the notice unrolls over the icebox on "banning"
 *              (BANNED WORLDWIDE · MONTREAL, 1987), the hole begins to close; the IT WORKED. snipe on "one"
 *   O3 216.82  "Imagine that!": the icebox winks; he tips his boater and walks off
 *   O4 ≈219.5  the band's button: the other ads (ETHYL, the unsinkable steamer, the two-week pause, TEENY-TONE NEWS,
 *              the teakettle), a cut to each on the button's downbeats, a slow push while it's read (r2: r1 whipped
 *              between them); the glow and smoke under the hem
 *   O5 ≈228.4  the end card: a playbill unrolls over the centre; held still to the last frame (≥ 5 s)
 * Words: copy.ts › E_CURTAIN, E_END (+ SHARED.freon, SHARED.endCard, SHARED.newsreel). Edit map: ../EDIT.md › E.
 */

// ---------------------------------------------------------------- tweakables
export const GRADE = { exposure: 0.85, bloom: 0.2, halation: 0.1 };
/** the shutter while the curtain falls, the glide moves and the bills unroll */
export const SHUTTER_FAST = 0.25;
/** where the intertitle sits: low by default; over the end card it isn't needed (no lines then) */
export const LYRIC = { land: 'low' as const, port: 'low' as const };
/** (sweep 10, critic round 3 #5) 9:16, from the outro's first line to the cut on "Imagine that!" (O0 to O2): the crooner
 *  stands small at the cartouche's foot while he speaks, and the intertitle at 'low' sat on him, only his hat above it.
 *  For those three lines it sits at this fraction of the frame's height, over the footlights' gauges under him: he
 *  shows from his hat to his waist. The change of place falls on the cuts where a new line starts (the outro's first
 *  frame, the cut to O3), never inside a line. 'low' here = as before */
export const LYRIC_UNDER_HIM: number | 'low' = 0.905;
/** (sweep 10, round 9: critic 9's defect 6) "Imagine that!" (O3, from the cut on it to the end): at the frame's
 *  centre the plate's right end butted against him as he tipped his boater (his megaphone arm in 16:9, his knees in
 *  9:16). Its centre now sits at this fraction of the frame's width, left of him; he walks off the other way. The
 *  change falls on the same cut as LYRIC_UNDER_HIM's (the cut to O3, where the line starts), never inside a line.
 *  `?alimagine=0` (or `--q '&alimagine=0'`) = the plate at the centre */
export const AL_IMAGINE = typeof location === 'undefined' || !/[?&]alimagine=0(&|$)/.test(location.search);
export const IMAGINE_X = { land: 0.44, port: 0.4 };
/** (sweep 10, round 10: critic 10's row 3) "Imagine that!" (last word ends 217.78) held its full 2.2 s (the kit's
 *  LAST_HOLD) to 219.98 and faded over the cut to the ETHYL ad (219.46, O4's first shot). It is now gone by that cut
 *  (`goneBy`): its usual 0.28 s fade ends on the cut's first frame, 1.4 s after its last word. IMAGINE_GONE_LEAD moves
 *  that end earlier than the cut (s; 0 = on the cut). `?alimgone=0` (or `--q '&alimgone=0'`) = the line held across
 *  the cut as before */
export const AL_IMAGINE_GONE = typeof location === 'undefined' || !/[?&]alimgone=0(&|$)/.test(location.search);
export const IMAGINE_GONE_LEAD = 0;

interface St {
  st: EStage;
  shots: { land?: Shot[]; port?: Shot[] };
}
const ST = new WeakMap<SectionCtx, St>();

function shotsOf(s: St, portrait: boolean) {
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
    // (round 10) the today gauge left out of the final's 9:16 megaphone shot (final.ts, e-cam.ts PARLOUR_TALL) stands in
    // the outro's footlights: drawn here whatever frame came before
    if (AL_TODAYP) s.st.row.gauges.today.group.visible = true;
    ctx.cin.shot(cam.pos, cam.tgt, { fov: cam.fov, aperture: cam.ap, focus: cam.focus });
    houseGrade(ctx.cin, { exposure: GRADE.exposure * cam.exposure, bloom: GRADE.bloom * cam.glow });
    ctx.cin.grade.halation = GRADE.halation * cam.glow;
  },
  shutter: (ctx, t) => {
    const s = ST.get(ctx);
    if (!s) return 0.5;
    const T = s.st.T;
    const c = s.st.curtain;
    if (c.down(t) > 0 && c.down(t) < 1) return SHUTTER_FAST;
    if (t > T.banning - 0.2 && t < T.one + 0.4) return SHUTTER_FAST;
    return 0.5;
  },
  lyrics: (ctx, t): LyricLook => {
    const s = ST.get(ctx);
    // (round 10) every line this section draws is gone by the cut to the first ad (the same value all section long)
    const gone = AL_IMAGINE_GONE && s ? { goneBy: s.st.T.thatEnd + GLIDE.arrive[0] - GLIDE.cutLead - IMAGINE_GONE_LEAD } : {};
    if (ctx.cin.portrait && s && t < s.st.T.imagine - 0.3) return { ...REEL, place: LYRIC_UNDER_HIM, ...gone };
    // (round 9) "Imagine that!": left of him, not against him (IMAGINE_X)
    if (AL_IMAGINE && s && t >= s.st.T.imagine - 0.3) return { ...REEL, place: ctx.cin.portrait ? LYRIC.port : LYRIC.land, x: ctx.cin.portrait ? IMAGINE_X.port : IMAGINE_X.land, ...gone };
    return { ...REEL, place: ctx.cin.portrait ? LYRIC.port : LYRIC.land, ...gone };
  },
};
export default section;
