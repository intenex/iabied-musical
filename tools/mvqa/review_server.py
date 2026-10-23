#!/usr/bin/env python3
"""The user's local review site for the music videos: every film's current render in both aspects, the release beside
it, each film's before/after clip pairs, and a feedback box that saves notes (with the video's time) to disk.

    python3 tools/mvqa/review_server.py [port]        (default 8765) -> http://127.0.0.1:8765/

Serves out/review/mv/ (the clip pairs, the whole-film renders, current/ from tools/mvqa/renderall.sh) and
public/films/ (the releases, under /release/). The page asks /api/films which renders exist, so it stays current while
renderall.sh is still running (reload the page).

Feedback: POST /api/feedback saves to out/review/mv/feedback.jsonl (one note per line) and rewrites
out/review/mv/feedback.md (grouped by film, with times). The next session reads feedback.md and routes each note.
Stdlib only."""
import json, os, re, sys, time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import unquote, urlparse

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MV = os.path.join(ROOT, 'out', 'review', 'mv')
CUR = os.path.join(MV, 'current')
REL = os.path.join(ROOT, 'public', 'films')
FB = os.path.join(MV, 'feedback.jsonl')
FB_MD = os.path.join(MV, 'feedback.md')
sys.path.insert(0, os.path.dirname(__file__))


def films():
    import subprocess
    out = subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), 'films.py')], capture_output=True, text=True)
    return json.loads(out.stdout)


FILMS = films()
ACTS = {'overture': 'Overture', 'act1': 'Act I · Nonhuman Minds', 'act2': 'Act II · One Extinction Scenario',
        'act3': 'Act III · Facing the Challenge', 'finale': 'Finale'}


def pairs_for(nn):
    """the film's before/after clip pairs from out/review/mv/<NN>.txt: [(stem, sentence)]"""
    p = os.path.join(MV, f'{nn}.txt')
    if not os.path.exists(p):
        return []
    res = []
    for line in open(p, encoding='utf-8'):
        if '|' not in line:
            continue
        stem, sent = [s.strip() for s in line.split('|', 1)]
        stem = re.sub(r'-(before|after)(\.mp4)?$', '', stem)
        if os.path.exists(os.path.join(MV, stem + '-after.mp4')):
            res.append({'stem': stem, 'text': sent, 'before': os.path.exists(os.path.join(MV, stem + '-before.mp4'))})
    return res


def state():
    sha = open(os.path.join(CUR, 'SHA')).read().strip() if os.path.exists(os.path.join(CUR, 'SHA')) else ''
    # renderall.log: a 'start NN id tag' with no later 'done'/'FAIL' for it is rendering now (render.ts writes the mp4 only at the end)
    busy = set()
    log = os.path.join(CUR, 'logs', 'renderall.log')
    if os.path.exists(log):
        for line in open(log):
            w = line.split()
            if len(w) >= 5 and w[1] in ('start', 'done', 'FAIL'):
                (busy.add if w[1] == 'start' else busy.discard)((w[2], w[4]))
    res = []
    for f in FILMS:
        nn = f"{f['n']:02d}"
        d = dict(f, nn=nn, act_name=ACTS.get(f['act'], f['act']))
        for tag in ('720p', '720x1280'):
            cur = f"{nn}-{f['id']}-{tag}.mp4"
            new = f"{f['id']}-new-{tag}.mp4"
            if os.path.exists(os.path.join(CUR, cur)):
                d[tag] = {'src': 'current/' + cur, 'kind': 'current', 'note': f'fresh render of {sha[:8]}'}
            elif os.path.exists(os.path.join(MV, new)):
                d[tag] = {'src': new, 'kind': 'new', 'note': 'the builder\'s last render (a fresh one is on its way)'}
            elif os.path.exists(os.path.join(REL, f"{f['id']}-{tag}.mp4")):
                d[tag] = {'src': f"release/{f['id']}-{tag}.mp4", 'kind': 'release', 'note': 'the released film (not yet re-rendered)'}
            rel = f"{f['id']}-{tag}.mp4"
            if os.path.exists(os.path.join(REL, rel)):
                d['release_' + tag] = 'release/' + rel
        d['rendering'] = [t for t in ('720p', '720x1280') if (nn, t) in busy]
        d['pairs'] = pairs_for(nn)
        res.append(d)
    return {'sha': sha, 'films': res, 'feedback': read_feedback()}


def read_feedback():
    if not os.path.exists(FB):
        return []
    out = []
    for line in open(FB, encoding='utf-8'):
        line = line.strip()
        if line:
            try:
                out.append(json.loads(line))
            except json.JSONDecodeError:
                pass
    return out


def write_md(notes):
    by = {}
    for n in notes:
        if n.get('deleted'):
            continue
        by.setdefault(n.get('film', '?'), []).append(n)
    lines = ['# The user\'s feedback on the music videos (from the local review site)', '',
             'Written by tools/mvqa/review_server.py; each note has the film, the aspect, the time in the video and what '
             'the user saw. The raw log is feedback.jsonl beside this file. Route each note to the film\'s builder.', '']
    for f in FILMS:
        nn = f"{f['n']:02d}"
        ns = by.get(nn)
        if not ns:
            continue
        lines.append(f"## {nn} {f['title']}")
        for n in sorted(ns, key=lambda n: (n.get('aspect', ''), n.get('t') if n.get('t') is not None else -1)):
            t = n.get('t')
            ts = f"{int(t // 60)}:{t % 60:05.2f} ({t:.2f} s)" if isinstance(t, (int, float)) else 'whole film'
            lines.append(f"- [{n.get('aspect', '')} · {ts} · {n.get('src', '')}] {n.get('text', '').strip()}  _(saved {n.get('at', '')})_")
        lines.append('')
    if 'general' in by:
        lines.append('## General')
        for n in by['general']:
            lines.append(f"- {n.get('text', '').strip()}  _(saved {n.get('at', '')})_")
    open(FB_MD, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')


class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=MV, **k)

    def log_message(self, fmt, *args):
        pass

    def translate_path(self, path):
        p = unquote(urlparse(path).path)
        if p.startswith('/release/'):
            f = os.path.normpath(os.path.join(REL, p[len('/release/'):]))
            return f if f.startswith(REL) else REL
        return super().translate_path(path)

    def send_head(self):
        """files with HTTP Range support (video seeking needs 206 Partial Content)"""
        rng = self.headers.get('Range')
        path = self.translate_path(self.path)
        if not rng or not os.path.isfile(path):
            return super().send_head()
        m = re.match(r'bytes=(\d*)-(\d*)', rng)
        size = os.path.getsize(path)
        if not m:
            return super().send_head()
        a, b = m.groups()
        if a == '':
            start, end = max(0, size - int(b)), size - 1
        else:
            start, end = int(a), min(size - 1, int(b) if b else size - 1)
        if start >= size:
            self.send_response(416)
            self.send_header('Content-Range', f'bytes */{size}')
            self.end_headers()
            return None
        f = open(path, 'rb')
        f.seek(start)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length', str(end - start + 1))
        self._remaining = end - start + 1
        self.end_headers()
        return f

    def copyfile(self, source, outputfile):
        n = getattr(self, '_remaining', None)
        if n is None:
            return super().copyfile(source, outputfile)
        self._remaining = None
        try:
            while n > 0:
                buf = source.read(min(1 << 20, n))
                if not buf:
                    break
                outputfile.write(buf)
                n -= len(buf)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def end_headers(self):
        # tell the browser it may seek (ask for byte ranges); the 206 path has already said so
        if getattr(self, '_remaining', None) is None:
            self.send_header('Accept-Ranges', 'bytes')
        super().end_headers()

    def send_json(self, obj, code=200):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(b)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        p = urlparse(self.path).path
        if p == '/api/films':
            return self.send_json(state())
        if p in ('/', '/index.html'):
            b = PAGE.encode()
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(b)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(b)
            return
        if p == '/pairs':
            self.path = '/index.html'
            return super().do_GET()
        return super().do_GET()

    def do_POST(self):
        p = urlparse(self.path).path
        n = int(self.headers.get('Content-Length') or 0)
        try:
            body = json.loads(self.rfile.read(n) or b'{}')
        except json.JSONDecodeError:
            return self.send_json({'error': 'bad json'}, 400)
        if p == '/api/feedback':
            note = {k: body.get(k) for k in ('film', 'aspect', 't', 'text', 'src')}
            if not (note.get('text') or '').strip():
                return self.send_json({'error': 'empty'}, 400)
            note['id'] = f"{time.time():.3f}"
            note['at'] = time.strftime('%Y-%m-%d %H:%M:%S UTC', time.gmtime())
            with open(FB, 'a', encoding='utf-8') as fh:
                fh.write(json.dumps(note) + '\n')
            write_md(read_feedback())
            return self.send_json(note)
        if p == '/api/feedback/delete':
            with open(FB, 'a', encoding='utf-8') as fh:
                fh.write(json.dumps({'delete': body.get('id')}) + '\n')
            notes = read_feedback()
            gone = {n['delete'] for n in notes if 'delete' in n}
            write_md([n for n in notes if 'delete' not in n and n.get('id') not in gone])
            return self.send_json({'ok': True})
        return self.send_json({'error': 'not found'}, 404)


PAGE = r'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Music Video Review</title>
<style>
:root{--bg:#0f0f12;--panel:#18181d;--ink:#ecebe6;--dim:#9a988f;--line:#2a2a31;--acc:#e8b04a;--ok:#7fc08a;--warn:#e07a5f}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
header{position:sticky;top:0;z-index:5;background:rgba(15,15,18,.94);backdrop-filter:blur(6px);border-bottom:1px solid var(--line);padding:10px 16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap}
h1{font-size:17px;margin:0;font-weight:650}header .meta{color:var(--dim);font-size:13px}
nav{display:flex;gap:6px;flex-wrap:wrap}nav a{color:var(--dim);text-decoration:none;font-size:13px;padding:2px 7px;border:1px solid var(--line);border-radius:5px}nav a:hover{color:var(--ink)}
main{max-width:1500px;margin:0 auto;padding:12px 16px 80px}
h2.act{font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:var(--acc);margin:28px 0 8px}
.film{background:var(--panel);border:1px solid var(--line);border-radius:10px;margin:12px 0;padding:14px}
.film h3{margin:0 0 4px;font-size:18px}.film h3 .n{color:var(--dim);font-weight:500;margin-right:6px}
.badges{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 10px}.b{font-size:12px;padding:1px 7px;border-radius:9px;border:1px solid var(--line);color:var(--dim)}
.b.current{color:var(--ok);border-color:#3a5a40}.b.new{color:var(--acc);border-color:#5a4a2a}.b.release{color:var(--warn);border-color:#5a3a30}
.row{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:14px}@media(max-width:900px){.row{grid-template-columns:1fr}}
.player video{width:100%;background:#000;border-radius:6px;display:block;max-height:78vh}
.tabs{display:flex;gap:6px;margin-bottom:6px;flex-wrap:wrap}.tabs button{background:#222229;color:var(--ink);border:1px solid var(--line);border-radius:6px;padding:4px 10px;cursor:pointer;font-size:13px}
.tabs button.on{background:var(--acc);color:#111;border-color:var(--acc)}
.fb textarea{width:100%;min-height:84px;background:#111115;color:var(--ink);border:1px solid var(--line);border-radius:6px;padding:8px;font:inherit}
.fb .acts{display:flex;gap:6px;margin:6px 0;flex-wrap:wrap}.fb button{background:#26262d;color:var(--ink);border:1px solid var(--line);border-radius:6px;padding:5px 10px;cursor:pointer;font-size:13px}
.fb button.primary{background:var(--acc);color:#111;border-color:var(--acc)}
.notes{list-style:none;padding:0;margin:8px 0 0;max-height:300px;overflow:auto}.notes li{border-top:1px solid var(--line);padding:6px 0;font-size:13.5px}
.notes .t{color:var(--acc);cursor:pointer;margin-right:6px;font-variant-numeric:tabular-nums}.notes .x{float:right;color:var(--dim);cursor:pointer;border:0;background:none}
details{margin-top:10px}summary{cursor:pointer;color:var(--dim);font-size:13.5px}
.pairs{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr));gap:12px;margin-top:8px}
.pair{border:1px solid var(--line);border-radius:8px;padding:8px}.pair p{margin:0 0 6px;font-size:13.5px}.pair .vids{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.pair video{width:100%;background:#000;border-radius:4px}.pair small{color:var(--dim)}
.hint{color:var(--dim);font-size:13px;margin:6px 0 0}.saved{color:var(--ok);font-size:12px;margin-left:6px}
.general{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:14px;margin:14px 0}
</style></head><body>
<header><h1>Music Video Review</h1><span class="meta" id="meta"></span><nav id="nav"></nav></header>
<main>
<p class="hint">Each film plays its newest render. Switch between 16:9 and 9:16, or compare with the released version. To leave a note: pause where you see something, type, and press <b>Save note at this time</b> (or Ctrl/⌘+Enter). Notes save to <code>out/review/mv/feedback.md</code> for the next session to act on. A film marked <i>builder's last render</i> or <i>release</i> is still waiting for its fresh render, so reload later.</p>
<div class="general fb"><b>General feedback</b> (anything not tied to one film)<textarea id="gen"></textarea><div class="acts"><button class="primary" onclick="saveGeneral()">Save</button><span id="gensaved" class="saved"></span></div><ul class="notes" id="gennotes"></ul></div>
<div id="films"></div>
<p class="hint"><a href="/pairs" style="color:var(--acc)">All before/after clip pairs, as one page</a></p>
</main>
<script>
let S=null;const el=(t,a={},...c)=>{const e=document.createElement(t);for(const[k,v]of Object.entries(a)){if(k.startsWith('on'))e[k]=v;else if(k==='html')e.innerHTML=v;else e.setAttribute(k,v)}for(const x of c)if(x!=null)e.append(x);return e};
const fmt=t=>t==null?'whole':Math.floor(t/60)+':'+(t%60).toFixed(1).padStart(4,'0');
async function load(){S=await (await fetch('/api/films')).json();render()}
function notesFor(nn){return live().filter(n=>n.film===nn)}
function live(){const gone=new Set(S.feedback.filter(n=>n.delete).map(n=>n.delete));return S.feedback.filter(n=>!n.delete&&!gone.has(n.id))}
async function post(u,b){return (await fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})).json()}
async function saveGeneral(){const ta=document.getElementById('gen');if(!ta.value.trim())return;const n=await post('/api/feedback',{film:'general',text:ta.value});S.feedback.push(n);ta.value='';document.getElementById('gensaved').textContent='saved';drawGeneral()}
function drawGeneral(){const ul=document.getElementById('gennotes');ul.innerHTML='';for(const n of notesFor('general'))ul.append(el('li',{},n.text,el('button',{class:'x',title:'delete',onclick:async()=>{await post('/api/feedback/delete',{id:n.id});S.feedback.push({delete:n.id});drawGeneral()}},'×')))}
function render(){
 const done=S.films.reduce((a,f)=>a+(f['720p']?.kind==='current')+(f['720x1280']?.kind==='current'),0);
 document.getElementById('meta').textContent=(S.sha?'fresh renders from '+S.sha.slice(0,8)+': '+done+' of 38 ready':'');
 const nav=document.getElementById('nav');nav.innerHTML='';for(const f of S.films)nav.append(el('a',{href:'#f'+f.nn,title:f.title},f.nn));
 const root=document.getElementById('films');root.innerHTML='';let act='';
 for(const f of S.films){if(f.act!==act){act=f.act;root.append(el('h2',{class:'act'},f.act_name))}root.append(card(f))}
 drawGeneral();
}
function card(f){
 const c=el('section',{class:'film',id:'f'+f.nn});
 c.append(el('h3',{},el('span',{class:'n'},'No. '+f.nn),f.title));
 const bd=el('div',{class:'badges'});for(const tag of['720p','720x1280']){const v=f[tag];bd.append(el('span',{class:'b '+(v?v.kind:'')},(tag==='720p'?'16:9':'9:16')+': '+(v?(v.kind==='current'?'fresh render':v.kind==='new'?"builder's last render":'release'):'none')))}
 if(f.rendering.length)bd.append(el('span',{class:'b'},'rendering now: '+f.rendering.map(t=>t==='720p'?'16:9':'9:16').join(', ')));
 c.append(bd);
 const row=el('div',{class:'row'});const pl=el('div',{class:'player'});const vid=el('video',{controls:'',preload:'metadata',playsinline:''});
 let cur={aspect:'16:9',which:'new'};
 const tabs=el('div',{class:'tabs'});
 const opts=[['16:9','new','16:9 new'],['9:16','new','9:16 new'],['16:9','rel','16:9 release'],['9:16','rel','9:16 release']];
 const setv=(a,w)=>{const tag=a==='16:9'?'720p':'720x1280';const src=w==='rel'?f['release_'+tag]:f[tag]?.src;if(!src)return;const t=vid.currentTime;const same=cur.aspect===a;cur={aspect:a,which:w};vid.src='/'+src;if(same&&t)vid.currentTime=t;vid.style.maxWidth=a==='9:16'?'420px':'';vid.style.margin=a==='9:16'?'0 auto':'';for(const b of tabs.children)b.classList.toggle('on',b.dataset.k===a+w)};
 for(const[a,w,l]of opts){const tag=a==='16:9'?'720p':'720x1280';if(w==='rel'?!f['release_'+tag]:!f[tag])continue;const b=el('button',{onclick:()=>setv(a,w)},l);b.dataset.k=a+w;tabs.append(b)}
 pl.append(tabs,vid);setTimeout(()=>setv('16:9','new'),0);
 const fb=el('div',{class:'fb'});const ta=el('textarea',{placeholder:'What should change? Pause on the moment first; the time is saved with the note.'});
 const ul=el('ul',{class:'notes'});const sv=el('span',{class:'saved'});
 const draw=()=>{ul.innerHTML='';for(const n of notesFor(f.nn))ul.append(el('li',{},el('span',{class:'t',title:'jump here',onclick:()=>{if(n.t!=null){if(n.aspect&&n.aspect!==cur.aspect)setv(n.aspect,'new');vid.currentTime=n.t;vid.scrollIntoView({block:'center'})}}},(n.aspect||'')+' '+fmt(n.t)),n.text,el('button',{class:'x',title:'delete',onclick:async()=>{await post('/api/feedback/delete',{id:n.id});S.feedback.push({delete:n.id});draw()}},'×')))};
 const save=async(whole)=>{if(!ta.value.trim())return;const n=await post('/api/feedback',{film:f.nn,aspect:cur.aspect,t:whole?null:Math.round(vid.currentTime*100)/100,text:ta.value,src:vid.getAttribute('src')});S.feedback.push(n);ta.value='';sv.textContent='saved';setTimeout(()=>sv.textContent='',2500);draw()};
 ta.onkeydown=e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();save(false)}};
 fb.append(el('b',{},'Notes'),ta,el('div',{class:'acts'},el('button',{class:'primary',onclick:()=>save(false)},'Save note at this time'),el('button',{onclick:()=>save(true)},'Save for the whole film'),sv),ul);draw();
 row.append(pl,fb);c.append(row);
 if(f.pairs.length){const d=el('details',{},el('summary',{},'What changed: '+f.pairs.length+' before/after pairs'));const g=el('div',{class:'pairs'});
  for(const p of f.pairs){g.append(el('div',{class:'pair'},el('p',{},p.text),el('div',{class:'vids'},p.before?el('div',{},el('small',{},'before'),el('video',{controls:'',preload:'none',src:'/'+p.stem+'-before.mp4'})):el('div'),el('div',{},el('small',{},'after'),el('video',{controls:'',preload:'none',src:'/'+p.stem+'-after.mp4'})))))}
  d.append(g);c.append(d)}
 return c;
}
load();
</script></body></html>'''

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    if os.path.exists(FB):
        write_md(read_feedback())
    print(f'review site: http://127.0.0.1:{port}/  (serving {MV})', flush=True)
    ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
