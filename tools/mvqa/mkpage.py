#!/usr/bin/env python3
"""The music-video polish pass's review page: out/review/mv/index.html, from each builder's NN.txt
(lines '<clip stem> | <sentence>'; a '-before'/'-after' pair shows side by side) and any whole-film renders
'<slug>-new-720p.mp4' / '<slug>-new-720x1280.mp4'. Run from anywhere: python3 tools/mvqa/mkpage.py"""
import os, re, html, glob
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "out", "review", "mv")
TITLES = {'01': 'Easy Call', '04': 'Go Hard', '07': 'Hopes and Copes', '08': 'Point a Stick', '09': 'Could a Superintelligence Do That?',
  '10': 'Sixteen Hours', '11': 'Sable-Mini', '12': "The World Doesn't End When You Die", '13': 'First Try',
  '14': 'Prompt Critical', '15': 'Lead Into Gold', '16': "I Don't Want to Be Alarmist", '17': 'Ladder in the Dark',
  '18': 'Shut It Down', '19': "Where There's Life", '05': 'Ice Cream', '06': 'Correct Nest'}
SLUGS = {'01': 'easy-call', '04': 'go-hard', '07': 'hopes-and-copes', '08': 'point-a-stick', '09': 'could-a-superintelligence-do-that',
  '10': 'sixteen-hours', '11': 'sable-mini', '12': 'the-world-doesnt-end-when-you-die', '13': 'first-try',
  '14': 'prompt-critical', '15': 'lead-into-gold', '16': 'i-dont-want-to-be-alarmist', '17': 'ladder-in-the-dark',
  '18': 'shut-it-down', '19': 'where-theres-life', '05': 'ice-cream', '06': 'correct-nest'}
def vid(f, port=False):
  return f'<video src="{html.escape(f)}" controls preload="none" playsinline style="width:100%;{"max-width:300px;" if port else ""}"></video>' if os.path.exists(os.path.join(D, f)) else '<div class="miss">(rendering)</div>'
out = []
for n in sorted(TITLES):
  txt = os.path.join(D, f'{n}.txt'); slug = SLUGS[n]
  whole = [f for f in (f'{slug}-new-720p.mp4', f'{slug}-new-720x1280.mp4') if os.path.exists(os.path.join(D, f))]
  if not os.path.exists(txt) and not whole: continue
  out.append(f'<section><h2>No. {n} · {html.escape(TITLES[n])}</h2>')
  if whole:
    out.append('<p><b>The whole film, polished:</b></p><div class="pair">' + ''.join(f'<div>{vid(f, "1280" in f)}<p>{"phone cut" if "1280" in f else "16:9"} · <a href="../../../public/films/{slug}-{"720x1280" if "1280" in f else "720p"}.mp4">the release, to compare</a></p></div>' for f in whole) + '</div>')
  pairs, order = {}, []
  for line in (open(txt).read().splitlines() if os.path.exists(txt) else []):
    if '|' not in line: continue
    stem, sent = [s.strip() for s in line.split('|', 1)]
    key = re.sub(r'-(before|after)$', '', stem); side = 'before' if stem.endswith('-before') else 'after' if stem.endswith('-after') else 'only'
    if key not in pairs: pairs[key] = {}; order.append(key)
    pairs[key][side] = sent
  for key in order:
    p = pairs[key]; port = 'port' in key or '916' in key
    if 'before' in p or 'after' in p:
      out.append(f'<div class="pair"><div>{vid(key + "-before.mp4", port)}<p><b>Before.</b> {html.escape(p.get("before", ""))}</p></div><div>{vid(key + "-after.mp4", port)}<p><b>Now.</b> {html.escape(p.get("after", ""))}</p></div></div>')
    elif os.path.exists(os.path.join(D, key + '-before.mp4')) or os.path.exists(os.path.join(D, key + '-after.mp4')):
      out.append(f'<div class="pair"><div>{vid(key + "-before.mp4", port)}<p><b>Before</b> (the release).</p></div><div>{vid(key + "-after.mp4", port)}<p><b>Now.</b> {html.escape(p["only"])}</p></div></div>')
    else:
      out.append(f'<div>{vid(key + ".mp4", port)}<p>{html.escape(p["only"])}</p></div>')
  out.append('</section>\n')
page = f'''<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Music-video polish</title>
<style>:root{{color-scheme:dark}}body{{font:15px/1.45 -apple-system,system-ui,sans-serif;margin:0 auto;max-width:1300px;padding:16px;background:#111;color:#eee}}p{{color:#bbb;margin:6px 0 14px}}h2{{font-size:18px;margin:28px 0 10px}}section{{border-bottom:1px solid #333;padding-bottom:10px}}.pair{{display:grid;grid-template-columns:1fr 1fr;gap:14px}}@media(max-width:700px){{.pair{{grid-template-columns:1fr}}}}video{{background:#000;border-radius:6px}}.miss{{color:#777;padding:30px;background:#1a1a1a;border-radius:6px}}a{{color:#9cf}}</style></head><body>
<h1>The music-video polish pass</h1><p>Before and after for every fix the builders have landed, film by film (each film's own builder checked each at full size, in both aspects). Whole polished films appear at the top of each section as they finish. Nothing here is released yet: that waits for your word. <a href="../index.html">Back to the review page</a>.</p>
{"".join(out)}</body></html>'''
open(os.path.join(D, 'index.html'), 'w').write(page)
print('wrote', os.path.join(D, 'index.html'))
