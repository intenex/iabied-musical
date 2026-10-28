"""Night surface pass for the Observatory: instrument housings become quiet frames like the musical's site.
  - CSS: corner radii of 9-80px become 6px; inset glints, recessed insets and drop shadows go; backdrop blur goes
  - CSS and TSX: cool dark surfaces move toward the night (OKLab L compressed toward #06080d, chroma capped)
  python3 surfacepass.py <root> [--apply]
"""
import re, sys, os, collections, math
sys.path.insert(0, os.path.dirname(__file__))
from palette_lib import lch, from_lch, parse, HEX, NIGHT_H

def darken(rgb):
    L, C, h = lch(rgb)
    if L <= 0.135 or L >= 0.36: return None
    cool = C < 0.025 or 200 <= h < 300
    if not cool: return None
    L2 = 0.13 + (L - 0.13) * 0.6
    return (L2, min(C, 0.02), h if C >= 0.005 else NIGHT_H)

RADIUS = re.compile(r'(border(?:-(?:top|bottom)-(?:left|right))?-radius\s*:\s*)([^;}]+)')
def radius(m):
    vals = m.group(2)
    def one(v):
        n = float(v.group(1))
        return '6px' if 9 <= n <= 80 else v.group(0)
    new = re.sub(r'(\d+(?:\.\d+)?)px', one, vals)
    return m.group(1) + new

def split_shadows(v):
    parts, depth, cur = [], 0, ''
    for ch in v:
        if ch == '(': depth += 1
        if ch == ')': depth -= 1
        if ch == ',' and depth == 0: parts.append(cur); cur = ''
        else: cur += ch
    parts.append(cur)
    return [p.strip() for p in parts if p.strip()]
SHADOW = re.compile(r'(box-shadow\s*:\s*)([^;}]+)')
def shadow(m, stats):
    v = m.group(2).strip()
    imp = ''
    if v.endswith('!important'): v, imp = v[:-10].strip(), ' !important'
    if v in ('none', 'inherit', 'initial', 'unset') or v.startswith('var('): return m.group(0)
    keep = []
    for p in split_shadows(v):
        if p.startswith('inset') or ' inset' in p: continue
        nums = re.findall(r'(-?\d*\.?\d+)(px)?', re.sub(r'#[0-9a-fA-F]+|rgba?\([^)]*\)|var\([^)]*\)|color-mix\([^)]*\)', '', p))
        vals = [float(n[0]) for n in nums]
        if len(vals) >= 3 and abs(vals[1]) >= 4 and vals[2] >= 10: continue   # a drop shadow under a housing
        keep.append(p)
    stats['shadow'] += 1
    return m.group(1) + (', '.join(keep) if keep else 'none') + imp

def css_pass(s, stats):
    s2 = RADIUS.sub(lambda m: (stats.__setitem__('radius', stats['radius'] + 1), radius(m))[1], s)
    s2 = SHADOW.sub(lambda m: shadow(m, stats), s2)
    s2 = re.sub(r'(-webkit-)?backdrop-filter\s*:\s*[^;}]+', lambda m: (m.group(1) or '') + 'backdrop-filter:none', s2)
    return s2

def colour_pass(s, stats):
    def sub(m):
        rgb, a = parse(m.group(1))
        r = darken(rgb)
        if r is None: return m.group(0)
        stats['dark'] += 1
        return '#%02x%02x%02x' % from_lch(*r) + a.lower()
    return HEX.sub(sub, s)

def main():
    root = sys.argv[1]; apply = '--apply' in sys.argv
    skip = ('home-cinema' + os.sep, 'HumanFuture', 'human-future', 'fixtures' + os.sep, 'night-theme.css', 'BackstageBar', 'RoomSkeleton', 'copy' + os.sep)
    stats = collections.Counter(); files = 0
    for dp, dn, fn in os.walk(root):
        for f in fn:
            if not f.endswith(('.css', '.tsx', '.ts')): continue
            p = os.path.join(dp, f); rel = os.path.relpath(p, root)
            if any(x in rel for x in skip): continue
            src = open(p, encoding='utf8').read()
            dst = colour_pass(src, stats)
            if f.endswith('.css'): dst = css_pass(dst, stats)
            if dst != src:
                files += 1
                if apply: open(p, 'w', encoding='utf8').write(dst)
    print('files', files, dict(stats))
main()
