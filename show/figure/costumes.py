#!/usr/bin/env python3
"""The stage wardrobe: what the company wears in the staged songs, cut on the same bodies as the everyday clothes.

    show/figure/cut.sh june-gown felix-tails ...

One cut serves many outfits. Its cloths are dyed by the engine: a paint names a slot of the outfit (CLOTH, SECOND, TRIM,
TROUSERS in show/numbers/costumes.hpp) and how much lighter or darker than that it is.
"""
from wardrobe import *

CLOTH, SECOND, TRIM, TROUSERS = 100, 200, 300, 400
WOOL, SILK, FELT, TWEED, CHECK, DAMASK = 0., 2., 3.2, 4., 4.2, 5. # how a velvet-kind cloth is woven (stage.metal)
def dyed(slot, kind, rough, tint=1.): return [*np.broadcast_to(np.asarray(tint, float), 3), KIND.get(kind, kind)+slot, rough]
def ink(t, slot, kind, rough, tint=1.): t.inks.append(dyed(slot, kind, rough, tint)); return len(t.inks)-1
def tint(slot_paint, by): return [*(np.array(slot_paint[:3])*by), *slot_paint[3:]]

# ------------------------------------------------------------ shapes that are not a shell of the body
def trunk(form):
    v, f, w = form.skin; arms = w[:, 6:14].sum(1)+w[:, 25:33].sum(1); return trimesh.Trimesh(v, f[(arms[f] < .3).all(1)], process=False)
def girth(mesh, y, a, z0):
    """How far the trunk reaches from an upright line at (0, z0), in the direction `a` (0: straight ahead)."""
    y, a = np.broadcast_arrays(np.asarray(y, float), a); o = np.stack([0*y, y, 0*y+z0], -1).reshape(-1, 3); d = np.stack([np.sin(a), 0*a, np.cos(a)], -1).reshape(-1, 3)
    hit, ray, _ = mesh.ray.intersects_location(o, d, multiple_hits=True); r = np.zeros(len(o)); np.maximum.at(r, ray, np.linalg.norm(hit-o[ray], axis=1)); return r.reshape(y.shape)
def loft(at, nu, nv, edge):
    """A closed tube of cloth from at(angle, 0..1), its first row on top, in even triangles."""
    a, v = np.meshgrid(np.linspace(0, 2*np.pi, nu, endpoint=False), np.linspace(0, 1, nv)); p = at(a, v).reshape(-1, 3); f = []
    for j in range(nv-1):
        i = np.arange(nu); k = (i+1) % nu; f += [np.stack([j*nu+i, (j+1)*nu+i, (j+1)*nu+k], 1), np.stack([j*nu+i, (j+1)*nu+k, j*nu+k], 1)]
    return even(p, np.concatenate(f), edge)
def gores(n, z0=0.):
    """Pattern pieces of a skirt: n panels round the body."""
    angle = lambda c: np.arctan2(c[:, 0], c[:, 2]-z0) % (2*np.pi)
    piece = lambda form, c: 20+np.minimum(n-1, (angle(c)/(2*np.pi/n)).astype(int))
    def lay(form, i, v):
        mid = (i-20+.5)*2*np.pi/n; d = (angle(v)-mid+np.pi) % (2*np.pi)-np.pi; r = np.hypot(v[:, 0], v[:, 2]-z0); return np.stack([d*r, v[:, 1]], 1)
    piece.paper = lay; return piece
def curved(points, n=24):
    """A smooth cord through points given as (x, y, z, radius)."""
    q = np.asarray(points, float); u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q[:, :3], axis=0), axis=1))]; g = PchipInterpolator(u, q)(np.linspace(0, u[-1], n)); return g[:, :3], g[:, 3]
def place(at, x, y, z, q): q = np.asarray(q, float); return at+x*q[..., :1]+y*q[..., 1:2]+z*q[..., 2:3]
def facing(at, n, up=(0, 1., 0)):
    n = n/np.linalg.norm(n); y = np.array(up)-n*(np.array(up)@n); y /= np.linalg.norm(y); return np.asarray(at, float), np.cross(y, n), y, n
def bow(t, at, n, silk, size=1., tails=0, stand=True, knot=None, up=(0, 1., 0), droop=0.):
    """A tied bow: two loops, a knot and, if asked, two tails `tails` millimetres long."""
    o, x, y, z = facing(at, n, up); k = t.form.k*size
    for s in (-1, 1):
        for q, flat in (([(0, 0, 2, 7), (s*24, 13-droop, 10, 15), (s*47, 9-droop*2, 9, 19), (s*52, 0-droop*2, 8, 18), (s*42, -9-droop*2, 6, 15), (s*20, -7-droop, 4, 11), (0, 0, 2, 7)], .30),):
            l, r = curved(np.array(q)*k, 30); t.tube(place(o, x, y, z, l), r, silk, 14, stand=stand, up=z, flat=flat, weave=SILK)
        if tails:
            l, r = curved(np.array([(0, 0, 3, 7), (s*7, -.16*tails, 8, 12), (s*13, -.55*tails, 7, 15), (s*(20+3*s), -tails*(1-.06*s), 6, 16), (s*(20+3*s), -tails*(1-.06*s)-1, 6, .5)])*k, 30); t.tube(place(o, x, y, z, l), r, silk, 14, stand=stand, up=z, flat=.10, weave=SILK)
    t.dome(o+z*5*k, z, 10*k, 8*k, silk if knot is None else knot, 20, 6, up=y, stand=stand)
def ruffle(t, line, out, up, deep, wave, folds, paint, stand=True, rows=6, flare=.6, lies=False):
    """A gathered frill along a closed line: `out` away from the body and `up` along the frill at each point."""
    n = len(line); u = np.linspace(0, 2*np.pi, n); g = []; w = np.linspace(0, 1, rows)
    for b in w: g.append(line+up*(deep*b)+out*(deep*flare*b*b+wave*b*np.sin(u*folds)+.35*wave*b*np.sin(u*folds*1.7+1))[:, None])
    g = np.array(g); uv = np.zeros(g.shape); uv[..., 0] = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]; uv[..., 1] = (w*deep)[:, None]
    if lies: # over the cloth below, which it must never sink into
        for i, b in enumerate(w): q, m = t.on(g[i]); lift = 2.4+wave*b*(1+.8*np.sin(u*folds)); g[i] = q+m*lift[:, None]
    t.patch(g, uv, paint, stand=stand); t.patch(g-out*.6, uv, paint, stand=stand, flip=True)
def nape(form, at=4.):
    """How far the skin of the nape lies behind the neck's joint, `at` above it: necks differ far more in this than in width."""
    J, k = form.J, form.k; hit = trunk(form).ray.intersects_location([[0, J['NECK'][1]+at*k, -400*k]], [[0, 0, 1.]], multiple_hits=False)[0]; return J['NECK'][2]-hit[0][2]
def neck_ring(form, y, off, n=120, tilt=0.):
    """A level ring round the throat, `off` from the skin, higher at the nape by `tilt`."""
    J = form.J; z0 = J['NECK'][2]+4*form.k; a = np.linspace(0, 2*np.pi, n); h = y-tilt*np.cos(a); m = trunk(form); r = girth(m, h, a, z0)
    r = np.where((r < 20*form.k) | (r > 60*form.k), 60*form.k, r)[:-1] # below, the throat opens out into the shoulders
    r = ndimage.gaussian_filter1d(r, n/40, mode='wrap'); r = np.r_[r, r[:1]]
    d = np.stack([np.sin(a), 0*a, np.cos(a)], 1); return np.stack([0*a, h, 0*a+z0], 1)+d*(r+off)[:, None], d
def stand_ring(t, form, low, high, off, paint, tilt=0., lean=0., n=120, stand='body', thick=1.6):
    """A plain standing band round the throat between two heights."""
    a, d = neck_ring(form, low, off, n, tilt); b, _ = neck_ring(form, high, off+lean, n, tilt); g = np.array([a, *[a+(b-a)*w+d*1.2*np.sin(np.pi*w)*form.k for w in np.linspace(.12, .88, 5)], b, b-d*thick*form.k, a-d*thick*form.k+[0, 6*form.k, 0]])
    uv = np.zeros(g.shape); uv[..., 0] = np.linspace(0, 380*form.k, n); uv[..., 1] = np.linspace(0, high-low, len(g))[:, None]; t.patch(g, uv, paint, stand=stand); return b, d
def pearls(t, line, r, paint, stand=False, up=.8):
    """Beads laid along a line."""
    line = spaced(line, 2.06*r); q, m = (line, None) if stand else t.on(line)
    s, c = np.linspace(0, np.pi, 6), np.linspace(0, 2*np.pi, 10); ball = np.stack([np.sin(s)[:, None]*np.cos(c), np.cos(s)[:, None]*np.ones(10), np.sin(s)[:, None]*np.sin(c)], 2)*r
    for i in range(len(q)): t.patch(q[i]+ball+(0 if m is None else m[i]*r*up), np.zeros((6, 10, 2)), paint, stand=stand, flip=True)
def seam_edge(t, line, paint, r=1.2, up=.2): p, n = t.on(line, up); t.tube(p, r, paint, 6, up=n)

# ------------------------------------------------------------ shared pieces of a man's suit
def revers(t, edge, low, gorge, wide, peak, face, line, collar_ink, back, stand):
    """The lapels and collar of a tailored coat along its front edge (from one hem over the neck to the other). The lapels roll from `low` to
    the `gorge`, `wide` at the top, notched or with a `peak`; the collar runs on round the neck, `back` deep on a `stand`."""
    k = t.form.k; mid = len(edge)//2; up3 = np.array([0, 1., 0]); ends = {}
    for s in (-1, 1):
        side = edge[:mid+1] if s < 0 else edge[mid:][::-1]; y = side[:, 1]; keep = np.maximum.accumulate(y) <= y+1e-6; side, y = side[keep], y[keep]
        rows = 44; v = np.linspace(0, 1, rows); from_ = max(low, y.min()+k); at = from_+(gorge-from_)*v; E = np.stack([np.interp(at, y, side[:, i]) for i in range(3)], 1); E = eased(E, 3)
        T = np.gradient(E[:, :2], axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); P = np.stack([T[:, 1], -T[:, 0]], 1)*s; P = P*np.sign(P[:, :1]*s)
        G = np.array([s*np.cos(.36), -np.sin(.36)]); D = P+(G-P)*ss(.55, 1, v)[:, None]; D /= np.linalg.norm(D, axis=1, keepdims=True)
        L = k*4+(wide-4*k)*np.minimum(1, v/.70)**.80*(1-.05*ss(.7, 1, v)); w = np.r_[0, np.linspace(.04, 1, 21)]
        far = E[:, None, :2]+D[:, None]*(L[:, None]*w)[..., None]
        if peak: far = far+np.array([s*.30, .95])*(30*k*(ss(.72, 1, v)**1.6)[:, None]*ss(.50, 1, w)**1.2)[..., None]
        q, m = t.front(np.concatenate([far, np.full(far.shape[:2]+(1,), 200*k)], 2).reshape(-1, 3), 1); q, m = q.reshape(rows, len(w), 3), m.reshape(rows, len(w), 3); q[:, 0] = E
        h = (3.4+8.*(1-w)**2*np.minimum(1, L/(44*k))[:, None]+1.8*np.sin(np.pi*w))*k; h[:, -1] = 2.2*k; g = q+m*h[..., None]
        for _ in range(6): g[1:-1] = .5*g[1:-1]+.25*(g[:-2]+g[2:])
        E = eased(E, 10); M = eased(m[:, 0], 14); M /= np.linalg.norm(M, axis=1, keepdims=True); inward = eased(g[:, 1]-g[:, 6], 14); inward -= M*(inward*M).sum(1, keepdims=True); inward /= np.linalg.norm(inward, axis=1, keepdims=True)
        # The facing goes on round the fold to the inside, so the coat's own edge never shows.
        wrap = [E+inward*a*k+M*b*k for a, b in ((-9, -4.5), (0, -4.5), (3.2, -3), (4.6, .4), (4.2, 3.6), (2.4, 6.6))]
        g = np.concatenate([np.stack(wrap, 1), g[:, 1:]], 1); body = g[1:-1, 5:-1]; g[1:-1, 5:-1] = .5*body+.25*(g[1:-1, 4:-2]+g[1:-1, 6:])
        rim_ = q[:, -1]+m[:, -1]*.2*k; g = np.concatenate([g, rim_[:, None]], 1); uv = np.zeros(g.shape); uv[..., 0] = np.linspace(0, 40, g.shape[1])[None]*k*2; uv[..., 1] = at[:, None]
        if peak: uv[..., 2] = SILK
        t.patch(g, uv, face, stand='blend', flip=s < 0); t.tube(np.concatenate([g[:, -2], g[-1, -3:9:-1]]), 1.7*k, face, 6, stand='blend')
        top_, bot = g[-1], g[-1]-m[-1, 0]*0; t.tube(g[-1, 6:16]+m[-1, 0]*.6*k, .8*k, line, 5, stand='blend'); ends[s] = np.array([G[0], G[1], 0])
        # the edge of the cut, seen from the notch
        under = np.concatenate([np.repeat(q[-1, :1], 6, 0), q[-1, 1:], q[-1, -1:]]); t.patch(np.array([top_, under]), np.zeros((2, len(top_), 3)), face, stand='blend', flip=s > 0)
    a = int(np.argmin(np.abs(edge[:mid, 1]-gorge))); b = mid+int(np.argmin(np.abs(edge[mid:, 1]-gorge))); n = 150; r = spaced(edge[a:b+1], 3*k); u = np.linspace(-1, 1, n); r = eased(np.stack([np.interp((u+1)/2, np.linspace(0, 1, len(r)), r[:, i]) for i in range(3)], 1), 6)
    al = np.gradient(r, axis=0); al /= np.linalg.norm(al, axis=1, keepdims=True); e = np.abs(u); S = stand*ss(1, .62, e); steps = [r]; c = np.array([0, 0, t.form.J['NECK'][2]]); N = 14
    leaf = back*(1-.20*ss(.80, 1, e)); near = ss(.80, .98, e)[:, None]
    for j in range(N):
        q, m = t.on(steps[-1]); d = np.cross(m, al); d /= np.linalg.norm(d, axis=1, keepdims=True); d *= np.sign((d*((r-c)*[1, 0, 1])).sum(1, keepdims=True))
        want = np.where((u < 0)[:, None], ends[-1], ends[1]); want = want if j < .62*N else want*[.93, 0, 0]+np.array([0, .49, 0]) # along the seam with the lapel, then away from it: the notch
        d = d*(1-near)+want*near; d -= m*(d*m).sum(1, keepdims=True); d /= np.linalg.norm(d, axis=1, keepdims=True)
        for _ in range(2): d[1:-1] = .5*d[1:-1]+.25*(d[:-2]+d[2:])
        steps.append(eased(t.on(steps[-1]+d*(leaf/N)[:, None])[0], 1))
    rows = []; q, m = t.on(r); inn = (c-r)*[1, 0, 1]; inn /= np.linalg.norm(inn, axis=1, keepdims=True)
    # The stand leans in until it lies against the shirt's collar, all round the neck.
    q0 = r-c; a_ = np.arctan2(q0[:, 0], q0[:, 2]); near_ = girth(trunk(t.form), r[:, 1]+stand*.8, a_, c[2]); near_ = np.where((near_ < 20*k) | (near_ > 74*k), 58*k, near_); spare = np.clip(np.hypot(q0[:, 0], q0[:, 2])-ndimage.gaussian_filter1d(near_, 8)-8.5*k, 0, 24*k); spare = ndimage.gaussian_filter1d(spare, 6)
    hug = lambda w: inn*(spare*(1-w)**1.3*S/stand)[:, None]; off = lambda w, m: (m*(1-S/stand)[:, None]+up3*(S/stand)[:, None])*7*(1-w)**2*k
    for a_, b_ in ((-6, -5), (1, -4), (3.4, 0)): rows.append(r+inn*a_*k+m*b_*k*near+up3*b_*k*(1-near))
    rows.append(r+inn*3.6*k+hug(.5)+up3*(S*.45)[:, None]+m*2*k)
    for j in range(N+1): q, m = t.on(steps[j]); w = j/N; rows.append(q+m*(3.6+1.6*np.sin(np.pi*w))*k+off(w, m)+hug(w)+up3*(S*(1-w)**1.5)[:, None])
    q, m = t.on(steps[-1]); rows.append(q+m*.3*k); g = np.array(rows)
    for _ in range(2): g[1:-2] = .5*g[1:-2]+.25*(g[:-3]+g[2:-1])
    uv = np.zeros(g.shape); uv[..., 0] = np.linspace(0, 420*k, n); uv[..., 1] = np.linspace(0, 90*k, len(g))[:, None]
    flat = np.cross(np.gradient(g[9], axis=0), g[10]-g[9]); way = (flat*t.on(g[9])[1]).sum(); t.patch(g, uv, collar_ink, stand='blend', flip=way < 0)
    t.tube(np.concatenate([g[4:-1, 0], g[-2, 1:-1], g[-2:3:-1, -1]]), 1.7*k, collar_ink, 6, stand='blend')
LEG = (33, 54, 60, 67)  # trousers, mm: half their width at the hem, a hand above it, at the knee and at the thigh. The cloth sinks in at the shin and spreads over the shoe, so an even tube flares
HEM = -12               # where the front of the hem meets the shoe, below the ankle joint
def trousers(form, stripe=None, break_=.5, leg=LEG, low=HEM):
    """Pressed wool trousers with a waistband, a crease and, for evening, a silk stripe."""
    J, k = form.J, form.k; waist = J['HIPS'][1]+80*k; ankle = J['FOOT_L'][1]+low*k; knee = J['KNEE_L'][1]
    ease = lambda p: 4.5*k+8*k*ss(J['HIPS'][1]+20*k, J['HIPS'][1]-120*k, p[:, 1])
    v, f = cut(form, ([-260*k, ankle-30, -240*k], [260*k, waist+40, 240*k]), ease, 11*k, [lambda p: p[:, 1]-ankle-12*k*ss(-50*k, 60*k, p[:, 2]-J['FOOT_L'][2]), lambda p: waist-p[:, 1]], 12.5*k,
               tube=([ankle, J['FOOT_L'][1]+150*k, knee, J['THIGH_L'][1]-150*k], [w*k for w in leg]))
    pins = lambda p: .5*ss(waist-26*k, waist-4*k, p[:, 1])
    slack = lambda p: (.02+.02*ss(knee+90*k, knee, p[:, 1])*ss(knee-110*k, knee-20*k, p[:, 1])+.045*break_*ss(ankle+150*k, ankle+30*k, p[:, 1]), np.zeros(len(p)))
    def trims(t):
        dark = ink(t, TROUSERS, 'jersey', .85, .66); light = ink(t, TROUSERS, 'jersey', .8, 1.12); silk = None if stripe is None else t.paint(stripe, 'velvet', .34)
        for loop in t.rims:
            c = spaced(np.concatenate([loop, loop[:1]]), 7*k)
            if loop[:, 1].mean() > J['HIPS'][1]: t.seam(t.inset(c, 26*k), dark, .8*k, -.1)
        for s in (-1, 1):
            y = np.linspace(waist-26*k, ankle+3*k, 80); at = lambda b: np.interp(y, [J['FOOT_L'][1], knee, J['HIPS'][1]], [J['FOOT_L'][b], J['KNEE_L'][b], (J['THIGH_L'] if b == 0 else J['HIPS'])[b]])
            side = eased(t.on(np.stack([s*(at(0)+150*k), y, at(2)], 1))[0], 10); t.seam(side, dark, .8*k, -.15)
            if silk is not None: t.strip(eased(t.inset(side, 8*k), 4), eased(t.inset(side, -8*k), 4), 1.1*k, silk, flip=s < 0)
            for front in (1, -1): # the crease
                low = y < J['HIPS'][1]-30*k; line = eased(t.front(np.stack([s*at(0), y, np.full(80, 300.*front*k)], 1)[low], front)[0], 12); p, n = t.on(line, .1); t.tube(p, 1.*k, light, 5, up=n)
            a = np.linspace(0, 1, 16); q = t.front(np.stack([s*(J['THIGH_L'][0]+8*k+42*k*a), waist-28*k-92*k*a, np.full(16, 200*k)], 1), 1)[0]; t.seam(q, dark, .9*k, .1)
        t.seam(t.front(np.stack([np.zeros(16), np.linspace(waist-26*k, waist-130*k, 16), np.full(16, 200*k)], 1), 1)[0], dark, .8*k, 0)
    return garment(form, 'trousers', v, f, slack, (2.6, 2.6, 1.1, .5, .6), pins, dyed(TROUSERS, 'jersey', .84), pieces=leg_pieces, rim=1.5, lining=40, trims=trims)

def shirt(form, wing=False, studs=None):
    """The front, back and collar of a white shirt; the sleeves are only ever seen as cuffs, which the coat carries."""
    J, k = form.J, form.k; low = J['SPINE'][1]-20*k; white = [.93, .915, .87]; seen = J['CHEST'][1]+20*k # the waistcoat closes here
    nk = neckline(form, 60*k, 60*k, 52*k, J['CHEST'][1]+40*k)
    v, f = cut(form, bounds(form, low-40, J['NECK'][1]+90*k), lambda p: np.full(len(p), 4.2*k), 15*k, [lambda p: p[:, 1]-low, nk, lambda p: -sleeve(form, p)-10*k], 10*k, fall=(J['CHEST'][1]+10*k, .05))
    pins = lambda p: .30*ss(J['CHEST'][1]-20*k, J['UPPER_L'][1]+10*k, p[:, 1])
    def trims(t):
        linen = t.paint(np.minimum(1, np.array(white)*1.05), 'cloth', .62); thread = t.paint(np.array(white)*.78, 'cloth', .7); seam = t.paint(np.array(white)*.62, 'cloth', .8)
        y = np.linspace(J['NECK'][1]-46*k, seen-20*k, 40); mid = lambda x: eased(t.front(np.stack([np.full(40, x), y, np.full(40, 200*k)], 1), 1)[0], 6)
        t.strip(mid(-15*k), mid(15*k), 1.3*k, linen, flip=False)
        for x in (-11.5*k, 11.5*k): t.stitches(mid(x), thread, pitch=4.2, up=1.5*k)
        dark = t.paint([.05, .045, .05] if studs is None else studs, 5, .25)
        for h in np.arange(J['NECK'][1]-88*k, seen+12*k, -44*k): p, n = t.front(np.array([[0, h, 200*k]]), 1); t.dome(p[0]+n[0]*1.6*k, n[0], (4.6 if studs is None else 5.4)*k, 3*k, dark if studs is not None else linen, 16, 4)
        base = J['NECK'][1]-8*k
        if wing: # a starched wing collar: a high band, and two points folded out in front
            top, d = stand_ring(t, form, base-10*k, base+31*k, 3.4*k, linen, tilt=9*k)
            for s in (-1, 1):
                i = int(round((.045 if s > 0 else .955)*119)); o, x, yy, z = facing(top[i]+d[i]*1*k, d[i]+np.array([0, 0, .5])); u, w = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 9)); g = np.stack([s*(1+23*u*(1-.30*w))*k, (0-27*w*(.30+.70*u))*k, (2.+10*np.sin(w*1.3)*(.4+.6*u)+4*u)*k], 2)
                g = place(o, x, yy, z, g); uv = np.stack([u*24, w*27], 2); one = ('body', top[i]); t.patch(g, uv, linen, stand=one, flip=s > 0); t.patch(g-z*1.1*k, uv, linen, stand=one, flip=s < 0); t.tube(np.concatenate([g[:, -1], g[-1, ::-1]]), .9*k, linen, 5, stand=one)
        else: # turned down
            n = 121; a = np.linspace(.085, 1-.085, n)*2*np.pi; ring_, _ = neck_ring(form, base-9*k, 4.*k, 241, 6*k); pick = lambda q: np.stack([np.interp(a, np.linspace(0, 2*np.pi, 241), q[:, i]) for i in range(3)], 1); r = pick(ring_)
            out = np.stack([np.sin(a), 0*a, np.cos(a)], 1); e = np.abs(np.linspace(-1, 1, n)); st = (31-9*ss(.6, 1, e))*k; leaf = (39+22*ss(.62, .97, e))*k; rows = []
            along = np.gradient(r, axis=0); along /= np.linalg.norm(along, axis=1, keepdims=True); side = -np.sign(np.linspace(-1, 1, n))[:, None]*along
            for b in np.linspace(0, 1, 5): rows.append(r+[0, 1., 0]*st[:, None]*b+out*(.6*k*b))
            for w in np.linspace(.06, 1, 12): rows.append(r+[0, 1., 0]*(st-w*leaf*.93)[:, None]+out*((2.4+(9.5*np.sin(np.pi*min(1, w*1.1)*.62)+6*w)*(.40+.60*ss(.45, .80, e)))*k)[:, None]+side*(-9*k*w*ss(.70, 1, e))[:, None])
            g = np.array(rows)
            for _ in range(2): g[1:-1] = .5*g[1:-1]+.25*(g[:-2]+g[2:])
            uv = np.zeros(g.shape); uv[..., 0] = np.linspace(0, 360*k, n); uv[..., 1] = np.linspace(0, 70*k, len(g))[:, None]; t.patch(g, uv, linen, stand='body'); back = g[5:]-out*1.6*k; t.patch(back, uv[5:], linen, stand='body', flip=True)
            t.tube(np.concatenate([g[5:, 0], g[-1], g[:4:-1, -1]]), 1.*k, linen, 6, stand='body')
    return garment(form, 'shirt', v, f, lambda p: (np.zeros(len(p)), np.zeros(len(p))), (2.8, 1.4, 1, .5, .4), pins, [*white, KIND['cloth'], .62], pieces=cloth_pieces, rim=1.1, trims=trims)

def waistcoat(form, silk=True, watch=True, weave=DAMASK):
    """Close-fitting, a deep V, two points at the hem, five buttons, a watch chain."""
    J, k = form.J, form.k; waist = J['SPINE'][1]+6*k; vee = J['CHEST'][1]+22*k; top = J['UPPER_L'][1]+20*k; bot = lambda x: waist-86*k-26*k*bell((np.abs(x)-24*k)/(20*k))+30*k*ss(60*k, 150*k, np.abs(x))
    front = lambda p: np.where(p[:, 2] > J['NECK'][2]-6*k, vee+(top-vee)*np.clip((np.abs(p[:, 0])-2*k)/(66*k), 0, 1.6)-p[:, 1], 60)
    v, f = cut(form, bounds(form, waist-160*k, J['NECK'][1]+90*k), lambda p: np.full(len(p), 8.*k), 15*k, [lambda p: p[:, 1]-bot(p[:, 0]), neckline(form, 72*k, 70*k, 60*k, J['CHEST'][1]+40*k), lambda p: -sleeve(form, p)-13*k, front], 9.6*k, fall=(J['CHEST'][1]+10*k, .10))
    pins = lambda p: .22*ss(J['CHEST'][1]+20*k, J['UPPER_L'][1]+20*k, p[:, 1])
    kind = 'velvet' if silk else 'knit'
    def trims(t):
        edge = ink(t, SECOND, kind, .5, .72); braid = ink(t, TRIM, 10, .34) if silk else edge; horn = ink(t, TRIM, 10, .30, 1.05) if silk else t.paint([.16, .10, .07], 5, .3)
        for loop in t.rims: c = np.concatenate([loop, loop[:1]]); t.stitches(t.inset(eased(spaced(c, 6*k)), 5*k), edge, pitch=4.6)
        y = np.linspace(vee-2*k, bot(np.array([4*k]))[0]+3*k, 40); line = eased(t.front(np.stack([np.full(40, 3*k), y, np.full(40, 200*k)], 1), 1)[0]); t.seam(line, edge, 1.1*k, .2)
        for j in range(4): p, n = t.front(np.array([[-7*k, vee-17*k-j*32*k, 200*k]]), 1); t.dome(p[0]+n[0]*.6*k, n[0], 6.2*k, 4.4*k, horn, 20, 5)
        for s in (-1, 1):
            a, b = (np.stack([np.linspace(s*44*k, s*96*k, 14), np.linspace(waist-26*k, waist-20*k, 14)+h*k, np.full(14, 200*k)], 1) for h in (0, 11)); t.strip(t.front(a, 1)[0], t.front(b, 1)[0], 1.6*k, ink(t, SECOND, kind, .5, .92), flip=s > 0)
        if watch: # hung between the third button and the pocket
            a, b = t.front(np.array([[-7*k, vee-91*k, 200*k], [62*k, waist-14*k, 200*k]]), 1)[0]; u = np.linspace(0, 1, 40)[:, None]; l = a+(b-a)*u-[0, 24*k, 0]*(4*u*(1-u)); q, n = t.on(l); t.tube(q+n*2.6*k, 1.9*k*(1+.32*np.sign(np.sin(np.arange(40)*np.pi/1.0+.5))), braid, 7)
    return garment(form, 'waistcoat', v, f, lambda p: (np.zeros(len(p)), np.zeros(len(p))), (4.2, 2.4, 1.1, .5, .5), pins, dyed(SECOND, kind, .46 if silk else .8), pieces=cloth_pieces, rim=1.6, trims=trims, weave=weave if silk else 0.)

def bow_tie(form, spots=False, big=1.):
    """Worn at the throat; drawn with the shirt, so it is a trimming that needs a cloth to belong to."""
    def add(t, slot_ink):
        J, k = form.J, form.k; ring_, d = neck_ring(form, J['NECK'][1]-7*k, 11*k, 121, 6*k); o, x, y, z = facing(ring_[0], np.array([0, .10, 1.])); one = ('body', o)
        for s in (-1, 1): # each side is two flat ends, one behind the other
            for back in (1, 0):
                u, w = np.meshgrid(np.linspace(0, 1, 15), np.linspace(-1, 1, 13)); h = (6+13.5*ss(0, .75, u)+1.5*back)*big; g = np.stack([s*(3+(43-3*back)*u*big+back*2), h*w*(1-.04*np.cos(u*9)), 3.2*(1-back)-3.4*back+3.4*(1-w**2)*(1-.5*u)+1.6*np.sin(w*5+u*3)*(1-u)*.8+2.2*u], 2)*k; g = place(o, x, y, z, g)
                uv = np.stack([u*44, w*18], 2); uv = np.concatenate([uv, np.full(uv.shape[:2]+(1,), SILK)], 2); t.patch(g, uv, slot_ink, stand=one, flip=s < 0); t.patch(g-z*1.8*k, uv, slot_ink, stand=one, flip=s > 0); t.tube(np.concatenate([g[0], g[1:, -1], g[-1, ::-1]]), 1.1*k, slot_ink, 6, stand=one)
        t.dome(o+z*2.5*k, z, 9.5*k*big**.5, 8*k, slot_ink, 22, 6, stand=one)
    return add

def coat(form, tails=False, long=False, silk=False, reach=.905, flower=False, square=True, weave=0., kind='jersey'):
    """A tailored coat, single-breasted, one button (a laboratory coat has three). `tails` cuts the front away to two tails behind."""
    J, k = form.J, form.k; waist = J['SPINE'][1]+(2 if not long else 0)*k; top = J['UPPER_L'][1]
    hem = J['KNEE_L'][1]+(6 if tails else 40)*k if tails or long else J['HIPS'][1]-92*k; zc = J['SPINE'][2]+4*k
    wide = 1.4*k; deep = 60*k; shut = waist-(4 if tails else 12 if not long else 190)*k; open_at = waist+7*k # it is buttoned, one cloth, between these heights
    def half(y):
        up = np.clip((y-open_at)/(top+6*k-open_at), 0, 1.15); down = np.clip((shut-y)/(shut-hem), 0, 1.2)
        return wide+deep*up**.95+(.10*(shut-y)*(y < shut) if long else 66*k*down**1.7 if not tails else 0)
    def ease(p):
        s, e, _, _ = arm(form, p); on = ss(-.05, .35, s); y = p[:, 1]
        body = 17*k-2*k*bell((y-waist-20*k)/(60*k))+5*k*ss(waist-30*k, J['HIPS'][1]-60*k, y); pad = 7*k*bell((np.abs(p[:, 0])-J['UPPER_L'][0]+14*k)/(34*k))*ss(top-10*k, top+30*k, y)
        return (body+pad)*(1-on)+on*(14*k-1.5*k*ss(.2, .9, e))
    def edges(p):
        y = p[:, 1]; c = np.where((p[:, 2] > J['NECK'][2]) & ((y > open_at) | (y < shut)), np.abs(p[:, 0])-half(y), 60)
        if tails: # below the button the edge sweeps round to the side seam and on down the back
            a = np.arctan2(np.abs(p[:, 0]), p[:, 2]-zc); open_ = .012+1.62*np.clip((shut-y)/(120*k), 0, 1)**.72+.34*np.clip((shut-120*k-y)/(shut-120*k-hem), 0, 1); c = np.where(y < shut, (a-open_)*150*k, c)
        vent = np.where((p[:, 2] < J['HIPS'][2]) & (y < waist-(30 if tails else 70)*k), np.abs(p[:, 0])-1.6*k-.012*(waist-y), 60); return np.minimum(c, vent)
    behind = nape(form)+19*k
    def nk(p): # an oval round the neck, level across the nape, and nothing climbs the throat inside it
        z = p[:, 2]-J['NECK'][2]; r = np.hypot(p[:, 0]/(67*k), z/np.where(z > 0, 67*k, behind)); return np.minimum(np.where(p[:, 1] > top, (r-1)*60, 60), np.where(r < 1.45, J['NECK'][1]+3*k+27*k*ss(24*k, 52*k, z)-p[:, 1], 60))
    R = 46*k
    def bottom(p): # the front corners of a jacket are rounded
        d = np.where((p[:, 2] > J['HIPS'][2]) & (not tails), np.clip(1-(np.abs(p[:, 0])-half(p[:, 1]))/R, 0, 1), 0); return p[:, 1]-hem-R*(1-np.sqrt(1-d*d))
    v, f = cut(form, bounds(form, hem-40, J['NECK'][1]+90*k), ease, 23*k, [bottom, nk, cuff(form, reach), edges], 10.5*k, fall=(J['HIPS'][1]+26*k, -.035 if tails else -.05))
    # Held at the seams of the collar, by its button and at the wrists: a loose sleeve slides to the elbow when the arm goes up.
    pins = lambda p: np.maximum(np.maximum(.26*ss(116*k, 80*k, np.abs(p[:, 0]))*ss(top-30*k, top+34*k, p[:, 1]), .34*np.exp(-((p[:, 1]-waist)/(24*k))**2)*np.exp(-(p[:, 0]/(46*k))**2)*(p[:, 2] > 0)*(sleeve(form, p) < 0)), .92*ss(reach-.12, reach-.02, arm(form, p)[1])*(sleeve(form, p) > 0))
    slack = lambda p: (np.where(sleeve(form, p) > 0, .030+.022*ss(0, .3, arm(form, p)[1]), .004), np.where(sleeve(form, p) > 0, .004, .006))
    def trims(t):
        dark = ink(t, CLOTH, kind, .85, .62); self_ = ink(t, CLOTH, kind, .82, 1.04); black = t.paint([.055, .048, .056], 'velvet', .43); lap = black if silk else self_; horn = t.paint([.05, .045, .05] if silk else [.17, .11, .08], 5, .28); white = t.paint([.95, .935, .89], 'cloth', .6); gold = t.paint([.78, .58, .24], 10, .28)
        armholes(t, dark)
        loop = max(t.rims, key=lambda l: l[:, 1].max()); edge = np.roll(loop, -int(np.argmin(loop[:, 1])), 0); edge = edge if edge[0][0] < edge[-1][0] else edge[::-1]
        edge = eased(spaced(edge, 4*k), 14); gorge = top+(4 if silk else 0)*k
        revers(t, edge, loop[:, 1].min()+1.5*k, gorge, (76 if tails or silk else 60)*k, tails or silk, lap, black if silk else dark, self_ if not tails else black, 40*k, 19*k)
        m = int((edge[:len(edge)//2, 1] < edge[:, 1].min()+52*k).sum()); v_ = eased(np.concatenate([edge[-m:], edge[:m]]), 4); q, n_ = t.on(v_, .6*k); t.tube(q, 3.*k, lap, 7, up=n_) # where the two lapels meet
        for l in t.rims: # every other edge is turned and lightly stitched
            if l is not loop and np.abs(l[:, 0].mean()) < 40*k: t.stitches(t.inset(eased(spaced(np.concatenate([l, l[:1]]), 6*k)), 5*k), dark, pitch=4.4)
        y = np.linspace(loop[:, 1].min(), max(l[:, 1].max() for l in t.rims if l is not loop and np.abs(l[:, 0].mean()) < 40*k and l[:, 2].max() > 0) if not tails else shut, 30) # the edge of the front that laps over
        fold = eased(t.front(np.stack([-2*k+9*k*np.sin(np.pi*np.linspace(0, 1, 30))**.5, y, np.full(30, 200*k)], 1), 1)[0]); t.tube(t.on(fold, .5*k)[0], 1.7*k, self_, 6, up=t.on(fold)[1]); t.seam(fold-[1.8*k, 0, 0], dark, .8*k, .2)
        def fasten(y, r=7.4): p, n = t.front(np.array([[-1*k, y, 200*k]]), 1); t.dome(p[0]+n[0]*1.*k, n[0], r*k, 4.2*k, horn, 22, 5)
        fasten(waist+1*k)
        if long:
            for j in (1, 2): fasten(waist-j*82*k)
        for s in (-1, 1):
            if not tails and not long:
                a = np.linspace(0, 1, 18); x = s*(58+72*a)*k; y0 = J['HIPS'][1]+8*k-5*k*a
                q0, n0 = t.front(np.stack([x, y0, np.full(18, 200*k)], 1), 1); q1, n1 = t.front(np.stack([x, y0-31*k+4*k*(2*a-1)**6, np.full(18, 200*k)], 1), 1); g = np.array([q0+n0*.2*k, *[q0+(q1-q0)*w+n0*(2.6+1.4*np.sin(np.pi*w))*k for w in np.linspace(.03, 1, 7)], q1+n1*.4*k]); uv = np.zeros(g.shape); uv[..., 0] = x; uv[..., 1] = np.linspace(0, 31*k, 9)[:, None]; t.patch(g, uv, self_, flip=s > 0); t.seam(q0+[0, 1.5*k, 0], dark, .9*k, .4); t.stitches(q0+(q1-q0)*.86+n0*3.4*k, dark, stand=True, up=0, pitch=4.4)
            if long: pocket(t, s*58*k, s*140*k, J['HIPS'][1]+16*k, J['HIPS'][1]-84*k, self_, dark, rise=2.2)
            # side seams, sleeve buttons, the shirt's cuff with its link
            y = np.linspace(top-76*k, (hem if not tails else waist-60*k)+4*k, 40); t.seam(eased(t.side(y, J['UPPER_L'][2]-6*k, s)), dark, .8*k, -.1)
            w = J['WRIST_L']-J['ELBOW_L']; w = w*[s, 1, 1]/np.linalg.norm(w)
            for j in range(3): c, d, _ = cloth_ring(t, s, reach-(12+13*j)*k/np.linalg.norm(J['WRIST_L']-J['ELBOW_L']), 70*k, 48); i = 36 if s > 0 else 12; q, n = t.on(c[i]); t.dome(q[0]+n[0]*.6*k, n[0], 4.6*k, 3*k, horn, 14, 4)
            long_ = np.linalg.norm(J['WRIST_L']-J['ELBOW_L'])
            c, d, _ = cloth_ring(t, s, reach-4*k/long_, 60*k, 56); c = np.concatenate([ndimage.gaussian_filter1d(c[:-1], 3, axis=0, mode='wrap'), [[0, 0, 0]]]); c[-1] = c[0] # the shirt's cuff is sewn to the sleeve: they slide together
            g = np.array([c-d*4.5*k-w*14*k, c-d*4.2*k, c-d*3.6*k+w*10*k, c-d*3.4*k+w*18*k, c-d*4.4*k+w*19*k, c-d*6*k+w*18*k, c-d*7*k-w*6*k]); uv = np.zeros(g.shape); uv[..., 0] = np.linspace(0, 220*k, 56); uv[..., 1] = np.linspace(0, 40*k, 7)[:, None]; t.patch(g, uv, white, stand=True, flip=s < 0)
            i = 30 if s > 0 else 18
            if silk: p = c[i]-d[i]*3.4*k+w*11*k; t.dome(p, d[i], 4.4*k, 3*k, gold, 14, 4, stand=True)
        # down the middle of the back
        y = np.linspace(J['NECK'][1]-44*k, waist-(26 if tails else 66)*k, 40); t.seam(eased(t.front(np.stack([np.zeros(40), y, np.full(40, -200*k)], 1), -1)[0], 8), dark, .8*k, -.1)
        if tails:
            for s in (-1, 1): p, n = t.front(np.array([[s*26*k, waist-20*k, -200*k]]), -1); t.dome(p[0]+n[0]*.6*k, n[0], 7*k, 4*k, horn, 18, 5)
        a, b = (np.stack([np.linspace(98*k, 134*k, 12), np.linspace(top-98*k, top-92*k, 12)+h*k, np.full(12, 200*k)], 1) for h in (0, 11)); qa, qb = t.front(a, 1)[0], t.front(b, 1)[0]; t.strip(qa, qb, 1.8*k, self_, flip=True)
        o, n = t.front(np.array([[117*k, top-83*k, 200*k]]), 1); o, x, yv, z = facing(o[0], n[0])
        if square: # a pocket square, three soft points
            cloth_ = ink(t, TRIM, 'velvet', .42) if not silk else white
            for j in (-1, 0, 1):
                u, w = np.meshgrid(np.linspace(-1, 1, 9), np.linspace(0, 1, 8)); g = np.stack([j*11+u*13*(1-w)+w*j*3, -8+w*(25-4*abs(j)), 2.2+2.6*np.sin(np.pi*w)*(1-u*u)+j*.9], 2)*k; t.patch(place(o, x, yv, z, g), np.concatenate([g[..., :2], np.full(g.shape[:2]+(1,), SILK)], 2), cloth_, stand=True)
        if flower: # a white carnation in the buttonhole
            p, n = t.front(np.array([[62*k, top-34*k, 200*k]]), 1); o, x, yv, z = facing(p[0]+n[0]*9*k, n[0]+[.15, .1, 0]); petal = [t.paint(np.array([.95, .93, .86])*b, 'velvet', .6) for b in (.82, .92, 1.)]; t.dome(o-z*3*k, z, 15*k, 9*k, petal[0], 26, 7)
            for j in range(34):
                a, r = j*2.4, 13.5*np.sqrt(j/34); c = np.array([np.cos(a), np.sin(a)]); u, w = np.meshgrid(np.linspace(-1, 1, 7), np.linspace(0, 1, 5)); wide_ = 6.5*w**.6; g = np.stack([c[0]*(r+7*w*(.35+r/14))-c[1]*u*wide_, c[1]*(r+7*w*(.35+r/14))+c[0]*u*wide_, 6*(1-r/18)+6*w*(1-r/17)+1.2*w*np.sin(u*7+j)], 2)*k; t.patch(place(o, x, yv, z, g), np.zeros((5, 7, 2)), petal[j % 3], stand=True); t.patch(place(o, x, yv, z, g)-z*.5*k, np.zeros((5, 7, 2)), petal[j % 3], stand=True, flip=True)
    return garment(form, 'coat', v, f, slack, (8., 9., 1.2, .5, .74), pins, dyed(CLOTH, kind, .82), pieces=cloth_pieces, rim=1.9, soft=6, gap=lambda p: 6*k*ss(.45, .65, arm(form, p)[1])*(sleeve(form, p) > 0), lining=1e9, trims=trims, weave=weave, hang=(lambda p: .6*ss(J['HIPS'][1]-10*k, J['HIPS'][1]-170*k, p[:, 1])*(np.abs(p[:, 0]) < J['UPPER_L'][0]+60*k)) if tails or long else None)

# ------------------------------------------------------------ the ladies
def glove(form, high=.40, slot=None, paint=None):
    """An evening glove, from over the elbow to the wrist; the hand itself is drawn in the same kid."""
    J, k = form.J, form.k; near = cKDTree(form.skin[0])
    def ease(p): return 2.6*k+forearm(form, form.skin[0][near.query(p)[1]], p)
    keep = lambda p: np.where(np.abs(p[:, 0]) > J['UPPER_L'][0], (arm(form, p)[0]-high)*230*k, -60)
    v, f = cut(form, bounds(form, J['WRIST_L'][1]-120*k, J['NECK'][1]), ease, 6*k, [keep, lambda p: (.955-arm(form, p)[1])*200*k], 8.5*k, cell=5)
    def trims(t):
        kid = ink(t, slot, 'velvet', .5, .9) if slot else t.paint(np.array(paint)*.9, 'velvet', .5)
        for loop in t.rims:
            c = np.concatenate([loop, loop[:1]])
            if arm(form, loop)[1].mean() < 0: t.seam(eased(spaced(c, 5*k)), kid, 1.3*k, .1)
    # Kid rucks a little in the bend and at the wrist: the cloth is longer than the arm.
    return garment(form, 'gloves', v, f, lambda p: (.05+.07*ss(.5, .75, arm(form, p)[1])+.03*bell(arm(form, p)[1]/.2), np.zeros(len(p))), (1.6, 1.2, .4, .8, .3), lambda p: np.where(arm(form, p)[0] < high+.10, .8, .10), dyed(slot, 'velvet', .5) if slot else [*paint, KIND['velvet'], .5], pieces=lambda form, c: 3+np.where(c[:, 0] > 0, 0, 1), rim=1.1, lining=20, trims=trims, weave=SILK)

def necklace(t, form, drop, r, paint, wide=62., n=120):
    """A rope of pearls: down from the shoulders over whatever is there, skin or dress, and round the nape."""
    J, k = form.J, form.k; body = trunk(form); w = wide*k
    z = np.linspace(-60, 40, 41)*k; hit, ray, _ = body.ray.intersects_location(np.stack([0*z+w, 0*z+J['NECK'][1]+200*k, z], 1), np.tile([0, -1., 0], (41, 1)), multiple_hits=False); ridge = hit[:, 1].max()-2.5*k
    def lay(x, y, way):
        o = np.stack([x, y, np.full(len(x), 300.*k*way)], 1); best = np.full(len(x), -1e9)
        for m in (body, t.mesh): 
            h, i_, _ = m.ray.intersects_location(o, np.tile([0, 0, -1.*way], (len(x), 1)), multiple_hits=False)
            if len(i_): best[i_] = np.maximum(best[i_], h[:, 2]*way)
        ok = best > -1e8; return np.stack([x, y, np.interp(np.arange(len(x)), np.flatnonzero(ok), best[ok])*way+way*r*.8], 1)
    a = np.linspace(-np.pi/2, np.pi/2, n); front = lay(w*np.sin(a), ridge-(drop-(J['NECK'][1]-22*k-ridge))*np.cos(a)**1.35, 1); b = np.linspace(np.pi/2, 3*np.pi/2, n//2); back = lay(w*np.sin(b), ridge-10*k*np.abs(np.cos(b)), -1)
    q = np.concatenate([front, back, front[:1]]); q = eased(spaced(q, 3*k), 8); pearls(t, q, r, paint, stand='body')

def gown(form):
    """1887: a boned bodice with a pleated plastron, balloon sleeves, a bustle, an overskirt caught up at the hips."""
    J, k = form.J, form.k; body = trunk(form); waist = J['SPINE'][1]+40*k; z0 = 22*k; velvet = dyed(CLOTH, 'velvet', .80, 1.04)
    ring_a = np.linspace(0, 2*np.pi, 361); r0 = girth(body, np.full(361, waist-4*k), ring_a, z0)+7*k; r0 = ndimage.gaussian_filter1d(r0[:-1], 4, mode='wrap')
    def at(a, v, d=0.):
        y = waist-4*k+(13-(waist-4*k))*v; c = np.cos(a); back = ss(.1, -.9, c); front = ss(-.1, .9, c); r = np.interp(a % (2*np.pi), ring_a[:-1], r0, period=2*np.pi)
        r = r+k*(62*ss(0, .22, v)*(1-.35*front)+(222-36*front)*v**1.25+back*(100*bell((v-.17)/.13)+118*ss(.22, 1, v)))
        r = r+k*ss(.03, .9, v)*(1-.3*back)*(15*np.sin(15*a+1.7*np.sin(2*a)+.8*v)+6*np.sin(31*a+2.4*np.sin(3*a)))+d; z = z0*(1-v)**2
        return np.stack([r*np.sin(a), y, z+r*c], -1)
    v, f = loft(at, 300, 70, 15.5*k); down = lambda p: np.clip((waist-4*k-p[:, 1])/(waist-17*k), 0, 1)
    def skirt_trims(t):
        second = lambda b=1.: ink(t, SECOND, 'velvet', .46, b); cream = [second(b) for b in (.80, .92, 1.04)]; braid = ink(t, TRIM, 10, .36); fringe = ink(t, TRIM, 10, .5, .9); ribbon = ink(t, TRIM, 'velvet', .42)
        def ride(p, h, shape, uv, paint, flip=False): q, n = t.on(p.reshape(-1, 3)); q = (q+n*np.ravel(h)[:, None]).reshape(shape+(3,)); t.patch(q, np.concatenate([uv, np.full(shape+(1,), SILK)], 2), paint, flip=flip); return q
        # knife pleats round the hem under two rows of braid
        a, b = np.meshgrid(np.linspace(0, 2*np.pi, 505), np.linspace(0, 1, 7)); saw = np.abs((a/(2*np.pi)*84) % 1*2-1); ride(at(a, .868+.137*b), (3+9*saw+4*b)*k, a.shape, np.stack([a*430, b*120], 2), cream[1], True)
        for h, r in ((.866, 4.4), (.846, 2.2)): l = at(ring_a, np.full(361, h)); q, n = t.on(l); t.tube(eased(q+n*5*k, 3), r*k, braid, 7)
        # the overskirt: swags between the hips, a fuller drape over the bustle
        swag = lambda a: .50-.27*np.abs(np.sin(a))**6+.05*ss(0, 1, np.cos(a))
        def over(a, u): fold = np.sin(24*u-7*np.cos(2*a)*u)*bell((np.abs(np.sin(a))-.72)/.5); return at(a, .008+swag(a)*u), (7+7*fold*u+11*np.sin(np.pi*u)+4*np.sin(9*a)*u)*k
        a, u = np.meshgrid(np.linspace(0, 2*np.pi, 241), np.linspace(0, 1, 46)); p, h = over(a, u); q = ride(p, h, a.shape, np.stack([a*300, u*430], 2), cream[2], True); edge = q[-1]
        t.tube(edge, 4.2*k, braid, 7)
        for i in range(0, 240, 1): # bullion fringe
            t.tube(np.array([edge[i], edge[i]-[0, 11*k, 0], edge[i]-[0, 23*k, 0]]), np.array([2.6, 2.3, 1.2])*k, fringe, 5)
        for s in (-1, 1): c, n = t.on(over(np.array([s*np.pi/2]), np.array([.95]))[0].reshape(-1, 3)); bow(t, c[0]+n[0]*16*k, n[0], ribbon, 1.15, 96, stand=False, knot=braid)
    fall = lambda p: ss(0, .10, down(p))
    skirt = garment(form, 'skirt', v, f, lambda p: (np.zeros(len(p)), np.zeros(len(p))), (6., 6., .9, .3, .6), lambda p: np.where(down(p) < .03, .8, .030-.016*down(p)), velvet, pieces=gores(6), rim=2.2, lining=60, trims=skirt_trims, hang=fall)
    # ---- the bodice, its long sleeves tight to the forearm
    low = lambda p: waist-14*k-38*k*bell(p[:, 0]/(52*k))*(p[:, 2] > 0)-20*k*bell(p[:, 0]/(60*k))*(p[:, 2] < 0)
    near = cKDTree(form.skin[0])
    v, f = cut(form, bounds(form, min(waist-90*k, J['WRIST_L'][1]-60*k), J['NECK'][1]+90*k), lambda p: 5*k+1.5*k*ss(.0, .3, arm(form, p)[0])+forearm(form, form.skin[0][near.query(p)[1]], p), 10*k, [lambda p: np.where(sleeve(form, p) > 0, 60*k, p[:, 1]-low(p)), neckline(form, 56*k, 54*k, 47*k, J['CHEST'][1]+60*k), cuff(form, .90)], 9.5*k)
    def bodice_trims(t):
        silk = ink(t, SECOND, 'velvet', .44); gold = ink(t, TRIM, 10, .30); bone = ink(t, CLOTH, 'velvet', .5, 1.65); dark = ink(t, CLOTH, 'velvet', .8, .7); lace = t.paint([.95, .90, .80], 'cloth', .7); lace2 = t.paint([.88, .82, .70], 'cloth', .7); ribbon = ink(t, TRIM, 'velvet', .44)
        armholes(t, dark); hi = J['NECK'][1]-52*k; lo = waist-30*k
        for j in range(1, 4): # boning, closer together at the waist
            for s in (-1, 1): y = np.linspace(waist-8*k, hi-(40+34*j)*k, 30); x = s*(24+14*j+(14+10*j)*ss(waist, J['CHEST'][1], y))*k*1.04; t.seam(eased(t.front(np.stack([x, y, np.full(30, 200*k)], 1), 1)[0]), bone, .9*k, .2)
        w = lambda u: (17+25*u**1.7)*k; n = 34; x, u = np.meshgrid(np.linspace(-1, 1, 43), np.linspace(0, 1, n)); y = lo+(hi-lo)*u-(1-u)*6*k*(1-np.abs(x)); q, m = t.front(np.stack([x*w(u), y, np.full(x.shape, 200*k)], 2).reshape(-1, 3), 1); h = (2.4+2.2*np.abs(np.sin((x+1)*np.pi*3.5)))*(1-np.abs(x)**14)*(1-.8*ss(.90, .97, u))*(1-.7*bell((y-waist+5*k)/(15*k))); g = (q+m*(h.ravel()*k)[:, None]).reshape(n, 43, 3); t.patch(g, np.stack([x*40, u*300, np.full(x.shape, SILK)], 2), silk, flip=False)
        for s in (0, -1): t.tube(eased(g[:, s]+m.reshape(n, 43, 3)[:, s]*1.4*k), 2.6*k, gold, 7)
        for j in range(8): p, m = t.front(np.array([[0, lo+18*k+j*(hi-lo-34*k)/7, 200*k]]), 1); t.dome(p[0]+m[0]*4*k, m[0], 5.6*k, 4.6*k, gold, 18, 5)
        # a high collar with a double ruffle of lace and a cameo
        base = J['NECK'][1]-22*k; c, d = stand_ring(t, form, base-14*k, base+25*k, 3.2*k, ink(t, CLOTH, 'velvet', .8, 1.04), tilt=5*k)
        t.tube(c, 1.5*k, gold, 6, stand='body')
        c, d = neck_ring(form, base+23*k, 3.5*k, 361, 5*k); ruffle(t, c, d, np.array([0, 1., 0]), 14*k, 3.2*k, 26, lace, 'body', flare=.75); ruffle(t, c, d, np.array([0, 1., 0]), 10*k, 2.8*k, 23, lace2, 'body', flare=1.3)
        c, d = neck_ring(form, base-12*k, 5*k, 361, 5*k); ruffle(t, c, d, np.array([0, -1., 0]), 20*k, 3.*k, 24, lace, 'blend', flare=.95, lies=True)
        p, _ = neck_ring(form, base+2*k, 8*k, 5, 5*k); o, x, yv, z = facing(p[0], np.array([0, .12, 1.])); t.block(o, z, yv, 12*k, 15.5*k, 3*k, gold, 'body'); t.block(o+z*2.4*k, z, yv, 9.4*k, 12.8*k, 2.6*k, t.paint([.62, .26, .20], 11, .3), 'body'); t.dome(o+z*4.4*k+yv*2*k, z, 4.2*k, 2.4*k, t.paint([.96, .90, .82], 11, .4), 16, 4, stand='body'); t.dome(o+z*4.2*k-yv*6*k, z, 5.6*k, 2.*k, t.paint([.96, .90, .82], 11, .4), 16, 4, stand='body')
        # sash
        a, b = ring(t, waist-6*k, -11*k, 13*k, 150, z=z0); rows = []
        for c in np.linspace(0, 1, 7): p, m = t.on(a+(b-a)*c); rows.append(p+m*((2.6+2.4*np.sin(np.pi*c)+1.*np.sin(9*c+np.linspace(0, 8*np.pi, 150)))*k)[:, None])
        g = np.array(rows); uv = np.zeros(g.shape); uv[..., 0] = np.linspace(0, 640*k, 150); uv[..., 1] = np.linspace(0, 24*k, 7)[:, None]; uv[..., 2] = SILK; t.patch(g, uv, ribbon)
        # lace at the wrists
        for s in (-1, 1):
            c, d, w_ = cloth_ring(t, s, .885, 60*k, 181); t.tube(c+d*1.2*k, 2.*k, gold, 6, stand=True); ruffle(t, c+d*.5*k, d, w_, 26*k, 3.6*k, 14, lace, True, flare=.55)
    bodice = garment(form, 'bodice', v, f, lambda p: (np.where(sleeve(form, p) > 0, .02, 0), np.zeros(len(p))), (3.2, 3., 1, .5, .5), lambda p: np.where(sleeve(form, p) > 0, np.maximum(.10, .92*ss(.78, .88, arm(form, p)[1])), .30+.6*ss(waist+45*k, waist, p[:, 1])), velvet, pieces=cloth_pieces, rim=1.3, trims=bodice_trims)
    # ---- the balloons over the upper arm, gathered into the armhole and above the elbow
    puff = []
    A, E = J['UPPER_L'], J['ELBOW_L']; L = np.linalg.norm(E-A); w = (E-A)/L; fr = np.cross(w, [0, 0, 1.]); fr /= np.linalg.norm(fr); fr = fr if fr[1] > 0 else -fr; z = np.cross(fr, w)
    def balloon(a, v, side=1):
        r = (37+52*np.sin(np.pi*np.clip(v, 0, 1)**.78)**.62*(1.12-.38*v))*k; g = 3.4*np.sin(17*a+2*np.sin(3*a))+2.2*np.sin(29*a); r = r+g*k*(.25+.95*np.abs(2*v-1)); inward = np.maximum(0, -(np.cos(a)*fr[0]+np.sin(a)*z[0])); r = r*(1-.46*inward*ss(.62, .05, v)); s = (-.13+.99*v)*L
        p = A+fr*(9*k*(1-v))[..., None]+w*s[..., None]+fr*(r*np.cos(a))[..., None]+z*(r*np.sin(a))[..., None]; return p*[side, 1, 1]
    vl, fl = loft(lambda a, v: balloon(a, v), 150, 34, 11.5*k); v = np.concatenate([vl, vl*[-1, 1, 1]]); f = np.concatenate([fl, fl[:, ::-1]+len(vl)]); along = lambda p: ((p*[1, 1, 1])*[1, 1, 1])
    how = lambda p: ((np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)-A)@w/L+.13)/.99
    def puff_trims(t):
        gold = ink(t, TRIM, 10, .34)
        for l in t.rims:
            if how(l).mean() > .5: c = eased(spaced(np.concatenate([l, l[:1]]), 5*k), 10); _, n = t.on(c); t.tube(c+n*2.6*k, 3.6*k, gold, 7)
    around_ = lambda form, i, v: np.stack([(np.arctan2((v*[1, 1, 1])[:, 2]-A[2], v[:, 1]-np.interp(np.abs(v[:, 0]), [A[0], E[0]], [A[1], E[1]])))*60*k, -how(v)*L], 1)
    piece = lambda form, c: np.where(c[:, 0] > 0, 3, 4)+np.where(c[:, 2]-A[2] > np.interp(how(c), [0, 1], [0, E[2]-A[2]]), 0, 2); piece.paper = around_
    sleeves = garment(form, 'sleeves', v, f, lambda p: (np.full(len(p), .02), np.full(len(p), .01)), (5., 5., .8, .4, .6), lambda p: np.where((how(p) < .07) | (how(p) > .95), .7, .055), velvet, pieces=piece, rim=1.6, lining=0, trims=puff_trims, limb=True)
    return skirt | bodice | sleeves

def frock(form, body_paint, waist, radius, hem, top_r=6, folds=9, deep=15., edge=13., front=1.):
    """The shape of a full skirt to the calf: its surface as a function of the angle and of how far down."""
    k = form.k; body = trunk(form); z0 = 22*k; ring_a = np.linspace(0, 2*np.pi, 361); r0 = ndimage.gaussian_filter1d((girth(body, np.full(361, waist), ring_a, z0)+top_r*k)[:-1], 4, mode='wrap')
    def at(a, v, d=0.):
        r = np.interp(a % (2*np.pi), ring_a[:-1], r0, period=2*np.pi)+k*(radius[0]*ss(0, .30, v)+radius[1]*v**1.15)+d; r = r+k*ss(.04, 1, v)*(.4+.6*v)*(deep*np.sin(folds*a+.6*np.sin(2*a))+.27*deep*np.sin(2*folds*a+1.3)); y = waist+(hem-waist)*v-ss(.5, 1, v)*.33*deep*k*np.sin(folds*a+.6*np.sin(2*a))
        return np.stack([r*np.sin(a), y, z0*(1-v)**2+r*np.cos(a)], -1)
    return at

def cocktail(form, bridal=False):
    """1962: a satin bodice with a folded portrait collar and cap sleeves, a full skirt over net, a sash and a bow, evening gloves."""
    J, k = form.J, form.k; waist = J['SPINE'][1]+44*k; hem = 366*k; satin = dyed(CLOTH, 'velvet', .40); at = frock(form, satin, waist, (88, 142), hem); v, f = loft(at, 240, 46, 13.5*k); down = lambda p: np.clip((waist-p[:, 1])/(waist-hem), 0, 1); ring_a = np.linspace(0, 2*np.pi, 301)
    def skirt_trims(t):
        dark = ink(t, CLOTH, 'velvet', .45, .78); sash = ink(t, SECOND, 'velvet', .36); t.stitches(t.inset(eased(spaced(np.concatenate([min(t.rims, key=lambda l: l[:, 1].mean())]*1), 7*k)), 9*k), dark, pitch=4.5)
        for j in range(3): # three layers of net, each a little longer than the last
            net = t.paint(np.array([.97, .935, .90])*(1-.09*j), 'cloth', .75); a, b = np.meshgrid(np.linspace(0, 2*np.pi, 401), np.linspace(0, 1, 7)); wave = np.sin(a*(33+5*j)+j); p = at(a, .74+.26*b, 0.)-np.stack([np.sin(a), 0*a, np.cos(a)], 2)*((13+17*j)-(8+3*j)*wave*b)[..., None]*k-np.array([0, 1., 0])*((3+7*j)*b*k)[..., None]
            uv = np.stack([a*150, b*130], 2); t.patch(p, uv, net, stand=True, flip=True); t.patch(p, uv, net, stand=True)
        c, n = t.on(at(np.array([.62]), np.array([.03]))); bow(t, c[0]+n[0]*11*k, n[0], sash, 1.35, 150, stand=False)
    skirt = garment(form, 'skirt', v, f, lambda p: (np.zeros(len(p)), np.zeros(len(p))), (5., 7., .8, .3, .6), lambda p: np.where(down(p) < .05, .8, .034-.014*down(p)), satin, pieces=gores(6), rim=1.8, lining=1e9, trims=skirt_trims, hang=lambda p: ss(0, .12, down(p)), weave=SILK)
    neck = lambda p: np.where(p[:, 1] > J['CHEST'][1]+18*k, (np.hypot(p[:, 0]/(112*k), (p[:, 2]-J['NECK'][2])/np.where(p[:, 2] > J['NECK'][2], 96*k, 66*k))-1)*70*k, 60)
    v, f = cut(form, bounds(form, waist-60*k, J['NECK'][1]+90*k), lambda p: 4.5*k+4*k*ss(0, .2, arm(form, p)[0]), 11*k, [lambda p: p[:, 1]-(waist-8*k), neck, lambda p: np.where(sleeve(form, p) > 0, (.20-arm(form, p)[0])*220*k, 60)], 9*k)
    def trims(t):
        dark = ink(t, CLOTH, 'velvet', .5, .74); fold = ink(t, SECOND if not bridal else SECOND, 'velvet', .36); pearl = t.paint([.95, .92, .86], 11, .22); armholes(t, dark)
        for s in (-1, 1): y = np.linspace(waist, J['CHEST'][1]+10*k, 30); t.seam(eased(t.front(np.stack([s*np.interp(y, [waist, J['CHEST'][1]], [34*k, 52*k]), y, np.full(30, 200*k)], 1), 1)[0]), dark, .8*k, 0)
        rim = max((l for l in t.rims if l[:, 1].mean() > J['CHEST'][1]+20*k and np.ptp(l[:, 0]) > 150*k), key=len); rim = np.roll(rim, -int(np.argmin(rim[:, 1]-.6*rim[:, 2])), 0); rim = rim if rim[len(rim)//4, 0] < 0 else rim[::-1]; rim = np.concatenate([rim, rim[:1]])
        shawl(t, rim, fold, fold, lambda u: (33+5*np.cos(np.pi*u))*k, lambda u: 5*k+0*u, n=200)
        for l in t.rims:
            if np.abs(l[:, 0]).mean() > J['UPPER_L'][0]: t.seam(eased(spaced(np.concatenate([l, l[:1]]), 5*k)), dark, 1.4*k, .1)
        a, b = ring(t, waist+6*k, -13*k, 17*k, 150, z=22*k); rows = []
        for c in np.linspace(0, 1, 8): p, m = t.on(a+(b-a)*c); rows.append(p+m*((2.6+2.8*np.sin(np.pi*c)+1.1*np.sin(11*c+np.linspace(0, 6*np.pi, 150)))*k)[:, None])
        g = np.array(rows); uv = np.zeros(g.shape); uv[..., 0] = np.linspace(0, 640*k, 150); uv[..., 1] = np.linspace(0, 30*k, 8)[:, None]; uv[..., 2] = SILK; t.patch(g, uv, ink(t, SECOND, 'velvet', .36))
        c, d = neck_ring(form, J['NECK'][1]-30*k, 5.6*k, 200, 13*k); pearls(t, eased(c, 8), 5.6*k, pearl, stand='body')
    bodice = garment(form, 'bodice', v, f, lambda p: (np.zeros(len(p)), np.zeros(len(p))), (2.8, 2.6, 1, .5, .5), lambda p: np.where(sleeve(form, p) > 0, .25, .34), satin, pieces=cloth_pieces, rim=1.3, trims=trims, weave=SILK)
    return skirt | bodice | glove(form, paint=[.94, .925, .89])

def flapper(form):
    """1926: straight to a dropped waist, beaded in zigzags, three tiers of silk fringe, two ropes of pearls, gloves over the elbow."""
    J, k = form.J, form.k; drop = J['HIPS'][1]+10*k; hem = 402*k; silk = dyed(CLOTH, 'velvet', .44); top = J['UPPER_L'][1]
    strap = lambda p: np.where(p[:, 2] > J['NECK'][2]-10*k, J['CHEST'][1]+46*k+(top-J['CHEST'][1]-20*k)*np.clip((np.abs(p[:, 0])-8*k)/(62*k), 0, 1.5)**1.3-p[:, 1], J['CHEST'][1]+22*k+(top-J['CHEST'][1]+10*k)*np.clip((np.abs(p[:, 0])-8*k)/(66*k), 0, 1.5)**1.3-p[:, 1])
    ease = lambda p: 6*k+7*k*ss(J['CHEST'][1], J['SPINE'][1], p[:, 1])+4*k*ss(drop, drop-120*k, p[:, 1])
    v, f = cut(form, bounds(form, hem-40*k, J['NECK'][1]+60*k), ease, 17*k, [lambda p: p[:, 1]-hem, strap, lambda p: -sleeve(form, p)-14*k, neckline(form, 70*k, 64*k, 56*k, top-10*k)], 11*k, fall=(J['CHEST'][1]+10*k, -.02))
    pins = lambda p: np.maximum(.30*ss(J['CHEST'][1]+10*k, top, p[:, 1]), .03*bell((p[:, 1]-drop)/(40*k)))
    def trims(t):
        bead = ink(t, TRIM, 10, .30); glass = ink(t, SECOND, 10, .30, 1.1); pearl = t.paint([.95, .92, .86], 11, .20); sash = ink(t, SECOND, 'velvet', .38); z0 = 8*k
        for l in t.rims:
            if l[:, 1].mean() > J['CHEST'][1]: c = eased(spaced(np.concatenate([l, l[:1]]), 5*k), 4); q, m = t.on(c); t.tube(q+m*.8*k, 2.3*k, bead, 7)
        a = np.linspace(0, 2*np.pi, 337)
        def level(y): # a line round the dress whose height changes with the angle
            o = np.stack([0*a, y, 0*a+z0], 1); d = np.stack([np.sin(a), 0*a, np.cos(a)], 1); hit, ray, _ = t.mesh.ray.intersects_location(o, d, multiple_hits=False); p = np.full((len(a), 3), np.nan); p[ray] = hit; ok = ~np.isnan(p[:, 0]); return np.stack([np.interp(np.arange(len(a)), np.flatnonzero(ok), p[ok, i]) for i in range(3)], 1)
        for j in range(8): # chevrons of beads, closer together towards the hips
            y = drop+(24+31*j+1.6*j*j)*k+13*k*np.arcsin(np.sin(a*7+j*np.pi))*.64
            if y.max() > J['CHEST'][1]+44*k: break
            for d, r, paint in ((0, 1.9, bead), (5*k, 1.15, glass)): q, m = t.on(level(y+d)); t.tube(q+m*.6*k, r*k, paint, 5)
            p = level(y-6*k)[::7]; q, m = t.on(p)
            for i in range(len(q)-1): t.dome(q[i], m[i], 2.1*k, 1.8*k, pearl, 8, 3)
        fringe = [ink(t, CLOTH, 'velvet', .40, b) for b in (.86, .95, 1.03)]+[ink(t, TRIM, 'velvet', .40, .98)]; behind = ink(t, CLOTH, 'velvet', .5, .70); rng = np.random.default_rng(5); span = drop-24*k-hem; idx_ = np.arange(len(a))
        for j in range(3): # silk fringe: two layers of cords over a skirt of the same silk
            y0 = drop-22*k-span*.325*j; long_ = span*(.40 if j < 2 else .355); q, m = t.on(level(np.full(len(a), y0))); t.tube(q+m*3*k, 2.6*k, bead, 6); m = m*[1, 0, 1]; m /= np.linalg.norm(m, axis=1, keepdims=True); d = np.linspace(0, 1, 7)
            sheath = np.array([np.stack([q[:, 0], y0-long_*.93*b+0*a, q[:, 2]], 1)+m*(3+3.5*b)*k for b in d]); uv = np.zeros(sheath.shape); uv[..., 0] = a*140; uv[..., 1] = (d*long_)[:, None]; uv[..., 2] = SILK; t.patch(sheath, uv, behind, flip=True)
            for layer in range(2):
                n = 250
                for i in range(n):
                    at = (i+.5*layer+rng.uniform(-.2, .2))/n*(len(a)-1); base, mm = (np.array([np.interp(at, idx_, v_[:, c]) for c in range(3)]) for v_ in (q, m)); u = np.linspace(0, 1, 6); side = np.array([mm[2], 0, -mm[0]]); lean = rng.uniform(-2.6, 2.6)*k
                    line = np.stack([0*u+base[0], y0-long_*u*rng.uniform(.955, 1.03), 0*u+base[2]], 1)+mm*((4+2.6*layer+4.5*u)*k)[:, None]+side*(lean*u+1.*k*np.sin(5*u+i))[:, None]
                    t.tube(line, np.array([2.1, 2.2, 2.1, 2., 1.8, .7])*k, fringe[3 if (i+3*layer) % 11 == 0 else rng.integers(3)], 4, weave=SILK)
        lo, hi = level(np.full(len(a), drop-16*k)), level(np.full(len(a), drop+14*k)); rows = []
        for c in np.linspace(0, 1, 8): p, m = t.on(lo+(hi-lo)*c); rows.append(p+m*((2.8+3*np.sin(np.pi*c)+1.*np.sin(11*c+np.linspace(0, 6*np.pi, len(a))))*k)[:, None])
        g = np.array(rows); uv = np.zeros(g.shape); uv[..., 0] = np.linspace(0, 860*k, len(a)); uv[..., 1] = np.linspace(0, 30*k, 8)[:, None]; uv[..., 2] = SILK; t.patch(g, uv, sash)
        i = int(.72/(2*np.pi)*336); c, m = t.on(hi[i]*.5+lo[i]*.5); bow(t, c[0]+m[0]*8*k, m[0], sash, 1.15, 200, stand=False, knot=bead)
        for dr, w in ((112*k, 60.), (214*k, 66.)): necklace(t, form, dr, 4.6*k, pearl, w)
    dress = garment(form, 'dress', v, f, lambda p: (np.zeros(len(p)), np.zeros(len(p))), (4., 1.6, 1.15, .35, .4), pins, silk, pieces=cloth_pieces, rim=1.2, lining=1e9, trims=trims, weave=SILK, hang=lambda p: .85*ss(drop, drop-170*k, p[:, 1]))
    return dress | glove(form, slot=SECOND)

def middy(form):
    """A child's sailor suit: a loose blouse gathered at the hips, a square collar with three white tapes, a silk neckerchief."""
    J, k = form.J, form.k; hem = J['HIPS'][1]-26*k; top = J['UPPER_L'][1]; vee = J['CHEST'][1]+6*k; reach = .86
    def ease(p):
        s, e, _, _ = arm(form, p); on = ss(-.05, .35, s); y = p[:, 1]; body = 11*k+15*k*bell((y-hem-46*k)/(48*k))-3*k*ss(hem+22*k, hem, y); return body*(1-on)+on*(16*k+7*k*bell((e-.55)/.25)-6*k*ss(.72, .84, e))
    v_ = lambda p: np.where(p[:, 2] > J['NECK'][2], vee+(top+20*k-vee)*np.clip((np.abs(p[:, 0])-1*k)/(64*k), 0, 1.5)-p[:, 1], 60)
    v, f = cut(form, bounds(form, hem-40, J['NECK'][1]+90*k), ease, 17*k, [lambda p: p[:, 1]-hem, neckline(form, 72*k, 72*k, 56*k, top), v_, cuff(form, reach)], 9*k, fall=(J['CHEST'][1]+10*k, -.05))
    pins = lambda p: np.maximum(.24*ss(112*k, 80*k, np.abs(p[:, 0]))*ss(top-30*k, top+34*k, p[:, 1]), np.maximum(.45*ss(hem+22*k, hem+6*k, p[:, 1])*(sleeve(form, p) < 0), .45*ss(reach-.12, reach-.05, arm(form, p)[1])*(sleeve(form, p) > 0)))
    def trims(t):
        navy = ink(t, SECOND, 'jersey', .82); tape = t.paint([.95, .93, .87], 'cloth', .6); seam = ink(t, CLOTH, 'jersey', .85, .8); silk = ink(t, TRIM, 'velvet', .40); armholes(t, seam)
        # the collar: a square flap behind, from under the rolled collar and the line of the shoulders down, and a rolled collar that narrows to the V in front
        W, D = 112*k, 122*k; col = np.linspace(-W, W, 45); high = np.linspace(top-30*k, J['NECK'][1]+70*k, 90)
        o = np.stack(np.broadcast_arrays(col[:, None], high[None], -400.), 2).reshape(-1, 3); seen = t.mesh.ray.intersects_any(o, np.tile([0, 0, 1.], (len(o), 1))).reshape(len(col), -1)
        ridge = np.array([high[np.where(a)[0].max()] for a in seen]); ridge = np.convolve(np.pad(np.minimum(ridge, ridge[::-1]), 3, 'edge'), np.ones(7)/7, 'valid')-3*k
        x, w = np.meshgrid(col, np.linspace(0, 1, 34)); yy = ridge-(ridge-top+D)*w; q, m = t.front(np.stack([x, yy, np.full(x.shape, -200*k)], 2).reshape(-1, 3), -1); h = np.full(x.shape, 3.*k); h[-1] = h[:, 0] = h[:, -1] = .2*k; G = (q+m*h.ravel()[:, None]).reshape(x.shape+(3,)); t.patch(G, np.stack([x, yy], 2), navy, flip=False)
        t.tube(np.concatenate([G[:, 1], G[-2, 1:-1], G[::-1, -2]]), 1.5*k, navy, 6)
        for d in (9, 16, 23): # three white tapes
            c = lambda a, b: t.front(np.stack([a, b, np.full(len(a), -200*k)], 1), -1)[0]; X, Y = W-d*k, top-D+d*k; up = np.interp(X, col, ridge); l = np.concatenate([c(np.full(30, -X), np.linspace(up, Y, 30)), c(np.linspace(-X, X, 40)[1:-1], np.full(38, Y)), c(np.full(30, X), np.linspace(Y, up, 30))]); p, m = t.on(l); t.tube(p+m*3.6*k, 1.5*k, tape, 5)
        rim = max((l for l in t.rims if l[:, 1].max() > top), key=len); rim = np.roll(rim, -int(np.argmin(rim[:, 1]-.5*rim[:, 2])), 0); rim = rim if rim[len(rim)//4, 0] < 0 else rim[::-1]; r = eased(spaced(np.concatenate([rim, rim[:1]]), 4*k), 16); U = np.linspace(-1, 1, len(r)); high = lambda u: np.interp(u, U, r[:, 1])
        shawl(t, r, navy, tape, lambda u: (13+45*ss(vee, top-20*k, high(u))-14*ss(top+8*k, top+30*k, high(u)))*k, lambda u: 6*k*ss(top, top+30*k, high(u)), n=180)
        # a striped vest in the V, a silk neckerchief tied below it
        c, m = t.front(np.array([[0, vee-10*k, 200*k]]), 1); o, m = c[0]+m[0]*9*k, m[0]; bow(t, o, m+[0, .1, 0], silk, 1.05, 66, stand=False)
        for s in (-1, 1): c, d, w_ = cloth_ring(t, s, reach-2*k/np.linalg.norm(J['WRIST_L']-J['ELBOW_L']), 60*k, 56); c2, _, _ = cloth_ring(t, s, reach-.11, 60*k, 56); t.strip(c, c2, 2.*k, navy, flip=s < 0); q, m = t.on(c+(c2-c)*.5); t.tube(q+m*2.4*k, 1.4*k, tape, 5)
    blouse = garment(form, 'blouse', v, f, lambda p: (np.where(sleeve(form, p) > 0, .07, .05), np.full(len(p), .01)), (5., 2.4, 1, .5, .5), pins, dyed(CLOTH, 'jersey', .84), pieces=cloth_pieces, rim=1.5, trims=trims, lining=1e9)
    return blouse
def vest(form):
    """The striped jersey in the V of a sailor's blouse."""
    J, k = form.J, form.k; low = J['SPINE'][1]
    v, f = cut(form, bounds(form, low-40, J['NECK'][1]+90*k), lambda p: np.full(len(p), 4*k), 14*k, [lambda p: p[:, 1]-low, neckline(form, 64*k, 58*k, 54*k, J['CHEST'][1]+20*k), lambda p: -sleeve(form, p)-10*k], 9.5*k, fall=(J['CHEST'][1], .1))
    def trims(t):
        navy = ink(t, SECOND, 'jersey', .84)
        for j in range(7):
            x = np.linspace(-70*k, 70*k, 30); a, b = (t.front(np.stack([x, np.full(30, J['NECK'][1]-56*k-j*17*k+h*k), np.full(30, 200*k)], 1), 1)[0] for h in (0, 7.5)); t.strip(a, b, .5*k, navy, across=3)
        for l in t.rims:
            if l[:, 1].mean() > J['CHEST'][1]+30*k and np.abs(l[:, 0]).mean() < 80*k: t.seam(eased(spaced(np.concatenate([l, l[:1]]), 5*k)), navy, 2.*k, .2)
    return garment(form, 'vest', v, f, lambda p: (np.zeros(len(p)), np.zeros(len(p))), (2.4, 1., 1, .5, .4), lambda p: .25*ss(J['CHEST'][1]-20*k, J['UPPER_L'][1]+10*k, p[:, 1]), dyed(CLOTH, 'jersey', .84), pieces=cloth_pieces, rim=1.1, trims=trims)

def tweed_skirt(form):
    """A skirt to below the knee, cut in four panels, with a pleat behind to walk in."""
    J, k = form.J, form.k; waist = J['SPINE'][1]+34*k; hem = 352*k; at = frock(form, None, waist, (50, 34), hem, folds=4, deep=5.); v, f = loft(at, 200, 40, 13.5*k); down = lambda p: np.clip((waist-p[:, 1])/(waist-hem), 0, 1)
    def trims(t):
        dark = ink(t, CLOTH, 'velvet', .85, .62); t.stitches(t.inset(eased(spaced(min(t.rims, key=lambda l: l[:, 1].mean()), 7*k)), 16*k), dark, pitch=5)
        u = np.linspace(.03, .985, 60)
        for a in (np.pi/2, -np.pi/2, np.pi): t.seam(eased(t.on(at(np.full(60, a), u))[0], 6), dark, .8*k, -.1)
    return garment(form, 'skirt', v, f, lambda p: (np.zeros(len(p)), np.zeros(len(p))), (5., 6., 1.25, .3, .8), lambda p: np.where(down(p) < .06, .8, .030-.012*down(p)), dyed(CLOTH, 'velvet', .82), pieces=gores(4), rim=1.9, lining=1e9, trims=trims, hang=lambda p: ss(0, .16, down(p)), weave=CHECK)
def blouse_bow(form):
    """A soft bow at the throat, its ends falling into the jacket."""
    def add(t, silk):
        J, k = form.J, form.k; line, d = neck_ring(form, J['NECK'][1]-14*k, 9*k, 121, 6*k); stand_ring(t, form, J['NECK'][1]-18*k, J['NECK'][1]+12*k, 5.5*k, silk, tilt=7*k)
        bow(t, line[0]+[0, -5*k, 7*k], np.array([0, .16, 1.]), silk, 1.02, 118*k, stand='body', droop=5)
    return add
def rollneck(form):
    """A fine black jumper, close to the body, with a rolled neck and ribbed cuffs and welt."""
    J, k = form.J, form.k; hem = J['HIPS'][1]-26*k; top = J['UPPER_L'][1]
    def ease(p):
        s, e, _, _ = arm(form, p); on = ss(-.05, .35, s); return (7.5*k+3*k*ss(J['CHEST'][1]+20*k, J['SPINE'][1], p[:, 1]))*(1-on)+on*(8*k-2.5*k*ss(.3, .95, e))
    v, f = cut(form, bounds(form, hem-40*k, J['NECK'][1]+90*k), ease, 16*k, [lambda p: p[:, 1]-hem, neckline(form, 62*k, 62*k, nape(form)+15*k, J['CHEST'][1]+40*k), cuff(form, .955)], 10.5*k, fall=(J['CHEST'][1], .10))
    pins = lambda p: np.maximum(.20*ss(top-50*k, top+34*k, p[:, 1])*ss(125*k, 70*k, np.abs(p[:, 0])), .30*ss(hem+34*k, hem+4*k, p[:, 1])*(sleeve(form, p) < 0)+.45*ss(.80, .92, arm(form, p)[1])*(sleeve(form, p) > 0))
    slack = lambda p: (np.where(sleeve(form, p) > 0, .035+.045*ss(-.1, .35, arm(form, p)[1]), .03), np.where(sleeve(form, p) > 0, .004, .0))
    def trims(t):
        rib = ink(t, CLOTH, 'jersey', .88, 1.10); dark = ink(t, CLOTH, 'jersey', .9, .7); armholes(t, dark)
        for l in t.rims:
            c = eased(spaced(np.concatenate([l, l[:1]]), 5*k)); c[-1] = c[0]
            if l[:, 1].mean() > J['CHEST'][1]+30*k and np.abs(l[:, 0].mean()) < 40*k: continue
            deep = 40*k; inner = t.inset(c, deep); inner[-1] = inner[0]; t.strip(c-t.on(c)[1]*.3*k, inner, 1.5*k, rib, rib=1.1, flip=True)
        n = 361; a = np.linspace(0, 2*np.pi, n); wave = .7*k*np.cos(a*78)[:, None]; base = J['NECK'][1]; rows = []
        for y, off, r in ((-30, 7.5, 0), (-16, 6.2, .3), (4, 4.6, .6), (24, 4.4, .8), (37, 5.6, .8), (41, 8.2, .7), (38, 11., .8), (26, 12.6, 1), (10, 13.4, 1), (-4, 13.8, 1), (-11, 12.6, .8), (-9, 9.6, .3)):
            p, d = neck_ring(form, base+y*k, off*k, n, 8*k); rows.append(p+d*wave*r+[0, 1.4*k, 0]*np.sin(a*2+.7)[:, None]*(y > 20))
        g = np.array(rows)
        for _ in range(2): g[1:-1] = .5*g[1:-1]+.25*(g[:-2]+g[2:])
        uv = np.zeros(g.shape); uv[..., 0] = np.linspace(0, 390*k, n); uv[..., 1] = np.linspace(0, 110*k, len(g))[:, None]; t.patch(g, uv, rib, stand='body')
    return garment(form, 'jumper', v, f, slack, (3., .8, 1., .5, .5), pins, dyed(CLOTH, 'jersey', .86), pieces=cloth_pieces, rim=1.4, trims=trims)
def with_tie(make, tie, slot):
    """Add a bow tie to a garment's own trimmings."""
    global garment; plain = garment
    def adding(*a, trims=None, **q):
        def both(t): trims(t); tie(t, ink(t, slot, 'velvet', .40) if isinstance(slot, int) else t.paint(slot, 'velvet', .34))
        return plain(*a, trims=both, **q)
    garment = adding
    try: return make()
    finally: garment = plain

# ------------------------------------------------------------ out of doors, today (No. 18's crowd)
def quilted(t, hem, tube, colour):
    """Down in sewn tubes: round the body, across chest and back between the armholes, and round the sleeves. They ride on the jacket's own cloth."""
    F = t.form; J, k = F.J, F.k; top = J['UPPER_L'][1]; c = t.top[t.f].mean(1); body = trimesh.Trimesh(t.top, t.f[sleeve(F, c) < 2*k], process=False); m = 9; w = np.linspace(0, 1, m); fat = np.sin(np.pi*w)**.62*8.5*k+.5*k
    def lay(lines, flip, ends=0., both=False): # lines: one per row across the tube
        g = np.array(lines); q, nn = t.on(g.reshape(-1, 3)); size = np.linalg.norm(np.diff(g, axis=1), axis=2).sum(1).mean(); u = np.linspace(0, 1, g.shape[1]); pucker = 1+.10*np.sin(u*size/(7.5*k)+3*np.sin(u*9))
        taper = np.minimum(1, (np.minimum(u, 1-u) if both else 1-u)/ends+.02)**.5 if ends else 1.; p = (q+nn*(fat[:, None]*pucker*taper).ravel()[:, None]).reshape(g.shape); uv = np.zeros(g.shape); uv[..., 0] = u*size; uv[..., 1] = (w*tube)[:, None]; t.patch(p, uv, colour, flip=flip)
    def girth(y, n=150): # from one side of the zip round to the other
        a0 = 14*k/(130*k); a = np.linspace(a0, 2*np.pi-a0, n); o = np.stack([np.zeros(n), np.full(n, y), np.full(n, J['SPINE'][2])], 1); d = np.stack([np.sin(a), np.zeros(n), np.cos(a)], 1)
        hit, ray, _ = body.ray.intersects_location(o, d, multiple_hits=False); p = np.full((n, 3), np.nan); p[ray] = hit
        for i in range(3): ok = ~np.isnan(p[:, i]); p[:, i] = np.interp(np.arange(n), np.flatnonzero(ok), p[ok, i])
        return eased(p, 3)
    y = hem+34*k; pit = top-66*k
    while y < top+4*k:
        rows = y+tube*w
        if y+tube < pit: lay([girth(h) for h in rows], True)
        else:
            wide = lambda h: J['UPPER_L'][0]+7*k-(top+30*k-h)*.30 if h > top-58*k else J['UPPER_L'][0]-19*k+(top-58*k-h)*.52 # to the armhole
            for x0, x1, way in ((13.5*k, 1, 1), (-13.5*k, -1, 1), (None, 0, -1)):
                line = lambda h: np.stack([np.linspace(x0, x1*wide(h), 44) if x0 is not None else np.linspace(-wide(h), wide(h), 80), np.full(44 if x0 is not None else 80, h), np.full(44 if x0 is not None else 80, 200*k*way)], 1)
                lay([t.front(line(h), way)[0] for h in rows], (x1 >= 0) if way > 0 else False, ends=.12, both=way < 0)
        y += tube
    for s in (-1, 1): # down the arm
        a, b, c_ = (J[x]*[s, 1, 1] for x in ('UPPER_L', 'ELBOW_L', 'WRIST_L')); lu, lw = np.linalg.norm(b-a), np.linalg.norm(c_-b); long = lu+lw
        def girdle(d, n=60):
            f = lambda e: np.where(e < lu, 1, 0)*(a+(b-a)*e/lu)+np.where(e < lu, 0, 1)*(b+(c_-b)*(e-lu)/lw); at = np.mean([f(d+e) for e in (-30*k, 0, 30*k)], 0); ax = f(d+40*k)-f(d-40*k); ax /= np.linalg.norm(ax); x = np.cross([0, 0, 1.], ax); x /= np.linalg.norm(x); v = np.cross(ax, x); q = np.linspace(0, 2*np.pi, n); return t.on(at+(x*np.cos(q)[:, None]+v*np.sin(q)[:, None])*74*k)[0]
        d = .13*lu; whole = t.mesh, t.f; t.f = t.f[(sleeve(F, c) > -3*k) & (c[:, 0]*s > 0)]; t.mesh = trimesh.Trimesh(t.top, t.f, process=False)
        while d+tube*.9 < lu+.80*lw: lay([girdle(d+tube*.9*e) for e in w], s < 0); d += tube*.9
        t.mesh, t.f = whole
def scarf(t, wool, stripe, over=0.):
    """A thick knitted scarf, wound once round the neck, its two ends hanging down the front."""
    J, k = t.form.J, t.form.k; n = 145; a, d = neck_ring(t.form, J['NECK'][1]-4*k, 0, n, 9*k); q = np.linspace(0, 2*np.pi, 19); turn = np.linspace(0, 2*np.pi, n); rows = []
    for w in q: # one fat roll, slack in front, its folds running round with it
        fat = 1+.10*np.sin(turn*3+1.1)+.05*np.sin(turn*7+w*2); rows.append(a+d*((21+16*np.cos(w)+6*(1-np.sin(w))*.5+9*ss(.1, 1, np.cos(turn)))*fat*k+1.3*k*np.sin(w*5+turn*2))[:, None]+np.array([0, 1., 0])*((24*np.sin(w)*fat-19*ss(.1, 1, np.cos(turn))+4*np.sin(turn))*k)[:, None])
    g = np.array(rows); uv = np.zeros(g.shape); uv[..., 0] = np.linspace(0, 420*k, n); uv[..., 1] = (q*19*k)[:, None]; uv[..., 2] = 1.; t.patch(g, uv, wool, stand='body')
    for x0, y1, lift, lean in ((2, -176, 3.4+over, 30), (-20, -236, 9.5+over, -26)): # the upper end crosses the lower one
        y = np.linspace(J['NECK'][1]-22*k, J['NECK'][1]+y1*k, 34); wave = 3*k*np.sin(np.linspace(0, 5, 34))+lean*k*np.linspace(0, 1, 34)**1.2; a_, b_ = (t.front(np.stack([(x0+e)*k+wave, y, np.full(34, 200*k)], 1), 1)[0] for e in (0, 48)); a_, b_ = eased(a_, 8), eased(b_, 8); t.strip(a_, b_, lift*k, wool, rib=1.)
        for f in (.80, .90): i = int(f*33); t.strip(a_[i-1:i+1], b_[i-1:i+1], (lift+.7)*k, stripe)
        for u in np.linspace(.04, .96, 12): p, m = t.on(a_[-1]+(b_[-1]-a_[-1])*u, lift*k); t.tube(np.array([p[0]+[0, 2*k, 0], p[0]+[.6*k*np.sin(u*40), -9*k, 0], p[0]+[1.6*k*np.sin(u*40), -20*k, 1.5*k]]), [1.7*k, 1.5*k, .9*k], wool, 5)
def jacket(form, quilt=False, uniform=False, wound=False, bands=False, reach=.925):
    """A jacket zipped to the chin. `quilt`: down in tubes, a high collar, ribbed cuffs. `wound`: with a scarf over it. `uniform`: a turned-down collar,
    epaulettes, two buttoned pockets, a badge, a patch on each arm. `bands`: a work jacket's reflecting bands."""
    J, k = form.J, form.k; hem = J['HIPS'][1]-(58 if quilt else 34)*k; top = J['UPPER_L'][1]; tube = 56*k; puff = 11*k if quilt else 0
    round_ = lambda x: np.abs(np.sin(np.pi*x/tube))**.62-.55
    def ease(p):
        s, e, _, run = arm(form, p); on = ss(-.05, .35, s); y = p[:, 1]; near = ss(top+34*k, top-6*k, y) # the shoulders stay smooth
        return ((13+(5 if quilt else 0))*k+3*k*ss(J['CHEST'][1]+20*k, J['SPINE'][1], y)+puff*round_(y-hem)*near)*(1-on)+on*((15+(4 if quilt else 0))*k-5*k*ss(.55, .92, e)+puff*.8*round_(run)*ss(.12, .3, s)*ss(.93, .80, e))
    v, f = cut(form, bounds(form, hem-40*k, J['NECK'][1]+90*k), ease, 17*k, [lambda p: p[:, 1]-hem, neckline(form, 62*k, 62*k, nape(form)+15*k, J['CHEST'][1]+40*k), cuff(form, reach)], 10*k, fall=(J['CHEST'][1], .06))
    pins = lambda p: np.maximum(.22*ss(top-50*k, top+34*k, p[:, 1])*ss(125*k, 70*k, np.abs(p[:, 0])), .26*ss(hem+34*k, hem+4*k, p[:, 1])*(sleeve(form, p) < 0)+.45*ss(.78, .90, arm(form, p)[1])*(sleeve(form, p) > 0))
    slack = lambda p: (np.where(sleeve(form, p) > 0, .03+.03*ss(-.1, .35, arm(form, p)[1]), .014), np.where(sleeve(form, p) > 0, .004, .0))
    def trims(t):
        self_ = ink(t, CLOTH, 'jersey', .74, 1.05); rib = ink(t, CLOTH, 'jersey', .88, .66); dark = ink(t, CLOTH, 'jersey', .9, .52); metal = t.paint([.60, .60, .62], 10, .34); trim_ = ink(t, TRIM, 10, .30); patch_ = ink(t, SECOND, 'jersey', .8); armholes(t, dark)
        across = lambda x0, x1, y, m=24: t.front(np.stack([np.linspace(x0, x1, m), np.full(m, y), np.full(m, 200*k)], 1), 1)[0]
        for l in t.rims: # ribbed hem and cuffs
            c = eased(spaced(np.concatenate([l, l[:1]]), 5*k)); c[-1] = c[0]
            if l[:, 1].mean() > J['CHEST'][1]+30*k and np.abs(l[:, 0].mean()) < 40*k: continue
            inner = t.inset(c, 32*k); inner[-1] = inner[0]; t.strip(c-t.on(c)[1]*.3*k, inner, 1.5*k, rib, rib=1.1, flip=True)
        y = np.linspace(hem+2*k, J['NECK'][1]-28*k, 70); mid = lambda x: eased(t.front(np.stack([np.full(70, x*k), y, np.full(70, 200*k)], 1), 1)[0], 6) # the zip between its two flaps
        for x in (-1, 1): t.strip(mid(x*3.2), mid(x*13), 1.3*k, self_, flip=x > 0); t.stitches(mid(x*10.5), dark, up=1.6*k)
        t.tube(t.on(mid(0), .9*k)[0], 1.9*k, metal, 6); q, m = t.on(mid(0)[-6:-5], 2.6*k); t.block(q[0]-[0, 9*k, 0], m[0], np.array([0, 1., 0]), 3*k, 8*k, 1.6*k, metal)
        for s in (-1, 1): # side seams, and a slanting pocket each side
            h = np.linspace(top-76*k, hem+34*k, 40); t.seam(eased(t.side(h, J['UPPER_L'][2], s)), dark, .8*k, -.1)
            u = np.linspace(0, 1, 20); a_, b_ = (t.front(np.stack([s*(62+26*u+e)*k, hem+(128-84*u)*k, np.full(20, 200*k)], 1), 1)[0] for e in (0, 8)); t.strip(a_, b_, 1.6*k, self_, flip=s < 0); t.seam(a_, dark, .9*k, .2)
        if quilt: quilted(t, hem, tube*.72, self_)
        if not uniform and not wound: stand_ring(t, form, J['NECK'][1]-30*k, J['NECK'][1]+30*k, 11*k, self_, tilt=9*k, lean=4*k, thick=5)
        if wound: scarf(t, ink(t, SECOND, 'knit', .86), t.paint([.93, .90, .82], 'knit', .85), 8.5 if quilt else 0.)
        if uniform:
            rim = max((l for l in t.rims if l[:, 1].mean() > J['CHEST'][1]+30*k and np.abs(l[:, 0].mean()) < 40*k), key=len); rim = np.roll(rim, -int(np.argmax(rim[:, 2]-.2*np.abs(rim[:, 0]))), 0); rim = spaced(np.concatenate([rim, rim[:1]]), 3*k); stand_ring(t, form, J['NECK'][1]-26*k, J['NECK'][1]+10*k, 5*k, dark, tilt=9*k, thick=3); collar(t, rim[4:-4], self_, self_, dark, 24*k, 36*k, 52*k)
            for s in (-1, 1):
                x = np.linspace(66*k, J['UPPER_L'][0]+2*k, 16); a_, b_ = (t.on(np.stack([s*x, np.full(16, top+40*k), np.full(16, J['UPPER_L'][2]+e*k)], 1))[0] for e in (15, -15)); t.strip(a_, b_, 2.4*k, patch_, flip=s > 0); p, m = t.on((a_[1]+b_[1])/2, 2.6*k); t.dome(p[0], m[0], 5*k, 3*k, trim_, 18, 4) # epaulettes
                x0, x1 = s*44*k, s*106*k; pocket(t, x0, x1, top-70*k, top-136*k, self_, dark, point=6*k, hem=0, rise=2.); t.strip(across(x0-s*2*k, x1+s*2*k, top-64*k), across(x0-s*2*k, x1+s*2*k, top-86*k), 3.6*k, self_, flip=s > 0); p, m = t.front(np.array([[s*75*k, top-80*k, 200*k]]), 1); t.dome(p[0]+m[0]*4*k, m[0], 4.6*k, 2.6*k, trim_, 16, 4)
                A, B = J['UPPER_L']*[s, 1, 1], J['ELBOW_L']*[s, 1, 1]; p, m = t.on(A+(B-A)*.34+np.array([s*70*k, 40*k, 4*k]), .6*k); up = A-B; t.block(p[0], m[0], up, 17*k, 20*k, 1.6*k, patch_); t.block(p[0]+m[0]*1.2*k, m[0], up, 12*k, 14.5*k, 1.2*k, trim_)
            p, m = t.front(np.array([[78*k, top-42*k, 200*k]]), 1); t.block(p[0], m[0], np.array([0, 1., 0]), 11*k, 14*k, 3.4*k, trim_); t.dome(p[0]+m[0]*3.2*k, m[0], 6*k, 2.6*k, trim_, 20, 5) # a badge, a name over the other pocket
            t.strip(across(-106*k, -48*k, top-36*k), across(-106*k, -48*k, top-49*k), 1.4*k, patch_)
        if bands:
            glow = t.paint([.80, .82, .80], 'cloth', .42); c = t.top[t.f].mean(1); whole = t.mesh; t.mesh = trimesh.Trimesh(t.top, t.f[sleeve(form, c) < 2*k], process=False) # the bands go round the body, not out along the arms
            bands_ = [ring(t, y0, 0, 26*k, 150) for y0 in (top-112*k, J['SPINE'][1]-24*k)]; t.mesh = whole
            for lo, hi in bands_: t.strip(lo, hi, 1.2*k, glow)
            for s in (-1, 1):
                for way in (1, -1): h = np.linspace(top-88*k, top+30*k, 24); a_, b_ = (t.front(np.stack([np.full(24, s*x*k), h, np.full(24, 200*k*way)], 1), way)[0] for x in (62, 84)); t.strip(a_, b_, 1.2*k, glow, flip=(s > 0) == (way > 0))
                A, B = J['UPPER_L']*[s, 1, 1], J['ELBOW_L']*[s, 1, 1]
                c1, _, _ = cloth_ring(t, s, .42, 60*k, 56); c2, _, _ = cloth_ring(t, s, .30, 60*k, 56); t.strip(c1, c2, 1.2*k, glow, flip=s < 0)
    return garment(form, 'jacket', v, f, slack, (6., 5. if quilt else 3.4, 1.1, .5, .74 if quilt else .6), pins, dyed(CLOTH, 'jersey', .70 if quilt else .82), pieces=cloth_pieces, rim=1.6, lining=60, trims=trims)

BLACK = [.035, .030, .036]
# What is always hidden under something else: (inner, what covers it, how far from that one's edge it may still be seen).
neck_only = lambda form: (lambda p: (p[:, 1] > form.J['CHEST'][1]+5*form.k) & (np.abs(p[:, 0]) < 112*form.k))
collar_only = lambda form: (lambda p: neck_only(form)(p) & (np.hypot(p[:, 0], p[:, 2]-form.J['NECK'][2]) < 82*form.k)) # zipped to the chin: the shoulders under it never show
def bare_arms(form, legs_only=False):
    J, k = form.J, form.k; foot = J['FOOT_L']
    chest = lambda p: (p[:, 1] > J['CHEST'][1]-30*k) & (np.abs(p[:, 0]) < J['UPPER_L'][0]+10*k)
    arms = lambda p: (arm(form, p)[0] < .62) & (np.abs(p[:, 0]) > J['UPPER_L'][0]-20*k) & (p[:, 1] > J['HIPS'][1])
    hip, knee = J['THIGH_L'], J['KNEE_L']; line = lambda p, i: np.interp(p[:, 1], [foot[1], knee[1], hip[1]], [foot[i], knee[i], hip[i]])
    legs = lambda p: (p[:, 1] < J['HIPS'][1]-60*k) & (np.hypot(np.abs(p[:, 0])-line(p, 0), p[:, 2]-line(p, 2)) < np.where(p[:, 1] > foot[1]+40*k, 118*k, 400*k)) & (p[:, 1] > foot[1]-52*k) & (p[:, 2]-foot[2] < 98*k) # what a court shoe leaves open
    if legs_only: neck = neck_only(form); return lambda p: neck(p) | legs(p)
    return lambda p: chest(p) | arms(p) | legs(p)
def shown(form, on):
    """The skin that a costume leaves bare, twice as fine as the body the cloth hangs on; `part` is 1 on the legs, where there are stockings."""
    v, f, w, _ = form.dense; f = f[on(v)[f].all(1)]; at = np.unique(f); id_ = np.zeros(len(v), int); id_[at] = np.arange(len(at)); b, bw = top(w[at])
    return {'bare/x': v[at], 'bare/tri': id_[f], 'bare/bone': b, 'bare/weight': bw, 'bare/part': (v[at][:, 1] < form.J['HIPS'][1]).astype(np.int32)}
COSTUMES = {
    'june-tweed': (lambda F: tweed_skirt(F) | with_tie(lambda: shirt(F), blouse_bow(F), SECOND) | coat(F, weave=CHECK, kind='velvet', square=False), [('shirt', ('skirt', 'coat'), 40), ('skirt', ('coat',), 60)], lambda F: bare_arms(F, True)),
    **{f'{who}-{name}': (lambda F, how=how, brk=.4 if who == 'ada' else .5: trousers(F, break_=brk) | jacket(F, **how), [('trousers', ('jacket',), 50)], collar_only if name == 'parka' and not how.get('wound') else neck_only) for who, name, how in (
        ('june', 'parka', dict(quilt=True, wound=True)), ('felix', 'parka', dict(wound=True)), ('ada', 'parka', dict(quilt=True)), ('okafor', 'uniform', dict(uniform=True)), ('june', 'uniform', dict(uniform=True)), ('felix', 'hivis', dict(bands=True)), ('okafor', 'parka', dict(quilt=True)))},
    'felix-rollneck': (lambda F: trousers(F) | rollneck(F), [('trousers', ('jumper',), 50)], neck_only),
    'june-gown': (gown, [], neck_only),
    'june-cocktail': (cocktail, [], bare_arms),
    'june-flapper': (flapper, [], bare_arms),
    'felix-tails': (lambda F: trousers(F, stripe=BLACK) | with_tie(lambda: shirt(F, wing=True, studs=[.80, .62, .30]), bow_tie(F, big=1.05), TRIM) | waistcoat(F, watch=False) | coat(F, tails=True, silk=True, flower=True, square=False), [('trousers', ('waistcoat',), 50), ('shirt', ('waistcoat', 'coat'), 40), ('waistcoat', ('coat',), 80)], neck_only),
    'felix-suit': (lambda F: trousers(F) | with_tie(lambda: shirt(F), bow_tie(F), TRIM) | waistcoat(F, silk=False, watch=False) | coat(F, weave=TWEED, kind='velvet'), [('trousers', ('waistcoat',), 50), ('shirt', ('waistcoat', 'coat'), 40), ('waistcoat', ('coat',), 80)], neck_only),
    'okafor-suit': (lambda F: trousers(F) | with_tie(lambda: shirt(F), bow_tie(F), TRIM) | waistcoat(F, silk=False, watch=False) | coat(F, weave=TWEED, kind='velvet'), [('trousers', ('waistcoat',), 50), ('shirt', ('waistcoat', 'coat'), 40), ('waistcoat', ('coat',), 80)], neck_only),
    'okafor-tuxedo': (lambda F: trousers(F, stripe=BLACK) | with_tie(lambda: shirt(F, studs=[.05, .045, .05]), bow_tie(F), BLACK) | waistcoat(F, watch=False, weave=SILK) | coat(F, silk=True), [('trousers', ('waistcoat',), 50), ('shirt', ('waistcoat', 'coat'), 40), ('waistcoat', ('coat',), 80)], neck_only),
    'okafor-labcoat': (lambda F: trousers(F) | with_tie(lambda: shirt(F), bow_tie(F), TRIM) | waistcoat(F, silk=False, watch=False) | coat(F, long=True, square=False), [('trousers', ('waistcoat',), 50), ('shirt', ('waistcoat', 'coat'), 40), ('waistcoat', ('coat',), 80)], neck_only),
    'ada-middy': (lambda F: trousers(F, break_=.6, leg=(46, 51, 60, 67), low=-26) | vest(F) | middy(F), [('trousers', ('blouse',), 40), ('vest', ('blouse',), 40)], neck_only),
    'ada-crew': (lambda F: jeans(F, 'jeans', 0x283353) | tee(F, 'tee', 0xacc4ba, (84, 86, 66)) | overshirt(F, 'coat', 0x2f6f73, reach=.62), [('jeans', ('tee', 'coat'), 55), ('tee', ('coat',), 70)], neck_only),
}
if __name__ == '__main__':
    g = gnm(); rigs = json.load(open(ROOT/'out/figure/rigs.json'))
    for look in (sys.argv[1:] or COSTUMES):
        role = look.split('-')[0]; make, hidden, bare = COSTUMES[look]
        print(look); r = fit(role, rigs, g); F = Form(role, r)
        v, f, w = F.skin; b, bw = top(w)
        out = {'body/skin': v, 'body/tri': f, 'body/bone': b, 'body/weight': bw, 'body/joints': np.stack([r['joints'][x] for x in BONES]),
               'body/axes': np.concatenate([r['axes'][x] for x in BONES]), 'body/rest': np.stack([r['rest'][x] for x in BONES])}
        out |= make(F)
        out['layers'] = np.frombuffer(','.join(dict.fromkeys(n.split('/')[0] for n in out if n.split('/')[0] not in ('body', 'bare'))).encode(), np.uint8)
        for inner, outers, margin in hidden: tuck(out, inner, outers, margin, F)
        out |= shown(F, bare(F))
        write(ROOT/os.environ.get('JF_CAST', 'out/figure/cast')/f'{look}.fig', out)
