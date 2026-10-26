import sys
p=sys.argv[1]
s=open(p).read()
def rep(old,new):
    global s
    assert old in s, old[:60]
    s=s.replace(old,new,1)
rep("""/** how long a `clearFirst` line waits for the older line to rise clear (the 0.3 s easeOut rise is ~96 % done) */
export const CLEAR_FIRST = 0.2;
""","""/** how long a `clearFirst` line waits for the older line to rise clear (the 0.3 s easeOut rise is ~96 % done) */
export const CLEAR_FIRST = 0.2;
/**
 * the room between two stacked lines (one rising out of the newer one's way), in design px plus, in 9:16, a fraction
 * of the type size: at 12 px two stacked lines sat as close as a line's own rows and read as one paragraph, or as
 * touching (No. 02 158.1-158.7, No. 16 82.0 and 120.7, 9:16; mv-kit3 2026-10-26). 16:9 is unchanged.
 */
const STACK_GAP = { px: 12, portraitEm: 0.25 };
""")
rep("""  const win = (arr: TimedLine[], i: number) => {
    const w = windowOf(arr[i], arr[i + 1], startOf(arr[i]) >= lastStart, look.lastHold);
    // goneBy: gone by the cut (but never before its last word ends)
    if (look.goneBy !== undefined && w.appear < look.goneBy) w.vanish = Math.max(Math.min(w.vanish, look.goneBy), w.end);
    return w;
  };
""","""  const own = (arr: TimedLine[], i: number) => windowOf(arr[i], arr[i + 1], startOf(arr[i]) >= lastStart, look.lastHold);
  // a line on a panel, under this call's look
  const onPanel = (l: TimedLine) => panelInk(PAL[look.voices?.[l.voice ?? 'lead']?.theme ?? look.theme ?? defaultTheme(l)]);
  const win = (arr: TimedLine[], i: number) => {
    const w = own(arr, i);
    // a panel line whose successor (same call, on a panel) arrives before it leaves stays until that successor is
    // drawn (its appear, CLEAR_FIRST later under clearFirst) and FIRED_HANDOFF beyond, so the panel never shows empty
    // between them (kit2b's leftovers: one empty frame under clearFirst, No. 18 184.1; and where the next line arrived
    // in the old one's last two frames, No. 15 38.48, No. 19 45.06, No. 11 42.96)
    const n = arr[i + 1];
    if (n && arr === leads && (!only || only(arr[i]) === only(n)) && onPanel(arr[i]) && onPanel(n)) {
      const na = own(arr, i + 1).appear;
      if (na <= w.vanish) w.vanish = Math.max(w.vanish, na + (look.clearFirst ? CLEAR_FIRST : 0) + FIRED_HANDOFF);
    }
    // goneBy: gone by the cut (but never before its last word ends)
    if (look.goneBy !== undefined && w.appear < look.goneBy) w.vanish = Math.max(Math.min(w.vanish, look.goneBy), w.end);
    return w;
  };
""")
rep("""      if (nxt) push += (blockH(all2[j].lay) + 12) * easeOut(seg(t, nxt.w.appear, nxt.w.appear + 0.3));""",
    """      if (nxt) push += (blockH(all2[j].lay) + gapOf(all2[j].lay)) * easeOut(seg(t, nxt.w.appear, nxt.w.appear + 0.3));""")
rep("""      push += (blockH(all2[j].lay) + 12) * easeOut(seg(t, all2[j].w.appear, all2[j].w.appear + 0.3));""",
    """      push += (blockH(all2[j].lay) + gapOf(all2[j].lay)) * easeOut(seg(t, all2[j].w.appear, all2[j].w.appear + 0.3));""")
rep("""      const offG = look.place === 'high' && first ? push + (blockH(lay) + 12) * easeOut(seg(t, first.w.appear, first.w.appear + 0.3)) : push;""",
    """      const offG = look.place === 'high' && first ? push + (blockH(lay) + gapOf(lay)) * easeOut(seg(t, first.w.appear, first.w.appear + 0.3)) : push;""")
rep("""  const blockH = (lay: Laid) => lay.rows[lay.rows.length - 1].y + lay.size;
""","""  const blockH = (lay: Laid) => lay.rows[lay.rows.length - 1].y + lay.size;
  const gapOf = (lay: Laid) => STACK_GAP.px + (cin.portrait ? STACK_GAP.portraitEm * lay.size : 0);
""")
rep("""  // clearFirst: the older line started rising at the newer one's window (above);
  // the newer one draws only once that rise is nearly done, so they never cross
  if (look.clearFirst) for (let j = 1; j < all2.length; j++) all2[j].w = { ...all2[j].w, appear: all2[j].w.appear + CLEAR_FIRST };
""","""  // clearFirst: the older line started rising at the newer one's window (above); the newer one draws only once that
  // rise is nearly done, so they never cross. The wait sticks to a line whose predecessor's window covered its arrival,
  // also after the predecessor has gone (it used to snap forward a few frames as the older line left: No. 18 184.1)
  const covered = (l: TimedLine, appear: number) => {
    const i = leads.indexOf(l);
    return i > 0 && (only ? handed(leads, i - 1) : win(leads, i - 1)).vanish >= appear;
  };
  if (look.clearFirst) for (const d of all2) if (covered(d.l, d.w.appear)) d.w = { ...d.w, appear: d.w.appear + CLEAR_FIRST };
""")
rep("""  // a line its successor arrives on: its words hold until that successor starts to arrive (FIRED_HANDOFF)
  const handsAt = (d: (typeof all2)[number]) => {
    const i = leads.indexOf(d.l);
    return holdsFor(d) ? (only ? handed(leads, i + 1) : win(leads, i + 1)).appear : undefined;
  };""","""  // a line its successor arrives on: its words hold until that successor is drawn (FIRED_HANDOFF; under clearFirst
  // the successor draws CLEAR_FIRST after its window opens)
  const handsAt = (d: (typeof all2)[number]) => {
    const i = leads.indexOf(d.l);
    if (!holdsFor(d)) return undefined;
    const na = (only ? handed(leads, i + 1) : win(leads, i + 1)).appear;
    return na + (look.clearFirst && covered(leads[i + 1], na) ? CLEAR_FIRST : 0);
  };""")
open(p,'w').write(s)
