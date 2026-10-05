import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { LIFE } from '../look.ts';
import { WL } from '../palette.ts';
import { Hall, initDawn, hallGrade, panelPoint, panelFrame, squareOn, setHallLight, borderStandIn } from '../../../heroes/wl-hall.ts';
import { figure, airliner, cloud } from '../../../heroes/wl-figures.ts';
import type { StitchPlan } from '../../../heroes/wl-stitch.ts';
import { panel4 } from './v1-panel.ts';

/**
 * LOOK-DEV for the kit and the hall (builder A): the intro section renders this instead of itself when the page
 * has `wlt` in its query (frames.ts --q "&wlt=200&wlp=p7&wlx=2.0&wld=0.2"): a test plan (or Panel 4 with
 * &wlplan=p4) on a panel under the light of song time `wlt`; toggles wlfz/wldec/wllin/wlmote/wlroom/wlsky/wlmeter.
 */
const QP = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const qn = (k: string, d: number) => (QP.has(k) ? Number(QP.get(k)) : d);
const LOOK = { t: qn('wlt', 200), panel: QP.get('wlp') ?? 'p7', x: qn('wlx', 1.95), dist: qn('wld', 0.62), y: 0.25, fov: qn('wlf', 28), dx: qn('wldx', -0.25) };

let hall: Hall;
const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    initDawn(ctx.clock);
    hall = new Hall({ parts: { motes: qn('wlmote', 1) > 0, room: qn('wlroom', 1) > 0, outside: qn('wlsky', 1) > 0 } });
    ctx.group.add(hall.group);
    const att = figure({ role: 'attendant', pose: 'stand', id: 'test.att' });
    const plane = airliner({ len: 0.42, gap: 0.3, id: 'test.plane' });
    const cl = cloud({ w: 0.5, h: 0.08, seed: 3, id: 'test.cloud' });
    const mv = (p: StitchPlan, dx: number, dy: number): StitchPlan => ({
      items: p.items.map((it) => {
        const c = { ...it } as Record<string, unknown>;
        const m = (q: [number, number]) => [q[0] + dx, q[1] + dy];
        if ('path' in it) c.path = it.path.map(m);
        if ('poly' in it) c.poly = it.poly.map(m);
        if ('holes' in it && it.holes) c.holes = it.holes.map((h) => h.map(m));
        if ('at' in it) c.at = it.at.map(m);
        if ('box' in it) c.box = { ...it.box, x: it.box.x + dx, y: it.box.y + dy };
        return c as unknown as StitchPlan['items'][number];
      }),
    });
    const parts = qn('wlparts', 127);
    const plan: StitchPlan = {
      items: [
        ...(parts & 1 ? mv(cl, 0.7, 0.24).items : []),
        ...(parts & 2 ? mv(plane, 0.75, 0.27).items : []),
        ...(parts & 4 ? mv(att, 1.25, 0.09).items : []),
        ...(parts & 8 ? [{ kind: 'text', text: 'HERE A FLIGHT ATTENDANT FALLS SIX MILES', box: { x: 0.6, y: 0.355, w: 1.2, h: 0.05 }, style: 'stem', color: WL.walnut, id: 'test.cap' } as const] : []),
        ...(parts & 16 ? [{ kind: 'text', text: 'SHE LIVED', box: { x: 1.38, y: 0.12, w: 0.2, h: 0.04 }, style: 'gilt', color: WL.gold, id: 'test.gold' } as const] : []),
        ...(parts & 32 ? [{ kind: 'laid', poly: [[1.45, 0.2], [1.62, 0.2], [1.62, 0.3], [1.45, 0.3]], color: WL.madder, couch: WL.madder, id: 'test.fill' } as const] : []),
        ...(parts & 64 ? borderStandIn(2.5, 'test.border').items : []),
      ] as StitchPlan['items'],
    };
    const w = QP.get('wlplan') === 'p4' ? hall.addWork(panel4(), 'p4', { inkUnder: true }) : hall.addWork(plan, LOOK.panel, { inkUnder: true, at: [0.7, 0], fuzz: qn('wlfz', 1) });
    if (QP.get('wlplan') === 'p4') hall.addBorders('R1', { x0: 16.5, x1: 24 });
    w.decals.visible = qn('wldec', 1) > 0;
    w.fuzz.visible = qn('wlfz', 1) > 0;
    for (const l of hall.linens) l.mesh.visible = qn('wllin', 1) > 0;
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const cin = ctx.cin;
    hall.update(LOOK.t, cin);
    const s = squareOn(LOOK.panel, LOOK.x, LOOK.dist, LOOK.y);
    const pos = s.pos.clone().add(new THREE.Vector3(LOOK.dx, 0.05, 0));
    cin.shot(pos, s.target, { fov: cin.portrait ? 44 : LOOK.fov, aperture: 0.002 });
    const d = hallGrade(cin, LOOK.t, { meter: qn('wlmeter', 1) > 0 ? { p: s.target, n: panelFrame(LOOK.panel).normal } : undefined });
    if (QP.has('wldbg') && sub.k === 0) console.warn('[wl-a] exposure', cin.grade.exposure, d.m, JSON.stringify(cin.camera.position), JSON.stringify(s.target));
    cin.scene.background = new THREE.Color(0, 0, 0);
    void sub;
    void panelPoint;
    void setHallLight;
  },
  lyrics: () => ({ ...LIFE }),
};
export default section;
export const lookdevSection = section;
