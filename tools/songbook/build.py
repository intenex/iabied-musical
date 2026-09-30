"""Build the Songbook page (all lyrics + Suno prompts, copy buttons) from songs/*/lyrics.md.
   python3 tools/songbook/build.py <out.html>"""
import glob, html, json, re, sys

ACTS = {1: 'Overture', 2: 'Act I · Nonhuman Minds', 10: 'Act II · One Extinction Scenario', 13: 'Act III · Facing the Challenge', 19: 'Finale'}

def act_for(n):
    if n == 1: return 'Overture'
    if n <= 9: return 'Act I · Nonhuman Minds'
    if n <= 12: return 'Act II · One Extinction Scenario'
    if n <= 18: return 'Act III · Facing the Challenge'
    return 'Finale'

def block(md, label):
    m = re.search(r'\*\*' + re.escape(label) + r'\*\*\n```\n(.*?)\n```', md, re.S)
    return m.group(1).strip() if m else ''

songs = []
for f in sorted(glob.glob('songs/[0-9][0-9]-*/lyrics.md')):
    md = open(f, encoding='utf-8').read()
    n = int(f.split('/')[1][:2])
    title = re.search(r'^# \d+ · (.+)$', md, re.M).group(1).strip()
    meta = re.search(r'^\*\*(.+?)\*\*\s*$', md, re.M).group(1)
    persona = re.search(r'^\*\*(Persona origin:.*?|.*persona.*?)\*\*\s*$', md, re.M | re.I)
    lands = re.search(r'## What it has to land\n(.*?)\n## ', md, re.S)
    land_items = [re.sub(r'^\s*-\s*', '', l).strip() for l in (lands.group(1).strip().split('\n') if lands else []) if l.strip().startswith(('-', '1', '2', '3', '4'))]
    hook = re.search(r'## Hook\n> (.+)', md)
    settings = re.search(r'\*\*Settings:\*\*\s*(.+)', md)
    songs.append({
        'n': n, 'title': title, 'act': act_for(n), 'meta': meta.replace('★ ', ''),
        'persona': persona.group(1) if persona and persona.group(1) != meta else '',
        'lands': land_items, 'hook': hook.group(1).strip() if hook else '',
        'style': block(md, 'Style of Music'), 'exclude': block(md, 'Exclude Styles'),
        'settings': settings.group(1).strip() if settings else '', 'lyrics': block(md, 'Lyrics'),
    })

def md_inline(s):
    s = html.escape(s)
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    s = re.sub(r'\*(.+?)\*', r'<i>\1</i>', s)
    return s

def lyric_html(txt):
    out = []
    for line in txt.split('\n'):
        t = line.strip()
        if not t:
            out.append('<span class="gap"></span>')
        elif re.fullmatch(r'\[.*\]', t):
            out.append(f'<span class="tag">{html.escape(t[1:-1])}</span>')
        elif re.fullmatch(r'\(.*\)', t):
            out.append(f'<span class="bk">{html.escape(t)}</span>')
        else:
            out.append(f'<span class="ln">{html.escape(line)}</span>')
    return '\n'.join(out)

cards = []
index = {}
for s in songs:
    sid = f's{s["n"]:02d}'
    index.setdefault(s['act'], []).append(f'<a href="#{sid}"><span class="ix">{s["n"]:02d}</span>{html.escape(s["title"])}</a>')
    lands = ''.join(f'<li>{md_inline(x)}</li>' for x in s['lands'][:6])
    cards.append(f'''
<section class="song" id="{sid}">
  <header class="song-h">
    <div class="num">No. {s["n"]:02d}</div>
    <div class="song-t">
      <h2>{html.escape(s["title"])}</h2>
      <p class="meta">{md_inline(s["meta"])}</p>
      {f'<p class="meta persona">{md_inline(s["persona"])}</p>' if s["persona"] else ''}
    </div>
  </header>
  {f'<blockquote class="hook">{md_inline(s["hook"].strip("*_ "))}</blockquote>' if s["hook"] else ''}
  <details class="lands"><summary>What it has to land</summary><ul>{lands}</ul></details>
  <div class="field">
    <div class="fh"><span class="fl">Style of Music</span><span class="count">{len(s["style"])} chars</span><button class="copy" type="button" data-copy="{sid}-style">Copy style</button></div>
    <p class="box" id="{sid}-style">{html.escape(s["style"])}</p>
  </div>
  <div class="field two">
    <div class="half">
      <div class="fh"><span class="fl">Exclude Styles</span><button class="copy" type="button" data-copy="{sid}-ex">Copy</button></div>
      <p class="box small" id="{sid}-ex">{html.escape(s["exclude"])}</p>
    </div>
    <div class="half">
      <div class="fh"><span class="fl">Settings</span></div>
      <p class="box small plain">{md_inline(s["settings"])}</p>
    </div>
  </div>
  <div class="field">
    <div class="fh"><span class="fl">Lyrics</span><span class="count">{len(s["lyrics"])} chars</span><button class="copy" type="button" data-copy="{sid}-lyr">Copy lyrics</button></div>
    <pre class="lyrics" id="{sid}-lyr-view">{lyric_html(s["lyrics"])}</pre>
    <textarea class="raw" id="{sid}-lyr" readonly aria-hidden="true" tabindex="-1">{html.escape(s["lyrics"])}</textarea>
  </div>
  <a class="top" href="#top">Back to the index</a>
</section>''')

index_html = ''.join(f'<div class="act"><h3>{html.escape(a)}</h3><nav>{"".join(v)}</nav></div>' for a, v in index.items())

page = open('tools/songbook/template.html', encoding='utf-8').read()
page = page.replace('{{INDEX}}', index_html).replace('{{SONGS}}', '\n'.join(cards)).replace('{{COUNT}}', str(len(songs)))
open(sys.argv[1], 'w', encoding='utf-8').write(page)
print('songs', len(songs), 'bytes', len(page))
