import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { REEL } from '../look.ts';
import { seg, lerp } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { FilmStock, Intertitle, loadFilmFonts, type FilmLook } from '../../../heroes/al-film.ts';
import { pressReady, frameDistance, Newspaper, PAPER } from '../../../heroes/al-press.ts';
import { dTimes, type DTimes } from './d-time.ts';
import { shootCard, RESPECT_CARD } from './d-cards.ts';
import { Calendar, Tea, todayPage, CAL_AT, PAPER_AT, TEA_AT } from './d-today.ts';

/**
 * TODAY (builder D): 2026, a test AI that broke out, and the polite answer. docs/storyboard-16.md › TODAY; words
 * in copy.ts › D_TODAY (+ SHARED.facts.today); word times in d-time.ts; sets in d-today.ts.
 *
 *   RESPECT   todayOn → CAL_IN      v3's respect title, held over the section's downbeat
 *   CALENDAR  → "Today"             the tear-off calendar: the leaves rip away, 1986 … 2026
 *   PAPER     "Today" → "And"       THE EVENING UNDERSTATEMENT spins in on "Today" and stops square: TEST AI BREAKS
 *                                    OUT, HACKS A FIRM TO CHEAT ON ITS TEST; the camera reads down to the photo of the
 *                                    forced test box on "broke out"
 *   TEA       "And" → bridge        the doily card RESPONSE: A TWO-WEEK PAUSE on its salver and the today gauge: the
 *                                    black hand to TWO WEEKS on "two weeks"; the near-silence holds; on "sweet!" the
 *                                    ribbon ties itself a bow
 */

// ---------------------------------------------------------------- tweakables
/** the calendar starts this long before "Today" */
const CAL_LEAD = 0.85;
/** the paper's spin-in starts this long before "Today" and lasts SPIN s */
const PAPER_LEAD = 0.06;
const SPIN = 0.75;
/** the camera reads down from the headline to the photo, keyed to "broke" (r2: a slower read, 2 s from just after the
 *  spin; r1 took 1.1 s, up to 48 px a frame) */
const READ_DOWN = { lead: 0.7, dur: 2.0 };
/** the tea table from this long before "And its makers" */
const TEA_LEAD = 0.1;
/** the push in on the doily's bow for "sweet": from this long before the word to this long after (s; r1 0.5 → 0.2, up
 *  to 34 px a frame) */
const BOW_IN = { lead: 1.0, after: 0.25 };
/** (sweep 9) the push's aim above the card's centre (m): the bow moved up to the lace's edge (d-today RIBBON_AT) */
const BOW_AIM = 0.06;
/** the calendar's framing: the look-at height and the camera's distance per aspect (m) */
const CAL_SHOT = { y: 0.1, land: 0.52, port: 0.66 };
/** the calendar shot's shutter (fraction of a frame) */
const CAL_SHUTTER = 0.22;
/** how much of the frame the page's region fills */
const PAGE_FILL = 0.94;
/** (sweep 10, round 4: the critic's film craft note) the newspaper's dye bath. It was untinted ('none'): four seconds of
 *  neutral grey between the amber calendar and the amber tea table, as if from another film stock. `amt` the dye's
 *  strength (the newsprint stays the brightest thing in the shot); `tint: 'none'` = before */
const PAPER_TINT: { tint: 'amber' | 'sepia' | 'none'; amt: number } = { tint: 'amber', amt: 0.8 };

type Shot = 'respect' | 'calendar' | 'paper' | 'tea';

let T: DTimes;
let film: FilmStock;
let card: Intertitle;
let cal: Calendar;
let page: Newspaper;
let tea: Tea;
let cuts: { id: Shot; t0: number }[] = [];
let tStart = 0;

function shotAt(ft: number) {
  let s = cuts[0];
  for (const c of cuts) if (ft >= c.t0) s = c;
  const i = cuts.indexOf(s);
  return { id: s.id, t0: s.t0, t1: cuts[i + 1]?.t0 ?? T.bridgeOn };
}

const section: CinemaSection = {
  async setup(ctx) {
    await Promise.all([loadFilmFonts(), pressReady()]);
    T = dTimes(ctx);
    const g = ctx.group;
    film = new FilmStock(g, { seed: 41 });
    card = new Intertitle(g);
    cal = new Calendar(ctx.cin);
    tea = new Tea(ctx.cin);
    g.add(cal.group, tea.group);
    page = await todayPage(ctx.cin);
    g.add(page.group);
    await Promise.all([cal.ready, tea.ready]);
    tea.setTimeline({ start: T.makers, two: T.two, weeks: T.weeks, sweet: T.sweet });
    tStart = T.todayOn;
    cuts = [
      { id: 'respect', t0: tStart - 1 },
      { id: 'calendar', t0: T.today - CAL_LEAD },
      { id: 'paper', t0: T.today - PAPER_LEAD },
      { id: 'tea', t0: T.makers - 0.32 - TEA_LEAD },
    ];
  },

  prepare(ctx, t) {
    if (shotAt(t).id === 'respect') card.set(ctx.cin, RESPECT_CARD);
  },

  update(ctx, sub) {
    const cin = ctx.cin;
    const t = sub.t;
    const s = shotAt(sub.frameT);
    const u = seg(t, s.t0, s.t1);
    const P = cin.portrait;
    cal.group.visible = s.id === 'calendar';
    page.group.visible = s.id === 'paper';
    tea.group.visible = s.id === 'tea';
    card.mesh.visible = false;
    cin.scene.background = new THREE.Color(0x020202);
    const look: FilmLook = { cut: s.t0, tint: 'none' };
    switch (s.id) {
      case 'respect':
        shootCard(cin, card, 0.6 + 0.4 * u);
        break;
      case 'calendar': {
        cal.update(t, s.t0 + 0.05, T.today - 0.14);
        const at = new THREE.Vector3(0, CAL_SHOT.y, 0).add(CAL_AT);
        const d = P ? CAL_SHOT.port : CAL_SHOT.land;
        const pos = at.clone().add(new THREE.Vector3(0.02, 0.03, d * (1 - 0.05 * u)));
        cin.shot(pos, at, { fov: 34, focus: pos.distanceTo(at), aperture: 0.002 });
        look.tint = 'amber';
        break;
      }
      case 'paper': {
        page.spinIn(seg(t, s.t0, s.t0 + SPIN), { turns: 2.25 });
        page.light(1);
        const asp = cin.W / cin.H;
        const fov = 30;
        // the regions the camera reads: the top of the page (masthead to deck) → the photo
        const top = page.rect('headline');
        const deck = page.rect('deck');
        const photo = page.rect('photo');
        const mast = page.rect('masthead');
        const r0 = P ? { x: 0, y: 0, w: PAPER.w, h: PAPER.h } : { x: 0, y: (mast.y + mast.h / 2 + deck.y - deck.h / 2) / 2, w: PAPER.w, h: mast.y + mast.h / 2 - (deck.y - deck.h / 2) };
        const r1 = P
          ? { x: 0, y: (top.y + photo.y) / 2, w: PAPER.w * 0.9, h: top.y + top.h / 2 - (photo.y - photo.h / 2) }
          : { x: photo.x, y: photo.y + photo.h * 0.12, w: photo.w * 1.15, h: photo.h * 1.0 };
        const k = minJerk(seg(t, T.broke - READ_DOWN.lead, T.broke - READ_DOWN.lead + READ_DOWN.dur));
        const rx = lerp(r0.x, r1.x, k), ry = lerp(r0.y, r1.y, k), rw = lerp(r0.w, r1.w, k), rh = lerp(r0.h, r1.h, k);
        // leave the bottom ~16% of the frame for the read-along slide: aim a little below the region's centre
        const d = frameDistance(fov, asp, rw, rh / 0.84, PAGE_FILL);
        const slide = (rh / 0.84 - rh) / 2;
        const at = new THREE.Vector3(rx, ry - slide, 0).add(PAPER_AT);
        const pos = at.clone().add(new THREE.Vector3(0, 0, d * (1 - 0.02 * u)));
        cin.shot(pos, at, { fov, focus: d, aperture: 0.0015 });
        look.tint = PAPER_TINT.tint;
        if (PAPER_TINT.tint !== 'none') look.tintAmt = PAPER_TINT.amt;
        break;
      }
      case 'tea': {
        tea.layout(P);
        tea.update(t);
        const card0 = tea.card.group.getWorldPosition(new THREE.Vector3());
        const gauge0 = tea.gauge.group.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0, tea.gauge.size.d));
        const mid = card0.clone().add(gauge0).multiplyScalar(0.5);
        // a slow push through the near-silence, settling before "sweet"
        const push = minJerk(seg(t, s.t0, T.sweet - 0.3));
        const at = mid.clone().add(new THREE.Vector3(0, P ? -0.02 : -0.035, 0));
        const off = P ? new THREE.Vector3(0.02, 0.1, 1.2 - 0.25 * push) : new THREE.Vector3(0.05, 0.12, 0.9 - 0.16 * push);
        // the bow: in on the card for "sweet"
        const bowK = minJerk(seg(t, T.sweet - BOW_IN.lead, T.sweet + BOW_IN.after));
        const pos = at.clone().add(off);
        const atB = at.clone().lerp(card0.clone().add(new THREE.Vector3(0, BOW_AIM, 0)), bowK * 0.55);
        const posB = pos.clone().lerp(atB.clone().add(new THREE.Vector3(0.02, 0.05, P ? 0.75 : 0.55)), bowK * 0.55);
        cin.shot(posB, atB, { fov: P ? 46 : 32, focus: posB.distanceTo(card0), aperture: 0.004 });
        look.tint = 'amber';
        break;
      }
    }
    film.look(cin, sub, look);
  },

  // the flying calendar leaves on a short shutter, so each year is legible as it passes
  shutter: (_ctx, t) => (cuts.length && shotAt(t).id === 'calendar' ? CAL_SHUTTER : 0.5),

  lyrics(ctx, t) {
    const s = cuts.length ? shotAt(t) : { id: 'respect' as Shot };
    const P = ctx.cin.portrait;
    const L = { ...REEL, width: P ? 0.9 : 0.92, scale: P ? 1 : 0.86 };
    switch (s.id) {
      case 'paper':
        return { ...L, place: P ? 0.9 : 0.915 };
      case 'tea':
        return { ...L, place: P ? 0.86 : 0.9 };
      default:
        return { ...L, place: P ? 0.9 : 0.91 };
    }
  },
};
export default section;
export { TEA_AT };
