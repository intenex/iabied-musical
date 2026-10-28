"""Night pass for the rooms' interface greens: the pale mint and sage tints of text, lines and chosen-state
fills become bone, like the kit's reading type. Saturated greens (plants, leaves) and the stylesheets that
draw scenes keep their greens.
  python3 greenpass.py <root> [--apply]
"""
import sys, os, collections
sys.path.insert(0, os.path.dirname(__file__))
from palette_lib import lch, from_lch, parse, HEX, BONE_H, NIGHT_H

SCENES = ('wish-garden.css', 'home-city-walk.css', 'home-route-illustration.css', 'build-teaching-scene.css', 'experiment-scenes.css',
          'luminous-field.css', 'neuron-signal-scene.css', 'sock-pair-scene.css', 'courier-neighborhood.css', 'incident-action-scene.css',
          'human-future-story.css', 'human-future-cinema.css')

def remap(rgb):
    L, C, h = lch(rgb)
    if not (100 <= h < 165) or C < 0.025 or C >= 0.075: return None
    if L >= 0.5: return (L, min(C * 0.3, 0.02), BONE_H)
    return (L, min(C, 0.02), NIGHT_H)

def main():
    root = sys.argv[1]; apply = '--apply' in sys.argv
    stats = collections.Counter(); files = 0
    for dp, dn, fn in os.walk(root):
        for f in fn:
            if not f.endswith('.css') or f in SCENES or f == 'night-theme.css' or 'home-cinema' in dp: continue
            p = os.path.join(dp, f)
            src = open(p, encoding='utf8').read()
            def sub(m):
                rgb, a = parse(m.group(1)); r = remap(rgb)
                if r is None: return m.group(0)
                stats['green'] += 1
                return '#%02x%02x%02x' % from_lch(*r) + a.lower()
            dst = HEX.sub(sub, src)
            if dst != src:
                files += 1
                if apply: open(p, 'w', encoding='utf8').write(dst)
    print('files', files, dict(stats))
main()
