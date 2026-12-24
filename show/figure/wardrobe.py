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
def cut(form, box, ease, blur, cuts, edge, cell=7, fall=None, tube=None, finer=None):
    v, f = shell(form, box[0], box[1], ease, blur, cell, fall, tube)
    for c in cuts: v, f = clip(v, f, c(v))
    return even(v, f, edge, finer=finer)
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
def cuffs(t, loops, ink, thread=None, wide=36, turns=3, thick=1.7):
    """A sleeve turned back on itself: every turn lies on the one before, a little short of it, and none is quite straight."""
    for l in loops:
        for i in range(turns):
            which = t.ribbing(l, wide-3.6*i, ink, closed=True, pitch=14, high=0, thick=thick*(i+1), inside=wide-4 if i == 0 else 3, fade=(.75, .14), uneven=.9+.35*i)
            if i == 0: t.hidden.append(which)
        if thread is not None:
            g = t.sheets[which][0]; n = g.shape[1]; c = np.linspace(0, n, 3*n); t.sewn(which, c, (wide-3.6*(turns-1)-5)*t.form.k/np.linalg.norm(g[1]-g[0], axis=1).mean(), thick*turns*t.form.k+.1, thread)
def horn(t, at, n, ink, dark, thread, r=5.0):
    """A horn button: a raised rim, a dished middle, four holes and the thread that holds it. It stands on `at`, facing `n`."""
    k = t.form.k; at = at+n*.2*k; x, y = t.turned(at, n, [(a*r*k, b*k) for a, b in ((0, 1.35), (.45, 1.35), (.62, 1.5), (.74, 2.1), (.86, 2.35), (.96, 2.0), (1, 1.2), (.97, .2))], ink)
    for i in (-1, 1):
        for j in (-1, 1): t.dome(at+n*1.36*k+(x*i+y*j)*1.25*k, n, .66*k, .12*k, dark, 10, 2)
    for i in (-1, 1): p = at+n*1.75*k+x*i*1.25*k; t.tube(np.array([p-y*1.5*k-n*.5*k, p-y*.8*k, p+y*.8*k, p+y*1.5*k-n*.5*k]), .42*k, thread, 6, up=n)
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

def round_pocket(t, s, start, wide, top, low, ink, hem=17, rise=3.3, round_=12):
    """A knitted patch pocket on one side (s), measured along the cloth, not across it, so that it keeps its shape as it goes round the hip:
    `start` in from the front edge, `wide`, with soft corners below and a ribbed top."""
    k = t.form.k; w, h = 21, 22; u = np.linspace(0, 1, w); y = np.linspace(top, low, h); a = np.linspace(0, 2.2, 160)*s; g = np.zeros((h, w, 3)); o = np.array([0, 0, t.form.J['HIPS'][2]])
    for j in range(h):
        hit, ray, _ = t.mesh.ray.intersects_location(np.tile(o+[0, y[j], 0], (160, 1)), np.stack([np.sin(a), 0*a, np.cos(a)], 1), multiple_hits=False)
        q = hit[np.argsort(ray)]; q = eased(q, 4); run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
        in_ = round_*k-np.sqrt(max(0., (round_*k)**2-max(0., round_*k-(y[j]-low))**2)) # the lower corners
        at = start*k+in_+u*(wide*k-2*in_); g[j] = np.stack([np.interp(at, run, q[:, i]) for i in range(3)], 1)
    g = ndimage.gaussian_filter1d(g, 1.2, axis=0, mode='nearest'); which = t.sheet(t.on(g.reshape(-1, 3))[0].reshape(g.shape)); up = np.full((h, w), rise*k); up[:, [0, -1]] = up[-1] = -.6*k; up[:, [1, -2]] = np.minimum(up[:, [1, -2]], .8*rise*k); up[-2] = np.minimum(up[-2], .8*rise*k)
    C, R = np.meshgrid(np.arange(w), np.arange(h)); uv = np.zeros(g.shape); uv[..., 0] = np.linspace(0, wide*k, w); uv[..., 1] = y[:, None]; t.laid(which, C, R, up, uv, ink)
    step = (top-low)/(h-1); deep = hem*k/step; e = np.array([-.35, -.35, -.2, .15, .5, .85, 1, 1.03]); high = np.array([0, .7, 1, 1.12, 1.12, 1, .7, .3])*rise*1.9*k # the top, turned over in ribbing
    C, E = np.meshgrid(np.linspace(-.15, w-.85, 3*w), e); uv = np.stack([C/(w-1)*wide*10/RIB, E*hem, np.ones(C.shape)], 2); t.laid(which, C, E*deep, np.broadcast_to(high[:, None], C.shape)*np.minimum(1, .25+np.minimum(C+.15, w-.85-C)*2), uv, ink)

def on_arm(form, p, s):
    """0 on the body of a garment, 1 on its sleeves. (How far along the arm a point lies is not enough: the belly is as far along a hanging arm as the elbow is.)"""
    return ss(-.05, .35, s)*ss(-34*form.k, 4*form.k, sleeve(form, p))
def drape(form, p, high=3., n=9.):
    """Soft pull folds in the cloth of the trunk: they spread from each armpit, down and towards the middle, and die out."""
    J, k = form.J, form.k; side = np.sign(p[:, 0]); x, y = np.abs(p[:, 0])-(J['UPPER_L'][0]-16*k), p[:, 1]-(J['UPPER_L'][1]-44*k); r = np.hypot(x, y); a = np.arctan2(-y, -x)
    front = np.where(p[:, 2] > J['CHEST'][2], 1., .7); wave = np.sin(n*a+1.1*side+r/(70*k)+.8*np.sin(r/(48*k)+side))
    return high*k*front*wave*ss(18*k, 60*k, r)*ss(250*k, 90*k, r)*ss(-.35, .1, a)*ss(1.75, 1.35, a)*ss(0, 30*k, np.abs(p[:, 0]))*(sleeve(form, p) < 0)

def flutes(form, p, high, n, top, low):
    """Something that hangs free swings out in soft upright folds, deepest at the hem."""
    k = form.k; a = np.arctan2(p[:, 0], p[:, 2]-form.J['SPINE'][2]); side = np.sign(p[:, 0])
    return high*k*(np.sin(n*a+.7*side+.5*np.sin(p[:, 1]/(80*k)))+.45*np.sin((2*n-1)*a+2.1*side))*ss(top, low, p[:, 1])**1.3*(sleeve(form, p) < 0)
def plumb(form, step=12.):
    """Cloth that is open in front falls straight from the fullest part of the chest; it does not follow the body back in below it. Returns a function: how much farther than the skin that is, and how far forward a point is (0 to 1)."""
    J, k = form.J, form.k; v = form.skin[0]; step *= k; xs, ys = np.arange(0, 150*k, step), np.arange(J['UPPER_L'][1]+10*k, J['HIPS'][1]-90*k, -step)
    v = v[(v[:, 2] > 0) & (np.abs(v[:, 0]) < 150*k)]; z = np.array([[v[(np.abs(np.abs(v[:, 0])-x) < step) & (np.abs(v[:, 1]-y) < step), 2].max(initial=0) for x in xs] for y in ys])
    more = ndimage.gaussian_filter(np.maximum.accumulate(z, 0)-z, 1., mode='nearest')
    def at(p):
        x = np.abs(p[:, 0]); fore = ss(0, 45*k, p[:, 2])*ss(150*k, 95*k, x)*(sleeve(form, p) < 0)
        return .6*ndimage.map_coordinates(more, [(ys[0]-p[:, 1])/step, x/step], order=1, mode='nearest')*fore, fore
    return at
def straight_part(line, stop, k, clear=24):
    """The line without the rounded corners at its lower ends, and how far a band along it must carry on past each end to reach the height `stop`."""
    l = eased(spaced(line[line[:, 1] > stop+clear*k], 4*k), 3); go = []
    for a, b in ((l[1], l[8]), (l[-2], l[-9])): t = (a-b)/np.linalg.norm(a-b); go.append((a[1]-stop)/max(.3, -t[1])/k if a[1] < stop+3*clear*k else 0.)
    return l, go
def carried_on(l, go, k):
    """The same line with those ends added."""
    end = lambda a, b, d: a+(a-b)/np.linalg.norm(a-b)*d*k
    return np.concatenate([[end(l[1], l[8], go[0])], l[1:-1], [end(l[-2], l[-9], go[1])]])

# ------------------------------------------------------------ the clothes
TEE_BAND, TEE_RIB, TEE_FOLDS = 15, 2.6, 4. # a T-shirt's neck band, one of its ribs, and how deep the folds over the chest are
def tee(form, name, colour, neck, hem=None, neckband=TEE_BAND, sleeve_end=.42, folds=TEE_FOLDS):
    J, k = form.J, form.k; hem = hem or J['HIPS'][1]-34*k
    def ease(p):
        s, e, _, _ = arm(form, p); y = p[:, 1]
        low = 1.8*k*np.sin((y-hem)/(11*k)+1.3*np.sin(p[:, 0]/(46*k))+.8*np.sin(p[:, 2]/(60*k)))*ss(hem+96*k, hem+44*k, y)*ss(hem+2*k, hem+20*k, y) # it settles a little on the hips
        return 5+4*ss(J['CHEST'][1]+40, J['SPINE'][1], y)+2*ss(.1, .4, s)+drape(form, p, folds)+low*(sleeve(form, p) < 0)
    line = neckline(form, *[a*k for a in neck], J['CHEST'][1]+20*k)
    v, f = cut(form, bounds(form, hem-30, J['NECK'][1]+90*k), ease, 15*k, [
        lambda p: p[:, 1]-hem, line, lambda p: np.where(sleeve(form, p) > 0, (sleeve_end-arm(form, p)[0])*200, 60)], 10*k, cell=6, fall=(J['CHEST'][1], .16))
    pins = lambda p: .20*ss(J['UPPER_L'][1]-50*k, J['UPPER_L'][1]+34*k, p[:, 1])*ss(125*k, 70*k, np.abs(p[:, 0]))
    def trims(t):
        ink = t.paint(np.array(hexed(colour))*.96, 'jersey', .82); thread = t.paint(np.array(hexed(colour))*.80, 'jersey', .85)
        for loop in t.rims:
            for r in runs(loop, (loop[:, 1] > J['CHEST'][1]+20*k) & (np.abs(loop[:, 0]) < 98*k)):
                if len(r) != len(loop) or len(r) < 12: continue
                which = t.ribbing(r, neckband, ink, closed=True, pitch=TEE_RIB*4, fine=4, high=0, thick=1.5, inside=neckband, weave=1.); t.hidden.append(which)
                g = t.sheets[which][0]; go = np.linalg.norm(g[1]-g[0], axis=1).mean(); c = np.linspace(0, g.shape[1], 3*g.shape[1]); t.sewn(which, c, (neckband+2.6)*k/go, .35*k, thread, pitch=2.6, r=.3)
            if loop[:, 1].max() < hem+20*k:
                for d in (9, 11.5): l = t.inset(spaced(np.concatenate([loop, loop[:1]]), 8*k), d*k); t.stitches(l, thread, pitch=3.4, r=.32)
    return garment(form, name, v, f, lambda p: (np.full(len(p), .02), np.zeros(len(p))), (2.4, .5, 1, .5, .4), pins, [*hexed(colour), KIND['jersey'], .82],
                   pieces=cloth_pieces, rim=1.1, trims=trims, kept=lambda p: np.full(len(p), .75), soft=2)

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

# Felix's overshirt, millimetres.
SHIRT_DROP = 14                 # how far past the point of the shoulder the sleeve is set in
SHIRT_HEM = (60, 10)            # how far below the hips it ends, and how much it rises at the sides: never above the T-shirt's hem (34), or a strip of that shows
PLACKET, POCKET = 28, (64, 74)  # the doubled front edge; the chest pocket, width and depth
COLLAR = (25, 36, 59)           # how high it stands, how far it falls behind, and at its points
TURNED = 36                     # the rolled cuff
SHIRT_DRAPE, SHIRT_HANG = 6., 5. # soft folds: pulling from the armpits, and hanging towards the hem
SHIRT_PUFF, SHIRT_FOLD, SHIRT_FOLDS = 20, 6.4, 40 # how far a sleeve stands off the arm; the folds round the elbow: their height, and from one to the next
SHIRT_CLOSE = 24   # the most the open front stands off the chest: more, and it billows there like a bust
def overshirt(form, name, colour, reach=.42):
    """A chambray shirt worn open: collar, placket, horn buttons, one pocket, sleeves rolled above the middle of the forearm; washed soft, and faded at every seam."""
    J, k = form.J, form.k; hem = J['HIPS'][1]-SHIRT_HEM[0]*k; bot = lambda x: hem+SHIRT_HEM[1]*k*np.clip(np.abs(x)/(165*k), 0, 1.25)**2.6
    fore = np.linalg.norm(J['WRIST_L']-J['ELBOW_L']); upper = np.linalg.norm(J['ELBOW_L']-J['UPPER_L'])
    def folds(p):
        """They wind round the elbow, deepest in the crook, and one long pull runs up to the shoulder."""
        s, e, a, l = arm(form, p); way = np.sign(p[:, 0]); d = l-upper
        ph = (d+13*k*np.sin(a+.6*way)+6*k*np.sin(2*a-1.1*way)+3*k*np.sin(3*a+way))/(SHIRT_FOLDS*k)
        near = np.exp(-(d/(62*k))**2)*(1-.35*np.cos(a))/1.2; long = .42*np.sin(2*a+l/(52*k)+way)*ss(20*k, 60*k, l)*ss(upper-10*k, upper-70*k, l)
        return (np.cos(2*np.pi*ph)*near+long)*ss(reach-.06, reach-.20, e)
    fall = plumb(form)
    def ease(p):
        s, e, _, _ = arm(form, p); on = on_arm(form, p, s)
        more, fore = fall(p) # the open front hangs straight from the chest, close to the T-shirt
        body = (10-2*fore)*k+6*k*ss(J['CHEST'][1]+60*k, J['SPINE'][1]+20*k, p[:, 1])*(1-.7*fore)+more+drape(form, p, SHIRT_DRAPE, 6.)*(1-.4*fore)+flutes(form, p, SHIRT_HANG, 6, J['SPINE'][1]+40*k, hem)*(1-.4*fore)
        return body*(1-on)+on*((SHIRT_PUFF*(.80+.20*ss(.4, 1, s))-6*ss(reach-.24, reach-.08, e))*k+SHIRT_FOLD*k*folds(p))
    nk = neckline(form, 74*k, 80*k, 56*k, J['CHEST'][1]+30*k)
    v, f = cut(form, bounds(form, hem-40, J['NECK'][1]+90*k), ease, 17*k, [
        lambda p: p[:, 1]-bot(p[:, 0]), nk, cuff(form, reach),
        lambda p: np.where(p[:, 2] > 0, np.abs(p[:, 0])-(27*k+.095*(J['UPPER_L'][1]-p[:, 1])), 60)], 9.2*k, cell=6, fall=(J['CHEST'][1]+20*k, .04), finer=(lambda p: (sleeve(form, p) > 0) & (arm(form, p)[0] > .35), 7.6*k))
    def near(p): # the front may not billow at the chest: the most it stands off there, and more and more lower down
        far = (SHIRT_CLOSE+80*ss(J['CHEST'][1]-30*k, J['SPINE'][1]-40*k, p[:, 1])+160*ss(100*k, 150*k, np.abs(p[:, 0])))*k; return np.where((p[:, 2] > 20*k) & (sleeve(form, p) < 0) & (far < 180*k), far, 0)
    pins = lambda p: .22*ss(110*k, 78*k, np.abs(p[:, 0]))*ss(J['UPPER_L'][1]-30*k, J['UPPER_L'][1]+34*k, p[:, 1])+.45*ss(reach-.15, reach-.08, arm(form, p)[1])*(sleeve(form, p) > 0)
    def slack(p):
        s, e, _, _ = arm(form, p); on = sleeve(form, p) > 0
        return np.where(on, .03+.03*ss(.55, 1, s)*ss(reach, reach-.2, e), .012), np.where(on, 0, .015)
    pieces = dropped(SHIRT_DROP)
    def trims(t):
        base = np.array(hexed(colour)); ink = t.paint(base, 'denim', .80); under = t.paint(np.minimum(1, base*1.14+.03), 'denim', .82); thread = t.paint(np.minimum(1, base*1.22+.05), 'cloth', .8)
        seam = t.paint(base*.86, 'denim', .85); horny = t.paint([.30, .185, .11], 0, .34); dark = t.paint([.035, .022, .016], 0, .7); slit = t.paint(base*.52, 'denim', .85); cotton = t.paint([.62, .60, .55], 'cloth', .8)
        main = max(t.rims, key=len); neck = np.abs(nk(main)) < 7*k; neck &= main[:, 1] > J['CHEST'][1]+20*k; neck = bridged(neck)
        ring = max(runs(main, neck), key=len); low = ~neck & (main[:, 1]-bot(main[:, 0]) < 7*k); edges = [r for r in runs(main, ~neck & ~low) if len(r) > 8]
        def felled(l, side, closed=False): # a flat-felled seam: a soft ridge, one row of stitches beside it, and the dye gone along it
            l = eased(spaced(np.concatenate([l, l[:1]]) if closed else l, 5*k), 8); l[-1] = l[0] if closed else l[-1]; q, n = t.on(l); t.tube(q-n*.7*k, 1.9*k, ink, 8, up=n, flat=.62, weave=-.55)
            t.stitches(eased(t.on(q+side*5*k)[0], 4), thread, pitch=4.4); t.fades.append((q, 5.5, .62))
        # hem
        corner = cKDTree(np.concatenate([spaced(e, 2*k) for e in edges]))
        for r in runs(main, low):
            if len(r) < 8: continue
            r = max(runs(r, corner.query(r)[0] > (PLACKET-9)*k), key=len); which = t.ribbing(r, 11, ink, pitch=14, high=0, thick=1.2, inside=11, fade=(.75, .25), tucked=8); g = t.sheets[which][0]; t.fades.append((g[-1], 4, .5))
            t.sewn(which, np.linspace(1, g.shape[1]-2, 2*g.shape[1]), 8.6*k/(11*k/(g.shape[0]-1)), 1.2*k+.15, thread)
        # the doubled front edges, buttons down one and buttonholes down the other
        for r in edges:
            r = r if r[0][1] > r[-1][1] else r[::-1]; end = bot(r[-1:, 0])[0]; r, go = straight_part(eased(r, 4)[4:], end, k); s = np.sign(r[:, 0].mean()); which = t.ribbing(r, PLACKET, ink, pitch=12, high=0, thick=2.1, inside=PLACKET, fade=(.72, .10), beyond=(46, go[1]-6), curve=15); t.hidden.append(which)
            g = t.sheets[which][0]; go = PLACKET*k/(g.shape[0]-1); c = np.linspace(t.reach[which][0]+1.9, t.reach[which][1]-.6, 2*g.shape[1]); t.fades.append((g[-1], 4, .45))
            for d in (3.4, PLACKET-3.6): t.sewn(which, c, d*k/go, 2.1*k+.15, thread)
            run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(g[len(g)//2], axis=0), axis=1))]
            for d in np.arange(58*k, run[-1]-20*k, 62*k):
                c = np.interp(d, run, np.arange(len(run))); mid = .5*PLACKET*k/go; p = t.spot(which, np.array([c]), np.array([mid]), np.array([2.1*k]))[0]; n = t.normal(which, np.array([c]), np.array([mid]))[0]; at = len(t.p)
                if s < 0: horn(t, p, n, horny, dark, cotton)
                else: d_ = np.linspace(-6*k, 6*k, 9)/np.gradient(run).mean(); q = t.spot(which, c+d_, np.full(9, mid), np.full(9, 2.0*k)); t.tube(q, .5*k, slit, 6, up=n); [t.tube(q+np.cross(n, [0, 1., 0])*o*k, .6*k, seam, 6, up=n) for o in (-.95, .95)]
                t.hold(at, which)
        c = t.top[t.f].mean(1); P = pieces(form, c); U = J['ELBOW_L']-J['UPPER_L']; U = U/np.linalg.norm(U)
        for i in pieces.tubes: # where the sleeve is set in
            for l in rims(t.f[P == i]):
                q = t.top[l]
                if arm(form, q)[1].mean() < 0 and len(l) > 20: felled(eased(np.concatenate([q, q[:1]]), 10)[:-1], -U*[np.sign(q[:, 0].mean()), 1, 1], True)
        for s in (-1, 1): # the seam down each side
            y = np.linspace(J['UPPER_L'][1]-74*k, bot(np.array([165*k]))[0]+3*k, 40); felled(eased(t.side(y, J['UPPER_L'][2], s)), np.array([0, 0, 1.]))
        x = np.linspace(-J['UPPER_L'][0]+18*k, J['UPPER_L'][0]-18*k, 50); felled(t.front(np.stack([x, np.full(50, J['UPPER_L'][1]-44*k), np.full(50, -200*k)], 1), -1)[0], np.array([0, -1., 0])) # the yoke behind
        # one patch pocket over the heart
        w, h = 17, 19; X, Y = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h)); W, D = POCKET; x0, top_ = 62*k, J['UPPER_L'][1]-66*k; point = 9*k*(1-np.abs(2*X-1))
        g = np.stack([x0+W*k*X, top_-Y*(D*k+point), np.full(X.shape, 200.*k)], 2); which = t.sheet(t.front(g.reshape(-1, 3), 1)[0].reshape(g.shape)); C, R = np.meshgrid(np.r_[-.25, .12, np.arange(1, w-1), w-1.12, w-.75], np.r_[-.25, .12, np.arange(1, h-1), h-1.12, h-.75])
        side = np.minimum(np.minimum(C+.25, w-.75-C), np.minimum(R+.25, h-.75-R)); high = np.where(side < .1, -.5, np.where(side < .5, 1.1, 1.7))*k; high[0] = np.where(high[0] < 0, .3*k, high[0]); near = np.minimum(np.minimum(C, w-1-C)*W/(w-1), np.minimum(np.where(R < 3, np.abs(R), 9), h-1-R)*D/(h-1))
        uv = np.stack([C*W*k/(w-1), -R*D*k/(h-1), -(.12+.60*np.exp(-(near/3)**2))], 2); t.laid(which, C, R, high, uv, ink)
        a, b = 3*(w-1)/W, 3*(h-1)/D; line = np.array([(a, .4), (a, h-1-b), ((w-1)/2, h-1-b), (w-1-a, h-1-b), (w-1-a, .4)]); u = np.linspace(0, 4, 120); t.sewn(which, np.interp(u, range(5), line[:, 0]), np.interp(u, range(5), line[:, 1]), 1.7*k+.15, thread)
        t.sewn(which, np.linspace(a, w-1-a, 40), np.full(40, 14*(h-1)/D), 1.7*k+.15, thread)
        cuffs(t, [l for l in t.rims if (arm(form, l)[1] > 0).mean() > .9 and (sleeve(form, l) > 0).mean() > .9], under, thread, TURNED)
        collar(t, ring, ink, under, thread, *(a*k for a in COLLAR))
        def worn(p): # elbows and the tops of the shoulders
            s, e, a, _ = arm(form, p); on = sleeve(form, p) > 0
            return np.where(on, .42*np.exp(-(e/.22)**2)*ss(.2, 1., np.abs(a-np.pi*.75*0)/np.pi), 0)+.16*ss(J['UPPER_L'][1]+6*k, J['UPPER_L'][1]+40*k, p[:, 1])
        t.worn = worn
    return garment(form, name, v, f, slack, (7.5, 1.5, 1, .5, .56), pins, [*hexed(colour), KIND['denim'], .80], pieces=pieces, trims=trims, own_edge=True, soft=5, lining=170*k, band=PLACKET*k, kept=lambda p: np.where(sleeve(form, p) > 0, .7, .5), loose=near)

def collar(t, ring, ink, under, thread, stand, back, point, n=110):
    """A shirt collar: a stand round the neck, a soft roll, and a leaf that falls to two points. It is cut double, so its edge has some thickness."""
    F = t.form; J, k = F.J, F.k; r = eased(spaced(ring if ring[0][0] > ring[-1][0] else ring[::-1], 3*k), 14)[4:-4]; on_ = lambda a, b: a+(a-b)/np.linalg.norm(a-b)*13*k; r = spaced(np.concatenate([[on_(r[0], r[6])], r, [on_(r[-1], r[-7])]]), 3*k); unit = lambda a: a/np.maximum(1e-9, np.linalg.norm(a, axis=-1, keepdims=True))
    r = np.stack([np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r[:, i]) for i in range(3)], 1); u = np.linspace(-1, 1, n); e = np.abs(u); smooth = lambda a, s: ndimage.gaussian_filter1d(a, s, axis=0, mode='nearest')
    r, N = t.on(r); N = unit(smooth(N, 3)); along = unit(smooth(np.gradient(r, axis=0), 2)); c = np.array([0, 0, J['NECK'][2]]); out = unit((r-c)*[1, 0, 1]); into = np.cross(N, along); into *= np.sign((into*(out+[0, -.6, 0])).sum())
    st = stand*(1-.42*ss(.5, 1, e)); up = unit(np.array([0, 1., 0])-out*.10+np.array([0, 0, .16])) # the stand is lower at the open front
    leaf = back+(point-back)*np.clip((e-.36)/.64, 0, 1)**1.12
    # Lay the leaf out over the cloth a little at a time: straight out from the neck behind, turning down in front so that the points hang.
    steps, M = [r], 16; d = into
    for _ in range(M):
        q, m = t.on(steps[-1]); want = unit(d+np.array([0, -1., 0])*(.80*ss(.5, .95, e))[:, None]); want = unit(want-m*(want*m).sum(1, keepdims=True)); steps.append(t.on(smooth(steps[-1]+want*(leaf/M)[:, None], .7))[0])
    S = np.array(steps); a0 = int(.23*n) # the outer edge runs almost straight to the point and does not hook
    for side in (slice(0, a0), slice(n-1, n-1-a0, -1)):
        E = S[-1][side]; o = np.linspace(0, 1, a0)[:, None]; way = E[0]*(1-o)+E[-1]*o; S[:, side] += np.linspace(0, 1, M+1)[:, None, None]**1.4*(way-E)*.85
    S = np.array([t.on(a)[0] for a in S]); H = np.array([t.on(a)[1] for a in S]); H = unit(ndimage.gaussian_filter(H, (1, 2, 0), mode='nearest'))
    def lay(w, over): # w: 0 at the fold, 1 at the edge
        i = min(int(w*M), M-1); f = w*M-i; p, m = S[i]*(1-f)+S[i+1]*f, unit(H[i]*(1-f)+H[i+1]*f)
        o = max(0., 1-w); return p+m*((over+5.5*o*o*min(1, w*6)+1.8*np.sin(np.pi*min(1, w)))*k)+up*(st*o**1.7)[:, None]+out*(4.2*k*o*o)
    inside = [r-up*((5+15*ss(.84, .97, e))*k)[:, None]+N*(3.4*k), r-up*(1*k)+N*(3.6*k), r+up*(st*.12)[:, None]+out*1.6*k]+[r+up*(st*a)[:, None]+out*(b*k) for a, b in ((.35, .2), (.6, .1), (.82, .4), (.97, 1.4), (1.05, 3.0))]
    W = np.r_[.05, np.linspace(.12, .94, 13), .985]; outer = [lay(w, 4.7)+up*(1.4*k*(1-w)**3) for w in W]; edge = [lay(1., 3.9), lay(1.006, 2.9), lay(.99, 1.9)]; inner = [lay(w, 1.7) for w in np.linspace(.93, .15, 7)]
    g = np.array(inside+outer+edge+inner); a = len(inside); g[2:a+4] = ndimage.gaussian_filter1d(g, .8, axis=0, mode='nearest')[2:a+4]
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(r, axis=0), axis=1))]; far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(g, axis=0), axis=2).mean(1))]; uv = np.zeros(g.shape); uv[..., 0] = run; uv[..., 1] = far[:, None]
    ends = np.minimum(run, run[-1]-run); worn = np.full(g.shape[:2], .12); rows = np.r_[np.zeros(a), W, 1, 1, 1, np.linspace(.93, .15, 7)]
    worn = worn+.62*np.exp(-((1-rows)[:, None]*leaf/(4*k))**2)*(np.arange(len(g)) >= a)[:, None]+.42*np.exp(-((np.arange(len(g))-a+1)/1.3)**2)[:, None]+.5*np.exp(-(ends/(4*k))**2)[None]*(np.arange(len(g)) >= a)[:, None]; uv[..., 2] = -np.clip(worn, 0, .9)
    t.patch(g, uv, ink, stand=True, flip=True)
    for j in (0, -1): # the two short edges in front are closed
        shut = .5*(g[a+1:len(rows)-1, j]+np.array([lay(min(1., w), 1.7)[j] for w in rows[a+1:len(rows)-1]])); shut = shut[:len(W)-2]; t.tube(shut, np.linspace(1.6, 1.25, len(shut))*k, ink, 8, stand=True, weave=-.7)
    O = np.array(outer); m = 5*k
    at = lambda c, w: np.array([[ndimage.map_coordinates(O[..., i], [[np.interp(w_, W, np.arange(len(W)))], [c_]], order=1, mode='nearest')[0] for i in range(3)] for c_, w_ in zip(c, w)])
    def inset(c0, way, w): # the column that lies `m` in from the short front edge, at this row
        q = at(np.full(40, c0)+way*np.linspace(0, 16, 40), np.full(40, w)); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; return c0+way*np.interp(m, d, np.linspace(0, 16, 40))
    low = lambda c: 1-m/np.interp(c, np.arange(n), leaf); w0 = np.linspace(.22, low(0), 24); L, R = np.array([inset(0, 1, w) for w in w0]), np.array([inset(n-1, -1, w) for w in w0]); c = np.linspace(L[-1], R[-1], 260); path = np.concatenate([at(L, w0), at(c, low(c)), at(R[::-1], w0[::-1])]); face = unit(ndimage.gaussian_filter1d(t.on(path)[1], 2, axis=0))
    t.stitches(path+face*.25*k, thread, pitch=4.4, stand=True, up=0, lie=face)

# June's and Ada's cardigans. Millimetres on an adult; Ada's are smaller by her size.
DROP = 82          # how far down the arm the sleeve is set in
BAND = 38          # the front band and the collar: how wide the ribbing is
CUFF, HEM = 44, 46 # the ribbing round the wrist and along the bottom
RIB = 12.          # one rib, from groove to groove
RIB_HIGH, RIB_THICK = 2.3, 2.7 # how far a rib stands up, and the cloth under it
KNIT_DRAPE, KNIT_HANG = 5., 6. # soft folds: pulling from the armpits, and hanging towards the hem
PUFF = 23          # how far a sleeve stands off the arm
ROLL, ROLLS = 6.5, 36 # the folds a pushed-up sleeve falls into: their height, and from one to the next
def cardigan(form, name, colour, reach=.5, band=BAND, pockets=True, extra=None, puff=PUFF, roll=ROLL):
    """A long open cardigan in a thick knit: a dropped shoulder, a full sleeve pushed up the arm, and real ribbing: one band up the front
    and round the neck, snug cuffs, the hem and the tops of the pockets."""
    J, k = form.J, form.k; hem = J['HIPS'][1]-118*k; fore = np.linalg.norm(J['WRIST_L']-J['ELBOW_L']); upper = np.linalg.norm(J['ELBOW_L']-J['UPPER_L'])
    wrist = reach-CUFF*k/fore # where the cuff begins
    def rolls(p):
        """Soft folds round the sleeve, deepest above the cuff, gone by the middle of the upper arm; no two sides are alike."""
        s, e, a, l = arm(form, p); d = (wrist-e)*fore # how far above the cuff
        way = np.sign(p[:, 0]); d = np.where(e > 0, d, wrist*fore+upper-l)
        wob = 5.5*k*np.sin(a+.9*way)+3.2*k*np.sin(2*a+1.7*way+d/(60*k)); ph = (d+wob)/(ROLLS*k)
        return np.cos(2*np.pi*(ph-.36))*ss(-2*k, 10*k, d)*(1-.88*ss(45*k, 130*k, d))
    def ease(p):
        s, e, _, _ = arm(form, p); on = on_arm(form, p, s)
        body = 12*k+5*k*ss(J['CHEST'][1]+60*k, J['SPINE'][1]+20*k, p[:, 1])+drape(form, p, KNIT_DRAPE, 5.)+flutes(form, p, KNIT_HANG, 5, J['CHEST'][1]-20*k, hem)
        full = puff*k*(.80+.20*ss(.3, 1, s))
        snug = 3.2*k+clearance(form, p)
        return body*(1-on)+on*(snug+(np.maximum(0, full-.6*snug)+roll*k*rolls(p))*ss(wrist+3*k/fore, wrist-12*k/fore, e))
    nk = neckline(form, 68*k, 70*k, 48*k, J['UPPER_L'][1]); low_arm = lambda p: (sleeve(form, p) > 0) & (arm(form, p)[0] > .62)
    v, f = cut(form, bounds(form, hem-40, J['NECK'][1]+90*k), ease, 18*k, [
        lambda p: p[:, 1]-hem, nk, cuff(form, reach),
        opening(form, 48*k, 66*k, J['SPINE'][1], J['UPPER_L'][1]+20*k)], 9.6*k, cell=5.5, fall=(J['CHEST'][1]+10*k, -.01), finer=(low_arm, 6.6*k))
    pins = lambda p: .22*ss(108*k, 76*k, np.abs(p[:, 0]))*ss(J['UPPER_L'][1]-30*k, J['UPPER_L'][1]+34*k, p[:, 1])+.8*ss(wrist-1*k/fore, wrist+9*k/fore, arm(form, p)[1])*(sleeve(form, p) > 0)
    if extra: # a bag's straps hold it to the shoulders and the chest
        free, x0 = pins, 63.
        pins = lambda p: np.maximum(free(p), .7*np.exp(-((np.abs(p[:, 0])-x0)/20)**4)*ss(J['CHEST'][1]-80, J['CHEST'][1]-20, p[:, 1])*(sleeve(form, p) < 0))
    def slack(p):
        s, e, _, _ = arm(form, p); on = sleeve(form, p) > 0
        return np.where(on, .03, .01), np.where(on, .01, .01)
    kept = lambda p: np.where(sleeve(form, p) > 0, .6*ss(.45, .8, arm(form, p)[0]), .35)
    pieces = dropped(DROP)
    def trims(t):
        base = np.array(hexed(colour)); ink = t.paint(base, 'knit', .86)
        # the seam where the sleeve is linked to the shoulder, a soft ridge
        def ridge(l): l = eased(spaced(l, 3*k), 4); l[-1] = l[0] if np.linalg.norm(l[-1]-l[0]) < 4*k else l[-1]; q, n = t.on(l); t.tube(q-n*1.4*k, 3.*k, ink, 10, up=n, flat=.66, weave=.6)
        c = t.top[t.f].mean(1); P = pieces(form, c)
        for i in pieces.tubes:
            for l in rims(t.f[P == i]):
                q = t.top[l]
                if arm(form, q)[1].mean() < 0 and len(l) > 20: ridge(eased(np.concatenate([q, q[:1]]), 10))
        for s in (-1, 1): # and the one along the top of the shoulder
            x = np.linspace(66*k, J['UPPER_L'][0]+45*k, 40); q = np.stack([s*x, np.full(40, J['UPPER_L'][1]+80*k), np.full(40, J['UPPER_L'][2]+4)], 1); hit, ray, _ = t.mesh.ray.intersects_location(q, np.tile([0, -1., 0], (40, 1)), multiple_hits=False)
            l = hit[np.argsort(ray)]; ridge(eased(l[pieces.seams[0](form, l) < 0], 8))
        main = max(t.rims, key=len); low = main[:, 1] < hem+6*k; high = sleeve(form, main) < 0
        front = max(runs(main, (main[:, 1] > hem+16*k) & high), key=len); front, go = straight_part(front, hem, k) # and on to the hem: square corners
        for l in t.rims:
            if (arm(form, l)[1] > 0).mean() > .9 and (sleeve(form, l) > 0).mean() > .9: t.hidden.append(t.ribbing(l, CUFF, ink, closed=True, pitch=RIB, high=RIB_HIGH, thick=RIB_THICK, inside=CUFF))
        bottom = max(runs(main, low), key=len); edge = cKDTree(spaced(carried_on(front, go, k), 2*k)); d = edge.query(bottom)[0]; bottom = max(runs(bottom, d > (band-12)*k), key=len)
        t.hidden.append(t.ribbing(bottom, HEM, ink, pitch=RIB, high=RIB_HIGH, thick=RIB_THICK, inside=HEM, tucked=12))
        t.hidden.append(t.ribbing(front, band, ink, pitch=RIB, high=RIB_HIGH, thick=RIB_THICK+.5, inside=band, beyond=go))
        if pockets:
            for s in (-1, 1): round_pocket(t, s, band+9, 84, J['HIPS'][1]+16*k, hem+(HEM+7)*k, ink)
        if extra: extra(t)
    return garment(form, name, v, f, slack, (7.5, 10., 1.1, .55, .74), pins, [*hexed(colour), KIND['knit'], .86], band=lambda p: np.where((arm(form, p)[1] > 0) & (sleeve(form, p) > 0), CUFF*k, band*k),
                   pieces=pieces, rim=1.2, trims=trims, kept=kept, own_edge=True, soft=7, lining=170*k, gap=lambda p: -4.8*k*ss(wrist-6*k/fore, wrist+6*k/fore, arm(form, p)[1])*(sleeve(form, p) > 0)) # the cuff is snug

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
        hit, ray, _ = t.mesh.ray.intersects_location(o, d, multiple_hits=False); own = sleeve(F, hit) < 0; p = np.full((n, 3), np.nan); p[ray[own]] = hit[own] # never a sleeve beyond the hem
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
    'june': lambda F: jeans(F, 'jeans', 0x2a2a35) | tee(F, 'tee', 0x413e3b, (60, 66, 44)) | cardigan(F, 'coat', 0xb9a896),
    'felix': lambda F: jeans(F, 'jeans', 0x2c2b34) | tee(F, 'tee', 0xb78943, (67, 80, 58)) | overshirt(F, 'coat', 0x475b6f),
    'okafor': lambda F: jeans(F, 'jeans', 0x6c6971, False, kind='jersey') | tee(F, 'tee', 0x91887e, (84, 86, 66)) | robe(F, 'coat', 0x742d39),
    'ada': lambda F: jeans(F, 'jeans', 0x283353) | tee(F, 'tee', 0xacc4ba, (84, 86, 66)) | cardigan(F, 'coat', 0xd29334, .80, 34, extra=lambda t: straps(t, t.paint(0x307d86, 'cloth', .78), t.paint(0x214d58, 'cloth', .76), t.paint(0x55a9a1, 'cloth', .82), t.paint(0xd9a441, 0, .5))),
}
OPEN, BACK = 260, 110 # a T-shirt under a coat is drawn this far in from the coat's edges, in front and behind. Nobody can look in behind, and what is not drawn cannot come through a fold
if __name__ == '__main__':
    g = gnm(); rigs = json.load(open(ROOT/'out/figure/rigs.json'))
    for role in (sys.argv[1:] or LOOKS):
        print(role); r = fit(role, rigs, g); F = Form(role, r)
        v, f, w = F.skin; b, bw = top(w)
        out = {'body/skin': v, 'body/tri': f, 'body/bone': b, 'body/weight': bw, 'body/joints': np.stack([r['joints'][x] for x in BONES]),
               'body/axes': np.concatenate([r['axes'][x] for x in BONES]), 'body/rest': np.stack([r['rest'][x] for x in BONES])}
        # The coat hangs open and swings wide when an arm goes up, so what it covers is kept much further in from its edge.
        out |= LOOKS[role](F); tuck(out, 'jeans', ('tee',), 55, F, behind=90); tuck(out, 'jeans', ('coat',), OPEN, F); tuck(out, 'tee', ('coat',), OPEN, F, behind=BACK-OPEN)
        write(ROOT/os.environ.get('JF_CAST', 'out/figure/cast')/f'{role}.fig', out)
