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

def jeans(form, name, colour, turnup=True, thread=None):
    J, k = form.J, form.k; waist = J['HIPS'][1]+66*k; ankle = J['FOOT_L'][1]-2*k; knee = J['KNEE_L'][1]
    def ease(p):
        y = p[:, 1]
        return 4*k+9*k*ss(J['HIPS'][1]+20*k, J['HIPS'][1]-120*k, y)
    v, f = cut(form, ([-260*k, ankle-30, -220*k], [260*k, waist+40, 240*k]), ease, 10*k, [lambda p: p[:, 1]-ankle, lambda p: waist-p[:, 1]], 12.5*k, tube=([ankle, knee, J['THIGH_L'][1]-150*k], [43*k, 47*k, 57*k]))
    pins = lambda p: .5*ss(waist-26*k, waist-4*k, p[:, 1])
    def slack(p):
        y = p[:, 1]; return .03+.05*ss(knee+90*k, knee, y)*ss(knee-110*k, knee-20*k, y)+.13*ss(ankle+160*k, ankle+30*k, y), np.zeros(len(p))
    def trims(t):
        base = np.array(hexed(colour)); ink = t.paint(base*1.02, 'denim', .76); pale = t.paint(np.minimum(1, base*1.55+.05), 'denim', .8)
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
    return garment(form, name, v, f, slack, (2.4, 1.6, 1, .5, .5), pins, [*hexed(colour), KIND['denim'], .76], pieces=leg_pieces, rim=1.4, lining=40, trims=trims)

def overshirt(form, name, colour, reach=.30):
    """A denim shirt worn open: collar, placket, buttons, pocket, yoke, sleeves rolled above the middle of the forearm."""
    J, k = form.J, form.k; hem = J['HIPS'][1]-50*k; bot = lambda x: hem+34*k*np.clip(np.abs(x)/(165*k), 0, 1.25)**2.6
    def ease(p):
        s, e, _, _ = arm(form, p); on = ss(-.05, .35, s)
        body = 10*k+6*k*ss(J['CHEST'][1]+60*k, J['SPINE'][1]+20*k, p[:, 1])
        return body*(1-on)+on*(15*k+5*k*ss(.4, 1, s))
    nk = neckline(form, 74*k, 80*k, 56*k, J['CHEST'][1]+30*k)
    v, f = cut(form, bounds(form, hem-40, J['NECK'][1]+90*k), ease, 17*k, [
        lambda p: p[:, 1]-bot(p[:, 0]), nk, cuff(form, reach),
        lambda p: np.where(p[:, 2] > 0, np.abs(p[:, 0])-(27*k+.095*(J['UPPER_L'][1]-p[:, 1])), 60)], 9.2*k, fall=(J['CHEST'][1]+20*k, .04))
    pins = lambda p: .22*ss(110*k, 78*k, np.abs(p[:, 0]))*ss(J['UPPER_L'][1]-30*k, J['UPPER_L'][1]+34*k, p[:, 1])+.12*ss(reach-.10, reach-.03, arm(form, p)[1])*(sleeve(form, p) > 0)
    def slack(p):
        s, e, _, _ = arm(form, p); on = sleeve(form, p) > 0
        return np.where(on, .07+.05*ss(.55, 1, s), .012), np.where(on, 0, .015)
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
            for d in (4, 21): t.stitches(t.inset(r, d*k), thread, up=1.8*k)
            mid = t.inset(r, 12.5*k); run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(mid, axis=0), axis=1))]
            for at in np.arange(34*k, run[-1]-20*k, 62*k):
                p = np.array([np.interp(at, run, mid[:, i]) for i in range(3)])
                if s < 0: button(t, p, horn, dark, 5.2)
                else: q = np.stack([p+np.array([0, a, 0]) for a in np.linspace(-6.5*k, 6.5*k, 6)]); t.stitches(q, thread, pitch=1.6, long=.8, r=.8*k, up=1.8*k)
        armholes(t, seam, thread)
        # yoke, shoulder seam and the seam down each side
        for s in (-1, 1):
            x = np.linspace(34*k, J['UPPER_L'][0]-16*k, 24); y = J['UPPER_L'][1]-16*k-4*k*np.sin(np.linspace(0, np.pi, 24))
            l = t.front(np.stack([s*x, y, np.full(24, 200*k)], 1), 1)[0]; t.seam(l, seam, .8*k, -.1); t.stitches(t.on(l+[0, -4*k, 0])[0], thread)
            y = np.linspace(J['UPPER_L'][1]-86*k, bot(np.array([165*k]))[0]+3*k, 40); t.seam(eased(t.on(np.stack([np.full(40, s*230*k), y, np.full(40, J['UPPER_L'][2])], 1))[0]), seam, .8*k, -.1)
        x = np.linspace(-J['UPPER_L'][0]+18*k, J['UPPER_L'][0]-18*k, 50); l = t.front(np.stack([x, np.full(50, J['UPPER_L'][1]-44*k), np.full(50, -200*k)], 1), -1)[0]; t.seam(l, seam, .8*k, -.1); t.stitches(t.on(l+[0, -4*k, 0])[0], thread)
        pocket(t, 66*k, 126*k, J['UPPER_L'][1]-62*k, J['UPPER_L'][1]-128*k, ink, thread, point=10*k, hem=13)
        button(t, t.front(np.array([[96*k, J['UPPER_L'][1]-69*k, 200*k]]), 1)[0][0], horn, dark, 4.4)
        for s in (-1, 1): rolled(t, s, reach, under, 32, 2, thread)
        collar(t, ring, ink, under, thread, 25*k, 41*k, 66*k)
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
    leaf = back+(point-back)*ss(.35, 1, e)**1.4                   # and the leaf is longer
    tip = along*(np.sign(u)*13*k*ss(.72, 1, e))[:, None]          # points lean forward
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

def cardigan(form, name, colour, reach=.5, band=30, pockets=True):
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
    def slack(p):
        s, e, _, _ = arm(form, p); on = sleeve(form, p) > 0
        return np.where(on, .05+.06*ss(0, .2, e)*ss(reach, reach-.15, e), .01), np.where(on, .02, .01)
    def trims(t):
        base = np.array(hexed(colour)); ink = t.paint(base*.98, 'knit', .8); seam = t.paint(base*.74, 'knit', .85)
        armholes(t, seam)
        if pockets:
            for s in (-1, 1): pocket(t, s*78*k, s*150*k, J['HIPS'][1]-8*k, J['HIPS'][1]-88*k, ink, seam, rise=2.6, rib=1, hem=17)
    return garment(form, name, v, f, slack, (7.5, 5., 1.15, .55, .74), pins, [*hexed(colour), KIND['knit'], .8], band=lambda p: np.where((arm(form, p)[1] > 0) & (sleeve(form, p) > 0), 24*k, band*k),
                   band_lift=3.2*k, pieces=cloth_pieces, rim=2.4, trims=trims)

LOOKS = {
    'june': lambda F: jeans(F, 'jeans', 0x2a2a35) | tee(F, 'tee', 0x413e3b, (60, 66, 44)) | cardigan(F, 'coat', 0xbea68f),
    'felix': lambda F: jeans(F, 'jeans', 0x2c2b34) | tee(F, 'tee', 0xb78943, (60, 80, 50)) | overshirt(F, 'coat', 0x4f657f),
    'okafor': lambda F: jeans(F, 'jeans', 0x6c6971) | tee(F, 'tee', 0x91887e, (66, 60, 52)) | cardigan(F, 'coat', 0x742d39, .8),
    'ada': lambda F: jeans(F, 'jeans', 0x283353) | tee(F, 'tee', 0xacc4ba, (64, 60, 52)) | cardigan(F, 'coat', 0xd29334, .8),
}
if __name__ == '__main__':
    g = gnm(); rigs = json.load(open(ROOT/'out/figure/rigs.json'))
    for role in (sys.argv[1:] or LOOKS):
        print(role); r = fit(role, rigs, g); F = Form(role, r)
        v, f, w = F.skin; b, bw = top(w)
        out = {'body/skin': v, 'body/tri': f, 'body/bone': b, 'body/weight': bw, 'body/joints': np.stack([r['joints'][x] for x in BONES]),
               'body/axes': np.concatenate([r['axes'][x] for x in BONES]), 'body/rest': np.stack([r['rest'][x] for x in BONES])}
        write(ROOT/f'out/figure/cast/{role}.fig', out | LOOKS[role](F))
