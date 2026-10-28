"""Night palette pass for the Observatory: remap teal, cyan, steel, violet and lilac colours to the night kit's
blue, bone and night, keeping each colour's perceptual lightness (OKLab L) and alpha.
  python3 palette.py <root> [--apply]
"""
import re, sys, os, math, collections

def srgb_to_lin(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def lin_to_srgb(c):
    c = max(0.0, min(1.0, c))
    v = 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055
    return round(v * 255)
def to_oklab(r, g, b):
    r, g, b = srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b)
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l, m, s = [math.copysign(abs(x) ** (1 / 3), x) for x in (l, m, s)]
    return (0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s)
def from_oklab(L, a, b):
    l = L + 0.3963377774 * a + 0.2158037573 * b
    m = L - 0.1055613458 * a - 0.0638541728 * b
    s = L - 0.0894841775 * a - 1.2914855480 * b
    l, m, s = l ** 3, m ** 3, s ** 3
    return (4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
            -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
            -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)
def lch(rgb):
    L, a, b = to_oklab(*rgb)
    return L, math.hypot(a, b), (math.degrees(math.atan2(b, a)) + 360) % 360
def from_lch(L, C, h):
    lo, hi = 0.0, C
    def rgb_at(c):
        a, b = c * math.cos(math.radians(h)), c * math.sin(math.radians(h))
        return from_oklab(L, a, b)
    def ok(v): return all(-0.0005 <= x <= 1.0005 for x in v)
    if ok(rgb_at(C)): return tuple(lin_to_srgb(x) for x in rgb_at(C))
    for _ in range(30):
        mid = (lo + hi) / 2
        if ok(rgb_at(mid)): lo = mid
        else: hi = mid
    return tuple(lin_to_srgb(x) for x in rgb_at(lo))

BLUE_H = lch((0x3d, 0x7b, 0xff))[2]
BONE_H = lch((0xec, 0xe6, 0xd8))[2]
NIGHT_H = lch((0x06, 0x08, 0x0d))[2]

def remap(rgb):
    L, C, h = lch(rgb)
    if C < 0.025: return None
    if 165 <= h < 238:                      # teal, cyan, mint, sky (greens below 165 stay: plants, leaves)
        if L < 0.36: return (L, min(C, 0.035), NIGHT_H)
        return (L, C * 0.7 if L >= 0.7 else C, BLUE_H)
    if 238 <= h < 275:                      # blues and steel greys
        if C < 0.07:
            return (L, min(C, 0.022), BONE_H) if L >= 0.55 else (L, min(C, 0.035), NIGHT_H)
        return (L, C, BLUE_H)
    if 275 <= h < 335:                      # violet, lilac, purple
        if C >= 0.08:                       # an accent: lifted into the kit's bone, clear of the muted greys, shades kept apart
            return (0.86 + (min(L, 1) - 0.55) * 0.27, min(C * 0.2, 0.025), BONE_H) if L >= 0.55 else (L, min(C * 0.25, 0.03), BONE_H)
        return (L, min(C * 0.2, 0.025), BONE_H) if L >= 0.55 else (L, min(C, 0.035), NIGHT_H)
    return None

# Drawings of real things keep their violets (lavender flowers); a few demos give violet a specific job.
KEEP_VIOLET = ('WishGarden.tsx', 'wish-garden.css')
AMBER_H = lch((0xff, 0xb3, 0x5c))[2]
VIOLET_TO_AMBER = ('GoalNavigationDemo.tsx', 'goal-navigation.css')   # the beacon must differ from the silver dock

def remap_for(rel, rgb):
    L, C, h = lch(rgb)
    name = os.path.basename(rel)
    if 275 <= h < 335 and C >= 0.025:
        if name in KEEP_VIOLET: return None
        if name in VIOLET_TO_AMBER: return (L, max(C, 0.11), AMBER_H)
    return remap(rgb)

HEX = re.compile(r'(?<![\w&/-])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![\w-])')
RGB = re.compile(r'(rgba?)\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(,\s*[0-9.]+%?)?\s*\)')
def parse(h):
    if len(h) in (3, 4): rgb = tuple(int(c * 2, 16) for c in h[:3]); a = h[3] * 2 if len(h) == 4 else ''
    else: rgb = (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)); a = h[6:8] if len(h) == 8 else ''
    return rgb, a

