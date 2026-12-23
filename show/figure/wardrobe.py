#!/usr/bin/env python3
"""Who wears what: every garment's shell, cut lines, cloth and trimmings. Run it to cut them all.

    show/figure/cut.sh [june felix okafor ada]
"""
from tailor import *

# ------------------------------------------------------------ cut lines
def neckline(form, wide, front, back, above):
    """An oval round the neck: `front` and `back` are how far it reaches over the chest and the nape."""
    J = form.J; z0 = J['NECK'][2]
    def cut(p):
        z = p[:, 2]-z0; az = np.where(z > 0, front, back)
        r = np.hypot(p[:, 0]/wide, z/az)
        # Nothing climbs the neck past the collar bone's own height.
        return np.minimum(np.where(p[:, 1] > above, (r-1)*60, 60), J['NECK'][1]+14*form.k-p[:, 1])
    return cut
def opening(form, low, high, y0, y1):
    """The two front edges of something worn open, spreading from `low` to `high` (half widths) between two heights."""
    return lambda p: np.where(p[:, 2] > form.J['NECK'][2], np.abs(p[:, 0])-(low+(high-low)*ss(y0, y1, p[:, 1])), 60)
def cuff(form, at): return lambda p: np.where(sleeve(form, p) > 0, (at-arm(form, p)[1])*200, 60)
def cut(form, box, ease, blur, cuts, edge, cell=7, fall=None, tube=None):
    v, f = shell(form, box[0], box[1], ease, blur, cell, fall, tube)
    for c in cuts: v, f = clip(v, f, c(v))
    return even(v, f, edge)
def bounds(form, low, high):
    x = form.J['WRIST_L'][0]+60*form.k
    return [-x, low, -240*form.k], [x, high, 260*form.k]

# ------------------------------------------------------------ trimmings shared by several garments
def armholes(t, thread, stitch=None, gap=5):
    """The seam where a sleeve is set in, front and back."""
    F = t.form; J, k = F.J, F.k
    for s in (-1, 1):
        for front in (1, -1):
            y = np.linspace(J['UPPER_L'][1]+34*k, J['UPPER_L'][1]-44*k, 40)
            x = J['UPPER_L'][0]+6*k-(J['UPPER_L'][1]+30*k-y)*.30
            line = eased(t.on(np.stack([s*x, y, J['UPPER_L'][2]+front*np.interp(np.arange(40), [0, 14, 39], [4, 60, 62])*k], 1))[0])
            t.seam(line, thread, .8*k, -.1)
            if stitch is not None: t.stitches(eased(t.on(line-np.array([s*gap*k, 0, 0]))[0]), stitch)
def cloth_ring(t, side, along, radius, n=48):
    """A line round the forearm, on the sleeve. `along` runs from 0 at the elbow to 1 at the wrist."""
    J = t.form.J; m = np.array([side, 1, 1.]); a, b = J['ELBOW_L']*m, J['WRIST_L']*m; w = (b-a)/np.linalg.norm(b-a)
    x = np.cross([0, 0, 1.], w); x /= np.linalg.norm(x); y = np.cross(w, x); q = np.linspace(0, 2*np.pi, n)
    c = a+(b-a)*along; d = x*np.cos(q)[:, None]+y*np.sin(q)[:, None]
    return t.on(c+d*radius)[0], d, w
def rolled(t, side, reach, ink, deep=30, turns=2, thread=None):
    """A sleeve turned back on itself: thick, a little uneven, standing off the arm."""
    F = t.form; J, k = F.J, F.k; long = np.linalg.norm(J['WRIST_L']-J['ELBOW_L']); n = 56
    a = np.linspace(0, 2*np.pi, n)
    edge, d, w = cloth_ring(t, side, reach-3*k/long, 60*k, n)
    top, d2, _ = cloth_ring(t, side, reach-(deep*k)/long, 70*k, n)
    for turn in range(turns):
        dep = 1-.28*turn; up = (2.4+2.1*turn)*k
        wob = 1.2*k*np.sin(2*a+turn*2.1)+.8*k*np.sin(5*a+turn)
        rows = []
        # in under the lower edge, round it, up the outside, over the top edge and back to the cloth
        for u, h in ((.10, -1.5), (-.02, .2), (-.05, 1.), (.02, 1.25), (.2, 1.12), (.5, 1.), (.8, 1.05), (.96, 1.), (1., .55), (.98, -.4)):
            p = edge+(top-edge)*(u*dep+turn*.06)
            rows.append(p+d*(up*h+wob*(.35 if h > 0 else 0))[:, None]-w*(wob*u)[:, None])
        g = np.array(rows); run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(edge, axis=0), axis=1))]
        uv = np.zeros(g.shape); uv[..., 0] = run[None]; uv[..., 1] = np.linspace(0, deep*k, len(rows))[:, None]
        t.patch(g, uv, ink, flip=side < 0, stand=True)
        if thread is not None and turn == turns-1:
            line = edge+(top-edge)*(.80*dep+turn*.06)+d*(up*1.06+wob*.35)[:, None]
            t.stitches(line, thread, stand=True, up=0)
def button(t, at, ink, dark, r=5.0):
    q, n = t.on(at); q, n = q[0], n[0]; k = t.form.k
    t.dome(q+n*1.6*k, n, r*k, 1.7*k, ink)
    x = np.cross([0, 1., 0], n); x /= np.linalg.norm(x); y = np.cross(n, x)
    for i in (-1, 1):
        for j in (-1, 1): t.dome(q+n*3.0*k+(x*i+y*j)*1.35*k, n, .62*k, .5*k, dark, 8, 2)
def pocket(t, x0, x1, top, low, ink, thread, point=0, hem=11, rise=1.5, rib=0, z=1):
    """A patch pocket between x0 and x1, from `top` down to `low`, ending in a point."""
    k = t.form.k; u = np.linspace(0, 1, 15); v = np.linspace(0, 1, 17); g = np.zeros((17, 15, 3))
    bottom = low-point*(1-np.abs(2*u-1))
    for j, b in enumerate(v): g[j] = np.stack([x0+(x1-x0)*u, top+(bottom-top)*b, np.full(15, 200.*k*z)], 1)
    # Come at it from straight ahead, so the pocket keeps its shape on a round chest.
    q, n = t.front(g.reshape(-1, 3), z); h = np.full((17, 15), rise*k); h[0] = rise*1.5*k; h[:, 0] = h[:, -1] = h[-1] = -.4*k
    uv = np.zeros(g.shape); uv[..., 0] = g[..., 0]; uv[..., 1] = g[..., 1]
    t.patch((q+n*h.ravel()[:, None]).reshape(g.shape), uv, ink, flip=(x1 > x0) == (z > 0))
    o = lambda a, b: t.front(np.stack([x0+(x1-x0)*a, top+(low-point*(1-np.abs(2*a-1))-top)*b, np.full(len(a), 200.*k*z)], 1), z)[0]
    e = 3.2*k/abs(x1-x0); f = 3.2*k/abs(top-low)
    if thread is not None:
        path = np.concatenate([o(np.full(9, e), np.linspace(.02, 1-f, 9)), o(np.linspace(e, .5, 8), np.full(8, 1-f)), o(np.linspace(.5, 1-e, 8), np.full(8, 1-f)), o(np.full(9, 1-e), np.linspace(1-f, .02, 9))])
        t.stitches(path, thread, up=rise*k+.25)
    if rib:
        a, b = o(u, np.zeros(15)), o(u, np.full(15, hem*k/abs(top-low))); t.strip(a, b, rise*2*k, ink, rib=1., flip=(x1 > x0) != (z > 0))
    elif thread is not None: t.stitches(o(u, np.full(15, hem*k/abs(top-low))), thread, up=rise*k+.25)

# ------------------------------------------------------------ the clothes
def tee(form, name, colour, neck, hem=None, neckband=15, sleeve_end=.42):
    J, k = form.J, form.k; hem = hem or J['HIPS'][1]-34*k
    def ease(p):
        s, e, _, _ = arm(form, p)
        return 5+4*ss(J['CHEST'][1]+40, J['SPINE'][1], p[:, 1])+2*ss(.1, .4, s)
    line = neckline(form, *[a*k for a in neck], J['CHEST'][1]+20*k)
    v, f = cut(form, bounds(form, hem-30, J['NECK'][1]+90*k), ease, 15*k, [
        lambda p: p[:, 1]-hem, line, lambda p: np.where(sleeve(form, p) > 0, (sleeve_end-arm(form, p)[0])*200, 60)], 11*k, fall=(J['CHEST'][1], .16))
    pins = lambda p: .20*ss(J['UPPER_L'][1]-50*k, J['UPPER_L'][1]+34*k, p[:, 1])*ss(125*k, 70*k, np.abs(p[:, 0]))
    def trims(t):
        ink = t.paint(np.array(hexed(colour))*.94, 'jersey', .78); thread = t.paint(np.array(hexed(colour))*.72, 'jersey', .8)
        for loop in t.rims:
            for r in runs(loop, (loop[:, 1] > J['CHEST'][1]+20*k) & (np.abs(loop[:, 0]) < 98*k)):
                if len(r) != len(loop) or len(r) < 12: continue
                r = eased(spaced(np.concatenate([r, r[:1]]), 5*k)); r[-1] = r[0]
                inner = r-t.on(r)[1]*.4; outer = t.inset(r, neckband*k); outer[-1] = outer[0]
                t.strip(inner, outer, 1.5*k, ink, rib=1., flip=True); t.seam(outer, thread, .55*k, .1)
            if loop[:, 1].max() < hem+20*k:
                for d in (9, 11.5): l = t.inset(spaced(np.concatenate([loop, loop[:1]]), 8*k), d*k); t.stitches(l, thread, pitch=4)
    return garment(form, name, v, f, lambda p: (np.full(len(p), .02), np.zeros(len(p))), (2.4, .5, 1, .5, .4), pins, [*hexed(colour), KIND['jersey'], .78],
                   pieces=cloth_pieces, rim=1.1, trims=trims)

def jeans(form, name, colour, turnup=True, thread=None, kind='denim'):
    J, k = form.J, form.k; waist = J['HIPS'][1]+66*k; ankle = J['FOOT_L'][1]-2*k; knee = J['KNEE_L'][1]
    def ease(p):
        y = p[:, 1]
        return 4*k+9*k*ss(J['HIPS'][1]+20*k, J['HIPS'][1]-120*k, y)
    v, f = cut(form, ([-260*k, ankle-30, -220*k], [260*k, waist+40, 240*k]), ease, 10*k, [lambda p: p[:, 1]-ankle, lambda p: waist-p[:, 1]], 12.5*k, tube=([ankle, knee, J['THIGH_L'][1]-150*k], [43*k, 47*k, 57*k]))
    pins = lambda p: .5*ss(waist-26*k, waist-4*k, p[:, 1])
    def slack(p):
        y = p[:, 1]; return .03+.05*ss(knee+90*k, knee, y)*ss(knee-110*k, knee-20*k, y)+.13*ss(ankle+160*k, ankle+30*k, y), np.zeros(len(p))
    def trims(t):
        base = np.array(hexed(colour)); ink = t.paint(base*1.02, kind, .76); pale = t.paint(np.minimum(1, base*1.55+.05), 'denim', .8)
        gold = t.paint(thread if thread is not None else base*2.1+np.array([.10, .07, .03]), 'cloth', .7); seam = t.paint(base*.62, 'denim', .85); metal = t.paint([.55, .42, .26], 21, .4)
        for loop in t.rims:
            c = spaced(np.concatenate([loop, loop[:1]]), 7*k)
            if loop[:, 1].mean() > J['HIPS'][1]:
                low = t.inset(c, 24*k); t.strip(c, low, 1.6*k, ink, flip=True); t.stitches(t.inset(c, 4*k), gold, up=1.7*k); t.stitches(t.inset(c, 20*k), gold, up=1.7*k)
                f0 = low[np.argmax(low[:, 2]-np.abs(low[:, 0])*2)]
                button(t, f0+np.array([0, 12*k, 6*k]), metal, metal, 6)
            elif turnup:
                up = t.inset(c, 24*k); t.strip(c-t.on(c)[1]*1.*k, up, 3.4*k, pale, flip=True); t.stitches(t.inset(c, 5*k), gold, up=3.5*k)
            else: t.stitches(t.inset(c, 8*k), gold)
        for s in (-1, 1): # side seams, inseams, and pockets
            y = np.linspace(waist-24*k, ankle+(26 if turnup else 4)*k, 70); mid = np.interp(y, [ankle, knee, J['HIPS'][1]], [J['FOOT_L'][0], J['KNEE_L'][0], J['THIGH_L'][0]])
            z = np.interp(y, [ankle, knee, J['HIPS'][1]], [J['FOOT_L'][2], J['KNEE_L'][2], J['HIPS'][2]])
            side = eased(t.on(np.stack([s*(mid+150*k), y, z], 1))[0]); t.seam(side, seam, 1.*k, -.1); t.stitches(eased(t.on(side+np.array([-s*2.*k, 0, 4*k]))[0]), gold)
            y2 = y[y < J['THIGH_L'][1]-95*k]; mid = np.interp(y2, [ankle, knee, J['HIPS'][1]], [J['FOOT_L'][0], J['KNEE_L'][0], J['THIGH_L'][0]]); z = np.interp(y2, [ankle, knee, J['HIPS'][1]], [J['FOOT_L'][2], J['KNEE_L'][2], J['HIPS'][2]])
            t.seam(eased(t.on(np.stack([s*np.maximum(3*k, mid-60*k), y2, z], 1))[0]), seam, .8*k, -.1)
            a = np.linspace(0, 1, 20); w = J['THIGH_L'][0]
            curve = np.stack([s*(w-16*k+(66*k)*a**.8), waist-25*k-58*k*a**2.2, np.full(20, 200*k)], 1); q = t.front(curve, 1)[0]
            t.seam(q, seam, 1.*k, .1); t.stitches(t.inset(q, 4*k), gold)
            pocket(t, s*22*k, s*(22+60)*k, waist-44*k, waist-104*k, ink, gold, point=12*k, z=-1)
        a = np.linspace(0, 1, 24); fly = np.stack([(20*k)*np.cos(np.clip(a*1.6-.6, 0, 1)*np.pi/2), waist-26*k-74*k*a, np.full(24, 200*k)], 1); t.stitches(t.front(fly, 1)[0], gold)
        t.seam(t.front(np.stack([np.zeros(16), np.linspace(waist-24*k, waist-112*k, 16), np.full(16, 200*k)], 1), 1)[0], seam, .9*k, 0)
    return garment(form, name, v, f, slack, (2.4, 1.6, 1, .5, .5), pins, [*hexed(colour), KIND[kind], .76], pieces=leg_pieces, rim=1.4, lining=40, trims=trims)

def overshirt(form, name, colour, reach=.42):
    """A denim shirt worn open: collar, placket, buttons, pocket, yoke, sleeves rolled above the middle of the forearm."""
    J, k = form.J, form.k; hem = J['HIPS'][1]-50*k; bot = lambda x: hem+34*k*np.clip(np.abs(x)/(165*k), 0, 1.25)**2.6
    def ease(p):
        s, e, _, _ = arm(form, p); on = ss(-.05, .35, s)
        body = 10*k+6*k*ss(J['CHEST'][1]+60*k, J['SPINE'][1]+20*k, p[:, 1])
        return body*(1-on)+on*(15*k+4*k*ss(.4, 1, s)-5*k*ss(reach-.24, reach-.08, e))
    nk = neckline(form, 74*k, 80*k, 56*k, J['CHEST'][1]+30*k)
    v, f = cut(form, bounds(form, hem-40, J['NECK'][1]+90*k), ease, 17*k, [
        lambda p: p[:, 1]-bot(p[:, 0]), nk, cuff(form, reach),
        lambda p: np.where(p[:, 2] > 0, np.abs(p[:, 0])-(27*k+.095*(J['UPPER_L'][1]-p[:, 1])), 60)], 9.2*k, fall=(J['CHEST'][1]+20*k, .04))
    pins = lambda p: .22*ss(110*k, 78*k, np.abs(p[:, 0]))*ss(J['UPPER_L'][1]-30*k, J['UPPER_L'][1]+34*k, p[:, 1])+.45*ss(reach-.15, reach-.08, arm(form, p)[1])*(sleeve(form, p) > 0)
    def slack(p):
        s, e, _, _ = arm(form, p); on = sleeve(form, p) > 0
        return np.where(on, .05+.05*ss(.55, 1, s)*ss(reach, reach-.2, e), .012), np.where(on, 0, .015)
    def trims(t):
        base = np.array(hexed(colour)); ink = t.paint(base, 'denim', .78); under = t.paint(np.minimum(1, base*1.18+.03), 'denim', .8); thread = t.paint(np.minimum(1, base*1.5+.10), 'cloth', .7)
        seam = t.paint(base*.66, 'denim', .85); horn = t.paint([.20, .10, .055], 0, .38); dark = t.paint([.05, .03, .02], 0, .6)
        main = max(t.rims, key=len); neck = np.abs(nk(main)) < 7*k; neck &= main[:, 1] > J['CHEST'][1]+20*k
        ring = max(runs(main, neck), key=len); low = ~neck & (main[:, 1]-bot(main[:, 0]) < 7*k); edges = [r for r in runs(main, ~neck & ~low) if len(r) > 8]
        # hem
        for r in runs(main, low):
            if len(r) > 8:
                l = eased(spaced(r, 7*k)); t.stitches(t.inset(l, 5*k), thread); t.stitches(t.inset(l, 11*k), thread)
        # placket, buttons and buttonholes down the two front edges
        for r in edges:
            r = spaced(r if r[0][1] > r[-1][1] else r[::-1], 6*k); r = eased(r, 10); s = np.sign(r[:, 0].mean())
            wide = t.inset(r, 25*k); t.strip(r, wide, 1.7*k, ink, flip=s > 0)
            for d in (4, 21): t.stitches(t.inset(r, d*k)[9:], thread, up=1.8*k) # from below the collar
            mid = t.inset(r, 12.5*k); run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(mid, axis=0), axis=1))]
            for at in np.arange(66*k, run[-1]-20*k, 62*k):
                p = np.array([np.interp(at, run, mid[:, i]) for i in range(3)])
                if s < 0: button(t, p, horn, dark, 5.2)
                else: q = np.stack([p+np.array([0, a, 0]) for a in np.linspace(-6.5*k, 6.5*k, 6)]); t.stitches(q, thread, pitch=1.6, long=.8, r=.8*k, up=1.8*k)
        armholes(t, seam, thread)
        # yoke, shoulder seam and the seam down each side
        for s in (-1, 1):
            x = np.linspace(34*k, J['UPPER_L'][0]-16*k, 24); y = J['UPPER_L'][1]-16*k-4*k*np.sin(np.linspace(0, np.pi, 24))
            l = t.front(np.stack([s*x, y, np.full(24, 200*k)], 1), 1)[0]; t.seam(l, seam, .8*k, -.1); t.stitches(t.on(l+[0, -4*k, 0])[0], thread)
            y = np.linspace(J['UPPER_L'][1]-74*k, bot(np.array([165*k]))[0]+3*k, 40); t.seam(eased(t.side(y, J['UPPER_L'][2], s)), seam, .8*k, -.1)
        x = np.linspace(-J['UPPER_L'][0]+18*k, J['UPPER_L'][0]-18*k, 50); l = t.front(np.stack([x, np.full(50, J['UPPER_L'][1]-44*k), np.full(50, -200*k)], 1), -1)[0]; t.seam(l, seam, .8*k, -.1); t.stitches(t.on(l+[0, -4*k, 0])[0], thread)
        pocket(t, 66*k, 126*k, J['UPPER_L'][1]-62*k, J['UPPER_L'][1]-128*k, ink, thread, point=10*k, hem=13)
        button(t, t.front(np.array([[96*k, J['UPPER_L'][1]-69*k, 200*k]]), 1)[0][0], horn, dark, 4.4)
        for s in (-1, 1): rolled(t, s, reach, under, 32, 2, thread)
        collar(t, ring, ink, under, thread, 25*k, 36*k, 58*k)
    return garment(form, name, v, f, slack, (7.5, 2., 1, .5, .56), pins, [*hexed(colour), KIND['denim'], .78], pieces=cloth_pieces, rim=1.4, trims=trims)

def collar(t, ring, ink, under, thread, stand, back, point, n=72):
    """A shirt collar: it stands up round the neck, folds, and falls to two points."""
    F = t.form; J, k = F.J, F.k; r = eased(spaced(ring if ring[0][0] > ring[-1][0] else ring[::-1], 3*k), 14)
    r = np.stack([np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r[:, i]) for i in range(3)], 1)
    u = np.linspace(-1, 1, n); e = np.abs(u)
    c = np.array([0, 0, J['NECK'][2]]); out = (r-c)*[1, 0, 1]; out /= np.linalg.norm(out, axis=1, keepdims=True)
    along = np.gradient(r, axis=0); along /= np.linalg.norm(along, axis=1, keepdims=True)
    st = stand*(1-.45*ss(.55, 1, e))                              # the stand is lower at the open front
    up = np.array([0, 1., 0])+0*r-out*.10+np.array([0, 0, .16]); up /= np.linalg.norm(up, axis=1, keepdims=True)
    leaf = (back+(point-back)*ss(.35, .93, e)**1.4)*(1-.16*ss(.92, 1, e)) # and the leaf is longer, its point a little rounded
    side = out*[1, 0, 0]; side /= np.maximum(1e-6, np.linalg.norm(side, axis=1, keepdims=True))
    tip = (side*7*k-along*np.sign(u)[:, None]*9*k)*ss(.74, 1, e)[:, None] # the points turn outward, away from the opening
    lean = 5*k*ss(.5, 1, e)
    def fall(w, over): # w: 0 at the fold, 1 at the edge
        p = r+up*(st*(1-w)**1.25)[:, None]+out*(3.5*k+lean+w*leaf*.80)[:, None]-np.array([0, 1., 0])*(w*w*leaf*.40)[:, None]+tip*w
        q, m = t.on(p); h = ((p-q)*m).sum(1); need = over-h
        return p+m*(np.maximum(0, need)*(1 if w > .12 else 0))[:, None]
    rows = [r+up*(st*a)[:, None]+out*(b*k) for a, b in ((-.1, -1.5), (.25, -.5), (.55, -.2), (.82, 0), (.97, .8), (1.03, 2.2))]
    m = 13
    outer = [fall(w, 4.6*k) for w in np.linspace(0, 1, m)]; inner = [fall(w, 2.2*k) for w in np.linspace(1, .15, 8)]
    for i, w in enumerate(np.linspace(0, 1, m)): outer[i] = outer[i]+up*(1.8*k*(1-w))
    g = np.array(rows+outer+inner)
    for _ in range(2): g[1:-1] = .5*g[1:-1]+.25*(g[:-2]+g[2:])
    uv = np.zeros(g.shape); uv[..., 0] = np.linspace(-1, 1, n)*200*k; uv[..., 1] = np.r_[0, np.cumsum(np.linalg.norm(np.diff(g, axis=0), axis=2).mean(1))][:, None]
    t.patch(g, uv, ink, stand=True, flip=True)
    for j in (0, -1): t.tube(eased(np.concatenate([g[:, j]]), 1), 1.5*k, ink, 6, stand=True)
    a = len(rows)+m-1; edge = g[a]; back2 = g[a-2]; d = back2-edge; d /= np.linalg.norm(d, axis=1, keepdims=True); nrm = np.cross(along, d); nrm *= np.sign((nrm*np.array([0, 1., .3])).sum(1, keepdims=True))
    t.stitches(eased(edge+d*4.5*k+nrm*1.1*k, 2)[2:-2], thread, stand=True, up=0)

def cardigan(form, name, colour, reach=.5, band=30, pockets=True, extra=None):
    """A long open cardigan in a thick knit: one ribbed band from hem to hem round the neck, ribbed cuffs and hem, patch pockets."""
    J, k = form.J, form.k; hem = J['HIPS'][1]-118*k
    def ease(p):
        s, e, _, _ = arm(form, p); on = ss(-.05, .35, s)
        body = 11*k+7*k*ss(J['CHEST'][1]+60*k, J['SPINE'][1]+20*k, p[:, 1])
        return body*(1-on)+on*(15*k+3*k*ss(.4, 1, s)-8*k*ss(reach-.22, reach-.06, e))
    nk = neckline(form, 68*k, 70*k, 48*k, J['UPPER_L'][1])
    v, f = cut(form, bounds(form, hem-40, J['NECK'][1]+90*k), ease, 18*k, [
        lambda p: p[:, 1]-hem, nk, cuff(form, reach),
        opening(form, 48*k, 66*k, J['SPINE'][1], J['UPPER_L'][1]+20*k)], 9.6*k, fall=(J['CHEST'][1]+10*k, -.01))
    pins = lambda p: .22*ss(108*k, 76*k, np.abs(p[:, 0]))*ss(J['UPPER_L'][1]-30*k, J['UPPER_L'][1]+34*k, p[:, 1])+.45*ss(reach-.13, reach-.07, arm(form, p)[1])*(sleeve(form, p) > 0)
    if extra: # a bag's straps hold it to the shoulders and the chest
        free, x0 = pins, 63.
        pins = lambda p: np.maximum(free(p), .7*np.exp(-((np.abs(p[:, 0])-x0)/20)**4)*ss(J['CHEST'][1]-80, J['CHEST'][1]-20, p[:, 1])*(sleeve(form, p) < 0))
    def slack(p):
        s, e, _, _ = arm(form, p); on = sleeve(form, p) > 0
        return np.where(on, .05+.06*ss(0, .2, e)*ss(reach, reach-.15, e), .01), np.where(on, .02, .01)
    def trims(t):
        base = np.array(hexed(colour)); ink = t.paint(base*.98, 'knit', .8); seam = t.paint(base*.74, 'knit', .85)
        armholes(t, seam)
        if pockets:
            for s in (-1, 1): pocket(t, s*78*k, s*150*k, J['HIPS'][1]-8*k, J['HIPS'][1]-88*k, ink, seam, rise=2.6, rib=1, hem=17)
        if extra: extra(t)
    return garment(form, name, v, f, slack, (7.5, 5., 1.15, .55, .74), pins, [*hexed(colour), KIND['knit'], .8], band=lambda p: np.where((arm(form, p)[1] > 0) & (sleeve(form, p) > 0), 24*k, band*k),
                   band_lift=3.2*k, pieces=cloth_pieces, rim=2.4, trims=trims)

def shawl(t, line, ink, edge, leaf, stand, n=150):
    """A rolled collar all along an edge: it stands `stand(u)` at the neck, folds, and lies `leaf(u)` wide on the cloth; u runs -1 to 1 along `line`."""
    k = t.form.k; r = eased(spaced(line, 4*k), 16); u = np.linspace(-1, 1, n)
    r = np.stack([np.interp((u+1)/2, np.linspace(0, 1, len(r)), r[:, i]) for i in range(3)], 1)
    L, S = leaf(u), stand(u); al = np.gradient(r, axis=0); al /= np.linalg.norm(al, axis=1, keepdims=True)
    # Step outwards over the cloth a little at a time, so a wide lapel follows the chest and the shoulder.
    steps = [r]
    for _ in range(12):
        q, m = t.on(steps[-1]); d = np.cross(m, al); d /= np.linalg.norm(d, axis=1, keepdims=True)
        mid = len(u)//2; away = steps[-1][mid]-np.array([0, r[mid, 1], t.form.J['NECK'][2]]); d *= np.sign((d[mid]*away*[1, 0, 1]).sum())
        for _ in range(3): d[1:-1] = .5*d[1:-1]+.25*(d[:-2]+d[2:])
        steps.append(eased(t.on(steps[-1]+d*(L/12)[:, None])[0], 2))
    rows = []
    up = np.array([0, 1., 0])
    rows.append(r-up*1.5*k)
    for w in np.linspace(0, 1, 13):
        i = int(round(w*12)); q, m = t.on(steps[i]); h = (3.4+7.5*(1-w)**2*np.minimum(1, L/(40*k))+1.6*np.sin(np.pi*w))*k
        rows.append(q+m*np.broadcast_to(h, n)[:, None]+up*(S*(1-w)**1.4)[:, None])
    q, m = t.on(steps[-1]); rows.append(q+m*.4*k)
    g = np.array(rows)
    for _ in range(2): g[1:-1] = .5*g[1:-1]+.25*(g[:-2]+g[2:])
    uv = np.zeros(g.shape); run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(r, axis=0), axis=1))]
    uv[..., 0] = run; uv[..., 1] = np.r_[0, np.cumsum(np.linalg.norm(np.diff(g, axis=0), axis=2).mean(1))][:, None]
    flat = np.cross(np.gradient(g[6], axis=0), g[7]-g[6]); way = (flat*t.on(g[6])[1]).sum()
    t.patch(g, uv, ink, stand='blend', flip=way < 0)
    t.tube(g[-2], 1.7*k, edge, 6, stand='blend')
def ring(t, y, low, high, n=130, z=None):
    """Two level lines right round the trunk, on the cloth."""
    F = t.form; a = np.linspace(0, 2*np.pi, n); z = F.J['SPINE'][2] if z is None else z; out = []
    for h in (low, high):
        o = np.stack([np.zeros(n), np.full(n, y+h), np.full(n, z)], 1); d = np.stack([np.sin(a), np.zeros(n), np.cos(a)], 1)
        hit, ray, _ = t.mesh.ray.intersects_location(o, d, multiple_hits=False); p = np.full((n, 3), np.nan); p[ray] = hit
        for i in range(3):
            ok = ~np.isnan(p[:, i]); p[:, i] = np.interp(np.arange(n), np.flatnonzero(ok), p[ok, i])
        out.append(p)
    return out
def robe(form, name, colour, trim=0x621f2c, reach=.90):
    """A dressing gown to the knee: wrapped, tied with a sash, a wide rolled collar, turned-back cuffs."""
    J, k = form.J, form.k; hem = J['KNEE_L'][1]+18*k; waist = J['SPINE'][1]+2*k; top = J['UPPER_L'][1]
    def ease(p):
        s, e, _, _ = arm(form, p); on = ss(-.05, .35, s); y = p[:, 1]
        body = 16*k-9*k*np.exp(-((y-waist)/(46*k))**2)+10*k*ss(waist-40*k, J['HIPS'][1]-120*k, y)
        return body*(1-on)+on*(20*k+6*k*ss(.4, 1, s))
    nk = neckline(form, 74*k, 74*k, 54*k, top)
    half = lambda y: np.where(y > waist, 2*k+66*k*np.clip((y-waist)/(top+8*k-waist), 0, 1.2)**1.05, 2*k+.07*(waist-y))
    v, f = cut(form, bounds(form, hem-40, J['NECK'][1]+90*k), ease, 19*k, [
        lambda p: p[:, 1]-hem, nk, cuff(form, reach),
        lambda p: np.where(p[:, 2] > J['NECK'][2], np.abs(p[:, 0])-half(p[:, 1]), 60)], 11.5*k, fall=(J['HIPS'][1]+30*k, -.05))
    pins = lambda p: np.maximum(.22*ss(108*k, 76*k, np.abs(p[:, 0]))*ss(top-30*k, top+34*k, p[:, 1]), .30*np.exp(-((p[:, 1]-waist)/(24*k))**2)*(sleeve(form, p) < 0))
    def slack(p):
        s, e, _, _ = arm(form, p); on = sleeve(form, p) > 0
        return np.where(on, .05+.05*ss(0, .3, e), .015), np.where(on, .01, .02)
    def trims(t):
        base = np.array(hexed(colour)); plaid = t.paint(base, 'velvet', .85); wine = t.paint(trim, 'jersey', .8); pipe = t.paint(0x8d4b4b, 'jersey', .74); seam = t.paint(base*.6, 'velvet', .85)
        armholes(t, seam)
        # The two fronts meet at the waist, so the neck has an edge of its own: start at its lowest point and go up the wearer's right side.
        edge = max(t.rims, key=lambda l: l[:, 1].max()); edge = np.roll(edge, -int(np.argmin(edge[:, 1]-.2*edge[:, 2])), 0); edge = edge if edge[len(edge)//4, 0] < 0 else edge[::-1]
        U = np.linspace(-1, 1, 400); r = eased(spaced(edge, 4*k), 16); yy = np.interp((U+1)/2, np.linspace(0, 1, len(r)), r[:, 1])
        at = lambda u: np.interp(u, U, yy); behind = lambda u: ss(top-20*k, top+26*k, at(u))
        shawl(t, edge, wine, pipe, lambda u: 15*k+44*k*ss(waist-10*k, waist+130*k, at(u))-4*k*behind(u), lambda u: 27*k*behind(u))
        for s in (-1, 1):
            pocket(t, s*70*k, s*158*k, J['HIPS'][1]+6*k, J['HIPS'][1]-104*k, plaid, seam, rise=2.8)
            a, b = (np.stack([np.linspace(s*70*k, s*158*k, 16), np.full(16, J['HIPS'][1]+h*k), np.full(16, 200*k)], 1) for h in (6, -16))
            q0, n0 = t.front(a, 1); q1, n1 = t.front(b, 1); t.strip(q0+n0*2*k, q1+n1*2*k, 5*k, wine, flip=s > 0)
            rolled(t, s, reach, wine, 58, 1)
        # the sash, its knot and two ends
        a, b = ring(t, waist, -21*k, 21*k); w = 7; rows = []; q = np.linspace(0, 1, w)
        for c in q:
            p, n = t.on(a+(b-a)*c); rows.append(p+n*((4.4+2.6*np.sin(np.pi*c)+1.1*np.sin(3*np.pi*c+np.linspace(0, 14*np.pi, len(a))))*k)[:, None])
        p0, n0 = t.on(a); p1, n1 = t.on(b); g = np.array([p0+n0*.3*k, *rows, p1+n1*.3*k]); uv = np.zeros(g.shape); uv[..., 0] = np.linspace(0, 700*k, len(a)); uv[..., 1] = np.linspace(0, 42*k, len(g))[:, None]
        t.patch(g, uv, wine, flip=False)
        c, n = t.front(np.array([[14*k, waist, 200*k]]), 1); c, n = c[0], n[0]
        t.dome(c+n*5*k, n, 21*k, 15*k, wine, 26, 7)
        for s, long in ((-1, 190), (1, 150)):
            u = np.linspace(0, 1, 26); x = c[0]+s*(10+26*u**.7)*k; y = waist-6*k-long*k*u; line = np.stack([x, y, np.full(26, 200*k)], 1); p, m = t.front(line, 1); p = eased(p+m*(7*k-2*k*u)[:, None], 3)
            wide = (12+8*ss(0, .35, u))*k; off = np.array([1., 0, 0]); w = np.linspace(-1, 1, 7)
            g = p[:, None]+off*(wide[:, None, None]*w[None, :, None])+m[:, None]*(2.6*k*(1-w**4)+1.2*k*np.sin(2.2*w))[None, :, None]
            uv = np.zeros(g.shape); uv[..., 0] = w*20*k; uv[..., 1] = (long*k*u)[:, None]; t.patch(g, uv, wine, flip=True)
            back = g-m[:, None]*2.2*k; t.patch(back, uv, wine, flip=False); t.tube(np.concatenate([g[:, 0], g[-1], g[::-1, -1]]), 1.3*k, pipe, 6)
    return garment(form, name, v, f, slack, (8., 5., 1.2, .55, .70), pins, [*hexed(colour), KIND['velvet'], .85], pieces=cloth_pieces, rim=2.2, trims=trims)
def straps(t, ink, edge, pipe, badge):
    """The two padded straps of a schoolbag, over the shoulders and round under the arms (satchel.hpp keeps the bag itself)."""
    F = t.form; J, k = F.J, F.k; o = J['CHEST']; c = t.top[t.f].mean(1); body = trimesh.Trimesh(t.top, t.f[sleeve(F, c) < 6*k], process=False)
    for s in (-1, 1):
        path = np.array([(s*112, -146, -52), (s*122, -140, -14), (s*100, -112, 60), (s*78, -74, 90), (s*66, -28, 100), (s*61, 34, 95), (s*60, 78, 70), (s*60, 104, 14), (s*62, 92, -44), (s*66, 58, -80)], float)+o
        u = np.linspace(0, 1, 74); from_ = np.linspace(0, 1, len(path)); line = PchipInterpolator(from_, path)(u)
        for _ in range(2):
            q, _, tri = trimesh.proximity.closest_point(body, line); line = eased(q, 6)
        q, _, tri = trimesh.proximity.closest_point(body, line); n = body.face_normals[tri]
        for _ in range(12): n[1:-1] = .5*n[1:-1]+.25*(n[:-2]+n[2:])
        n /= np.linalg.norm(n, axis=1, keepdims=True); d = np.gradient(line, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); x = np.cross(n, d); x /= np.linalg.norm(x, axis=1, keepdims=True)
        a = np.linspace(0, 2*np.pi, 21); cx = np.sign(np.cos(a))*np.abs(np.cos(a))**.57; cy = np.sign(np.sin(a))*np.abs(np.sin(a))**.67
        wide = 16.5; base = q+n*5.2
        g = base[:, None]+x[:, None]*(cx*wide)[None, :, None]+n[:, None]*(cy*5.2)[None, :, None]
        uv = np.zeros(g.shape); uv[..., 0] = a*18; uv[..., 1] = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))][:, None]
        t.patch(g, uv, ink, stand='body', flip=False)
        for e in (-1, 1):
            t.tube(base+x*(e*wide*.94)+n*3., 1.5, pipe, 6, stand='body')
            t.stitches((base+x*(e*wide*.74)+n*5.3)[6:-6], pipe, stand='body', up=0)
        i = 30; m = base[i]+n[i]*6
        for h, w, l, ic in ((0, 19, 11, edge), (3.4, 13, 3.6, pipe)): t.block(m+n[i]*h, n[i], d[i], w, l, 4.2, ic, 'body')
        if s > 0:
            i = 47; m = base[i]+n[i]*5.4; t.dome(m, n[i], 6.2, 2.8, badge, stand='body')
            for j in range(8): e = x[i]*np.cos(j*np.pi/4)+d[i]*np.sin(j*np.pi/4); t.tube(np.array([m+e*7.4, m+e*9.2, m+e*11]), 1.35, badge, 6, stand='body')

LOOKS = {
    'june': lambda F: jeans(F, 'jeans', 0x2a2a35) | tee(F, 'tee', 0x413e3b, (60, 66, 44)) | cardigan(F, 'coat', 0xbea68f),
    'felix': lambda F: jeans(F, 'jeans', 0x2c2b34) | tee(F, 'tee', 0xb78943, (67, 80, 58)) | overshirt(F, 'coat', 0x4f657f),
    'okafor': lambda F: jeans(F, 'jeans', 0x6c6971, False, kind='jersey') | tee(F, 'tee', 0x91887e, (84, 86, 66)) | robe(F, 'coat', 0x742d39),
    'ada': lambda F: jeans(F, 'jeans', 0x283353) | tee(F, 'tee', 0xacc4ba, (84, 86, 66)) | cardigan(F, 'coat', 0xd29334, .80, 34, extra=lambda t: straps(t, t.paint(0x307d86, 'cloth', .78), t.paint(0x214d58, 'cloth', .76), t.paint(0x55a9a1, 'cloth', .82), t.paint(0xd9a441, 0, .5))),
}
OPEN = 260
if __name__ == '__main__':
    g = gnm(); rigs = json.load(open(ROOT/'out/figure/rigs.json'))
    for role in (sys.argv[1:] or LOOKS):
        print(role); r = fit(role, rigs, g); F = Form(role, r)
        v, f, w = F.skin; b, bw = top(w)
        out = {'body/skin': v, 'body/tri': f, 'body/bone': b, 'body/weight': bw, 'body/joints': np.stack([r['joints'][x] for x in BONES]),
               'body/axes': np.concatenate([r['axes'][x] for x in BONES]), 'body/rest': np.stack([r['rest'][x] for x in BONES])}
        # The coat hangs open and swings wide when an arm goes up, so what it covers is kept much further in from its edge.
        out |= LOOKS[role](F); tuck(out, 'jeans', ('tee',), 55, F); tuck(out, 'jeans', ('coat',), OPEN, F); tuck(out, 'tee', ('coat',), OPEN, F)
        write(ROOT/os.environ.get('JF_CAST', 'out/figure/cast')/f'{role}.fig', out)
