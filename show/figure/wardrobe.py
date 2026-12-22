#!/usr/bin/env python3
"""Who wears what: every garment's shell, cut lines and cloth. Run it to cut them all.

    ref/gnm/venv/bin/python show/figure/wardrobe.py [june felix okafor ada]
"""
from tailor import *

def neckline(form, wide, front, back, above):
    """An oval round the neck: `front` and `back` are how far it reaches over the chest and the nape."""
    J = form.J; z0 = J['NECK'][2]
    def cut(p):
        z = p[:, 2]-z0; az = np.where(z > 0, front, back)
        r = np.hypot(p[:, 0]/wide, z/az)
        # Nothing climbs the neck past the collar bone's own height.
        return np.minimum(np.where(p[:, 1] > above, (r-1)*60, 60), J['NECK'][1]+14*form.k-p[:, 1])
    return cut
def cuff(form, at): return lambda p: np.where(sleeve(form, p) > 0, (at-arm(form, p)[1])*200, 60)
def cut(form, box, ease, blur, cuts, edge, cell=7):
    v, f = shell(form, box[0], box[1], ease, blur, cell)
    for c in cuts: v, f = clip(v, f, c(v))
    return even(v, f, edge)
def bounds(form, low, high):
    x = form.J['WRIST_L'][0]+60*form.k
    return [-x, low, -240*form.k], [x, high, 260*form.k]

def tee(form, name, colour, neck, hem=None):
    J, k = form.J, form.k; hem = hem or J['HIPS'][1]-38*k
    def ease(p):
        s, e, _, _ = arm(form, p)
        return 4.5+4.5*ss(J['CHEST'][1]+40, J['SPINE'][1], p[:, 1])+1*ss(.1, .4, s)
    v, f = cut(form, bounds(form, hem-30, J['NECK'][1]+90*k), ease, 15*k, [
        lambda p: p[:, 1]-hem, neckline(form, *[a*k for a in neck], J['CHEST'][1]+20*k),
        lambda p: np.where(sleeve(form, p) > 0, (.42-arm(form, p)[0])*200, 60)], 12*k)
    pins = lambda p: .25*ss(J['UPPER_L'][1]-25*k, J['UPPER_L'][1]+18*k, p[:, 1])*(np.abs(p[:, 0]) < 95*k)
    def bands(form, p, d): # the ribbed neckband
        n = (d < 13*k) & (p[:, 1] > J['CHEST'][1]+20*k) & (np.abs(p[:, 0]) < 95*k)
        return np.where(n, 1.1*np.sqrt(np.clip(1-((d-6.5*k)/(6.5*k))**2, 0, 1)), 0), n*1.
    return garment(form, name, v, f, .0, (2.2, .5, 1, .6), pins, [*hexed(colour), KIND['jersey'], .78], loose=lambda p: 5+9*ss(J['CHEST'][1]+30*k, J['SPINE'][1], p[:, 1])*(np.abs(p[:, 0]) < 150*k), bands=bands, pieces=cloth_pieces, rim=1.1)

def jeans(form, name, colour):
    J, k = form.J, form.k; waist = J['HIPS'][1]+72*k; ankle = J['FOOT_L'][1]+6*k
    def ease(p): return 7*k+9*k*ss(J['HIPS'][1]-60*k, J['KNEE_L'][1]+60*k, p[:, 1])+7*k*ss(J['KNEE_L'][1]+40*k, J['KNEE_L'][1]-120*k, p[:, 1])+4*k*ss(J['FOOT_L'][1]+110*k, J['FOOT_L'][1]+20*k, p[:, 1])
    v, f = cut(form, ([-260*k, ankle-30, -220*k], [260*k, waist+40, 240*k]), ease, 11*k, [lambda p: p[:, 1]-ankle, lambda p: waist-p[:, 1]], 13*k)
    pins = lambda p: .5*ss(waist-26*k, waist-4*k, p[:, 1])
    return garment(form, name, v, f, .01, (2.6, 1.4, 1, .5), pins, [*hexed(colour), KIND['denim'], .76], pieces=leg_pieces, rim=1.6, lining=40)

def overshirt(form, name, colour):
    J, k = form.J, form.k; hem = J['HIPS'][1]-52*k
    def ease(p):
        s, e, _, _ = arm(form, p); on = ss(-.05, .35, s)
        body = 10*k+9*k*ss(J['CHEST'][1]+60*k, J['SPINE'][1]+20*k, p[:, 1])+4*k*ss(J['SPINE'][1], J['HIPS'][1]-40*k, p[:, 1])
        return body*(1-on)+on*(14*k+3*k*ss(.5, 1, s))
    v, f = cut(form, bounds(form, hem-40, J['NECK'][1]+90*k), ease, 17*k, [
        lambda p: p[:, 1]-(hem+30*k*np.clip(np.abs(p[:, 0])/(165*k), 0, 1.3)**2.4),
        neckline(form, 74*k, 62*k, 58*k, J['CHEST'][1]+20*k), cuff(form, .30),
        lambda p: np.where(p[:, 2] > 0, np.abs(p[:, 0])-(26*k+.075*(J['UPPER_L'][1]-p[:, 1])), 60)], 9.5*k)
    pins = lambda p: .22*ss(118*k, 84*k, np.abs(p[:, 0]))*ss(J['UPPER_L'][1]-12*k, J['UPPER_L'][1]+16*k, p[:, 1])+.10*ss(.22, .28, arm(form, p)[1])
    return garment(form, name, v, f, .015, (8.5, 1.5, 1, .55), pins, [*hexed(colour), KIND['denim'], .78], pieces=cloth_pieces, rim=1.5)

def cardigan(form, name, colour, reach=.5):
    J, k = form.J, form.k; hem = J['HIPS'][1]-95*k
    def ease(p):
        s, e, _, _ = arm(form, p); on = ss(-.05, .35, s)
        body = 11*k+10*k*ss(J['CHEST'][1]+60*k, J['SPINE'][1]+20*k, p[:, 1])+6*k*ss(J['SPINE'][1], hem, p[:, 1])
        return body*(1-on)+on*(17*k+5*k*ss(.5, 1, s)-4*k*ss(reach-.25, reach, e))
    v, f = cut(form, bounds(form, hem-40, J['NECK'][1]+90*k), ease, 18*k, [
        lambda p: p[:, 1]-hem, neckline(form, 70*k, 90*k, 52*k, J['CHEST'][1]+20*k), cuff(form, reach),
        lambda p: np.where(p[:, 2] > 0, np.abs(p[:, 0])-(40*k+.05*(J['UPPER_L'][1]-p[:, 1])), 60)], 10*k)
    pins = lambda p: .22*ss(112*k, 80*k, np.abs(p[:, 0]))*ss(J['UPPER_L'][1]-12*k, J['UPPER_L'][1]+16*k, p[:, 1])+.10*ss(reach-.08, reach-.02, arm(form, p)[1])
    def bands(form, p, d):
        w = 32*k; n = d < w
        return np.where(n, 3.4*k*np.sqrt(np.clip(1-((d-w/2)/(w/2))**2, 0, 1)), 0), n*1.
    return garment(form, name, v, f, .02, (8.5, .9, 1.15, .6), pins, [*hexed(colour), KIND['knit'], .8], bands=bands, pieces=cloth_pieces, rim=2.4)

LOOKS = {
    'june': lambda F: jeans(F, 'jeans', 0x2a2a35) | tee(F, 'tee', 0x413e3b, (62, 62, 46)) | cardigan(F, 'coat', 0xbea68f),
    'felix': lambda F: jeans(F, 'jeans', 0x2c2b34) | tee(F, 'tee', 0xb78943, (62, 50, 50)) | overshirt(F, 'coat', 0x4f657f),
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
