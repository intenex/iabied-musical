#!/usr/bin/env python3
"""Fit an anatomical body (GNM Body, Google, Apache 2.0) to each performer's skeleton.

    ref/gnm/venv/bin/python show/figure/body.py            all four
    ref/gnm/venv/bin/python show/figure/body.py felix      one

Reads out/figure/rigs.json (show/figure/rigs.cpp prints it) and ref/gnm/model/gnm_body.npz.
Millimetres, +Y up, +Z out of the face, +X the actor's left, arms held out at the model's own 45 degrees.
"""
import json, sys, numpy as np
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BONES = ['HIPS','SPINE','CHEST','NECK','HEAD','CLAV_L','UPPER_L','ELBOW_L','WRIST_L','CLAV_R','UPPER_R','ELBOW_R','WRIST_R',
         'THIGH_L','KNEE_L','FOOT_L','THIGH_R','KNEE_R','FOOT_R']
# shoulder: half the distance between the shoulder joints. upper, fore: the arm. body: strengths of the model's first shape axes
# (slim to stout, masculine to feminine, …). drop: how far the shoulders sit below the old rig's. across: girth of each part against the model's.
BUILD = {
    'june':   dict(shoulder=133, drop=9, upper=232, fore=200, body=[-1.75, -.1, -.4, 0], across=dict(torso=.79, neck=.80, arm=.80, leg=.80, hips=.79)),
    'felix':  dict(shoulder=157, drop=17, upper=247, fore=212, body=[-.75, -1.5, .4, 0], across=dict(torso=.86, neck=.90, arm=.88, leg=.86, hips=.86)),
    'okafor': dict(shoulder=150, drop=12, upper=236, fore=203, body=[1.25, -.7, .2, 0], across=dict(torso=.84, neck=.86, arm=.80, leg=.80, hips=.82)),
    'ada':    dict(shoulder=93, drop=6, upper=152, fore=131, body=[-.9, -1.3, 0, 0], across=dict(torso=.60, neck=.60, arm=.60, leg=.60, hips=.60)),
}

TRUNK = {'hips': 0, 'spine_1': 1, 'spine_2': 1, 'spine_3': 2, 'neck': 3, 'head': 4}
LIMB = {'shoulder': 0, 'arm': 1, 'elbow': 5, 'hand': 9, 'leg': 10, 'knee': 14, 'foot': 18, 'toe_base': 18}
BONE_COUNT = 5+2*19
def bone_of(n, names, parent):
    twist = 0
    if '_twist_' in n: n, k = n.split('_twist_'); twist = int(k)
    while True:
        if n in TRUNK: return TRUNK[n]
        side, _, limb = n.partition('_')
        if side in ('left', 'right') and limb in LIMB: return 5+(19 if side == 'right' else 0)+LIMB[limb]+twist
        n = names[parent[names.index(n)]]

def column(v, f, w, low, high, zc, radius, k, rows=16):
    """Take off everything above `low` and grow the neck straight on from the cut."""
    ok = (v[f][:, :, 1] < low).all(1) | (np.abs(v[f][:, :, 0]) > 90*k).any(1)
    f = f[ok]
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 3]], f[:, [3, 0]]]); key = set(map(tuple, e))
    nxt = {a: b for a, b in key if (b, a) not in key and v[a, 1] > low-40*k and abs(v[a, 0]) < 90*k}
    best = []
    while nxt:
        a = next(iter(nxt)); loop = []
        while a in nxt: loop.append(a); a = nxt.pop(a)
        if len(loop) > len(best): best = loop
    ring = np.array(best); m = len(ring); p = v[ring]; a = np.arctan2(p[:, 0], p[:, 2]-zc); V, W, F = [v], [w], [f]; prev = ring; n = len(v)
    head = np.zeros(w.shape[1]); head[4] = 1; neck = np.zeros(w.shape[1]); neck[3] = 1
    for i in range(1, rows+1):
        t = i/rows; y = p[:, 1]+(high-p[:, 1])*t; s = min(1, 3.5*t); s = s*s*(3-2*s); r = np.hypot(p[:, 0], p[:, 2]-zc)*(1-s)+radius(a)*s*(1+.08*t*t)
        lean = zc+.05*(y-low)*(y > low)
        V.append(np.stack([r*np.sin(a), y, lean+r*np.cos(a)], 1)); h = min(1, 4*t); u = np.clip((t-.12)/.6, 0, 1); u = u*u*(3-2*u)*.9
        W.append((w[ring]*(1-h)+neck*h)*(1-u)+head*u)
        now = n+np.arange(m); j = np.roll(np.arange(m), -1); F.append(np.stack([prev[j], prev, now, now[j]], 1)); prev = now; n += m
    v, w, f = np.concatenate(V), np.concatenate(W), np.concatenate(F)
    used = np.unique(f); at = -np.ones(len(v), int); at[used] = np.arange(len(used))
    return v[used], at[f], w[used]
def gnm():
    g = np.load(ROOT/'ref/gnm/model/gnm_body.npz', allow_pickle=False)
    return g

def fit(role, rigs, g):
    b = BUILD[role]
    rig = {k: np.array(v) for k, v in rigs[role]['bones'].items()}
    names = [str(x) for x in g['joint_names']]
    ident = [str(x) for x in g['identity_names']]
    v = g['template_vertex_positions'].astype(float)*1000
    J = g['template_joint_positions'].astype(float)*1000
    i0 = ident.index('body_000')
    for k, s in enumerate(b['body']):
        v += s*1000*g['vertex_identity_basis'][i0+k]
        J += s*1000*g['joint_identity_basis'][i0+k]
    j = {n: J[i] for i, n in enumerate(names)}
    # ---- where every joint of the model goes
    T, A = {}, {}
    o = {k: rig[k][0] for k in rig}
    ac = b['across']
    legx = o['THIGH_L'][0]
    hip = o['HIPS'].copy()
    def seg(name, at, axis, along, across):
        """A joint's new place, and how the flesh around it stretches along and across its bone."""
        axis = axis/np.linalg.norm(axis)
        T[name] = at
        A[name] = across*np.eye(3) + (along-across)*np.outer(axis, axis)
    y = np.array([0, 1., 0])
    # The model's hip joints lie a little under its pelvis joint; the performers' lie level with it.
    thigh_y = o['THIGH_L'][1]
    rise = (o['UPPER_L'][1]-thigh_y)/(j['left_arm'][1]-j['left_leg'][1])
    def torso(n):
        p = j[n]
        return np.array([p[0]*ac['torso'], thigh_y+(p[1]-j['left_leg'][1])*rise, o['CHEST'][2]+(p[2]-j['spine_2'][2])*ac['torso']])
    for n in ('hips', 'spine_1', 'spine_2', 'spine_3'):
        seg(n, torso(n), y, rise, ac['hips'] if n == 'hips' else ac['torso'])
    neck = torso('neck'); seg('neck', neck, y, rise*1.03, ac['neck'])
    seg('head', neck+(j['head']-j['neck'])*np.array([1, rise*1.03, ac['neck']]), y, rise, ac['neck'])
    for s, m in (('left', 1), ('right', -1)):
        S = 'L' if m > 0 else 'R'
        sh = np.array([m*b['shoulder'], o['UPPER_L'][1]-b['drop'], T['spine_3'][2]+(j[s+'_arm'][2]-j['spine_3'][2])*ac['torso']])
        cl = torso(s+'_shoulder')-[0, .55*b['drop'], 0]
        d = j[s+'_arm']-j[s+'_shoulder']
        seg(s+'_shoulder', cl, d, np.linalg.norm(sh-cl)/np.linalg.norm(d), ac['torso'])
        du = j[s+'_elbow']-j[s+'_arm']; df = j[s+'_hand']-j[s+'_elbow']
        seg(s+'_arm', sh, du, b['upper']/np.linalg.norm(du), ac['arm'])
        el = sh+du/np.linalg.norm(du)*b['upper']
        seg(s+'_elbow', el, df, b['fore']/np.linalg.norm(df), ac['arm'])
        wr = el+df/np.linalg.norm(df)*b['fore']
        seg(s+'_hand', wr, df, ac['arm'], ac['arm'])
        th = np.array([m*legx, thigh_y, o['THIGH_L'][2]])
        L1 = np.linalg.norm(o['THIGH_L']-o['KNEE_L']); L2 = np.linalg.norm(o['KNEE_L']-o['FOOT_L'])
        d1 = j[s+'_knee']-j[s+'_leg']; d2 = j[s+'_foot']-j[s+'_knee']
        seg(s+'_leg', th, d1, L1/np.linalg.norm(d1), ac['leg'])
        kn = th+d1/np.linalg.norm(d1)*L1
        seg(s+'_knee', kn, d2, L2/np.linalg.norm(d2), ac['leg'])
        ft = kn+d2/np.linalg.norm(d2)*L2
        seg(s+'_foot', ft, y, ac['leg'], ac['leg'])
        seg(s+'_toe_base', ft+(j[s+'_toe_base']-j[s+'_foot'])*ac['leg'], y, ac['leg'], ac['leg'])
    parent = g['joint_parent_indices']
    for i, n in enumerate(names):          # fingers and eyes ride on the joint above
        if n in T: continue
        p = names[parent[i]]
        T[n] = T[p]+A[p]@(j[n]-j[p]); A[n] = A[p]
    W = g['skinning_weights'].astype(float)
    out = np.zeros_like(v)
    for i, n in enumerate(names):
        w = W[i]; k = w > 0
        out[k] += w[k, None]*(T[n]+(v[k]-j[n])@A[n].T)
    # ---- the performers' own heads sit on this neck, so the model's own is taken off and a
    # plain column runs from its collar up inside them
    y0 = o['NECK'][1]; k = (o['UPPER_L'][1]-o['HIPS'][1])/348.
    ring = out[(np.abs(out[:, 1]-y0) < 5*k) & (np.abs(out[:, 0]) < 62*k)]
    zc = .5*(ring[np.abs(ring[:, 0]) < 9*k][:, 2].max()+ring[np.abs(ring[:, 0]) < 9*k][:, 2].min())
    a = np.arctan2(ring[:, 0], ring[:, 2]-zc); r = np.hypot(ring[:, 0], ring[:, 2]-zc)
    c = np.linalg.lstsq(np.stack([np.ones_like(a), np.cos(a), np.cos(2*a), np.cos(3*a)], 1), np.minimum(r, 60*k*ac['neck']/.8), rcond=None)[0]
    # ---- weights on the engine's bones (rig.hpp): the trunk's five, then for each side a clavicle, the arm in four slices of twist,
    # the forearm in four, the hand, the thigh in four, the shin in four and the foot
    d = [str(x) for x in g['deformation_rig/joint_names']]
    D = g['deformation_rig/skinning_weights']
    w2 = np.zeros((len(v), BONE_COUNT))
    for i, n in enumerate(d):
        w2[:, bone_of(n, names, parent)] += D[i]
    joints = {'HIPS': hip, 'SPINE': o['SPINE'], 'CHEST': o['CHEST'], 'NECK': o['NECK'], 'HEAD': o['HEAD']}
    for s, S in (('left', 'L'), ('right', 'R')):
        joints |= {'CLAV_'+S: T[s+'_shoulder'], 'UPPER_'+S: T[s+'_arm'], 'ELBOW_'+S: T[s+'_elbow'], 'WRIST_'+S: T[s+'_hand'],
                   'THIGH_'+S: T[s+'_leg'], 'KNEE_'+S: T[s+'_knee'], 'FOOT_'+S: T[s+'_foot']}
    axes = {b: np.eye(3) for b in BONES}
    for b in ('HIPS', 'SPINE', 'CHEST', 'NECK', 'HEAD'):
        axes[b] = np.array([x/np.linalg.norm(x) for x in rig[b][1:]])
    un = lambda x: x/np.linalg.norm(x)
    for s, S, m in (('left', 'L', 1), ('right', 'R', -1)):
        # A wrist looks along the fingers with the back of the hand up; a foot looks along the shoe with its sole flat.
        z = un(.5*(T[s+'_hand_index_2']+T[s+'_hand_middle_2'])-T[s+'_hand'])
        thumbward = T[s+'_hand_index_2']-T[s+'_hand_pinky_2']
        y_ = un(m*np.cross(thumbward, z)); axes['WRIST_'+S] = np.array([np.cross(y_, z), y_, z])
        z = T[s+'_toe_base']-T[s+'_foot']; z = un(z*[1, 0, 1]); axes['FOOT_'+S] = np.array([np.cross(y, z), y, z])
    out, quads, w2 = column(out, g['quads'], w2, y0+6*k, o['HEAD'][1]+70*k, zc, lambda a: c[0]+c[1]*np.cos(a)+c[2]*np.cos(2*a)+c[3]*np.cos(3*a), k)
    return dict(v=out, f=quads, w=w2, joints=joints, axes=axes, rest=o, model=T)

if __name__ == '__main__':
    rigs = json.load(open(ROOT/'out/figure/rigs.json'))
    g = gnm()
    for role in (sys.argv[1:] or BUILD):
        r = fit(role, rigs, g)
        np.savez(ROOT/f'out/figure/{role}.npz', v=r['v'], f=r['f'], w=r['w'], j=np.stack([r['joints'][b] for b in BONES]))
        v = r['v']
        print(role, 'height %.0f' % np.ptp(v[:, 1]), 'floor %.0f' % v[:, 1].min(), {k: np.round(r['joints'][k]).tolist() for k in ('CLAV_L', 'UPPER_L', 'ELBOW_L', 'WRIST_L', 'FOOT_L')})
