#!/usr/bin/env python3
"""Draft a cue sheet for each scene from the script's own directions.

  python3 show/june-felix/acting/draft.py 01 02      write the sheets that don't exist yet
  python3 show/june-felix/acting/draft.py --force 01 write over one that does

The script tags nearly every phrase with a feeling. This turns the tags into
moods, and picks the word in each phrase where the head should land. A draft is
a starting point: the sheets are edited by hand afterwards, so an existing sheet
is never replaced without --force.
"""
import json, pathlib, random, re, sys
HERE = pathlib.Path(__file__).parent
TIMING = HERE.parents[2] / 'public/show/timing'

MOODS = {  # first match wins; whole tags first, then words inside a tag
 'close to tears':'sad .95','voice catching':'sad .9','voice cracking':'scared .85','voice shaking':'scared .9','holding it together':'sad .8','trying to stay steady':'uneasy .9',
 'a small tired smile':'rueful .9','a tired half-smile':'rueful','a tired smile':'rueful .9','a sad little laugh':'rueful','a tired laugh':'rueful','a tired half-laugh':'rueful','a weak joke':'rueful','weak smile':'rueful .7','a faint smile':'warm .7','a small smile':'warm .8','tired but warm':'warm .8','tired shrug':'tired',
 'the smile fading':'uneasy','dread sinking in':'dread','with quiet dread':'dread','heavy with dread':'dread','almost angry':'sharp .9','angry':'sharp','dead serious':'grim .9','a dry edge':'dry .8','bone-dry':'deadpan',
 'cheesy game-show host voice':'delighted','over-the-top thrilled':'delighted','mock-amazed':'delighted .8','spooky movie-trailer voice':'teasing','mock-serious':'teasing .7','happy to see her':'delighted .8','excited':'delighted .9',
 'pleased with himself':'smug','a little smug':'smug .8','smug':'smug','cocky':'smug','triumphant':'smug','pleased':'smug .7','pouncing':'smug .8','baiting him':'teasing .8','testing him':'pointed .8','testing her':'pointed .8',
 'nervous laugh':'rueful .8','half-laughing':'amused .7','laughing despite himself':'laughing .7','laughing under his breath':'amused','stifling a laugh':'amused','laughing':'laughing','grinning':'amused','a small laugh':'amused .7','a shaky laugh':'rueful','half-joking':'teasing .7',
 'worried for him':'concern','worried':'uneasy','concerned':'concern','frightened':'scared','afraid':'scared .9','scared':'scared','horrified':'scared','haunted':'dread','creeped out':'uneasy','unnerved':'uneasy','shaken':'scared .7','desperate':'pleading','pleading':'pleading','urgent':'insistent .9',
 'like it\'s obvious':'exasperated .6','settling in':'calm','settling back':'smug .5','taking up the challenge':'confident','catching it':'pointed','cutting him off':'sharp .8','cutting in':'pointed','problem solved':'confident','engineer mode':'explaining','an engineer\'s fix':'confident .8','quiet courage':'resolved','catching his breath':'scared .6',
 'deadpan':'deadpan','dry':'dry','wry':'dry','sarcastic':'dry','bitter':'bitter','teasing':'teasing','playful':'teasing .8','playing along':'teasing .7','amused':'amused','delighted':'delighted','breezy':'confident .7','easy':'confident .6','casual':'confident .5','light':'amused .4',
 'fond':'warm','warm':'warm','tender':'tender','kind':'tender .8','gentle':'tender .8','sincere':'earnest .8','honest':'earnest .7','moved':'tender','wistful':'tender .8','hopeful':'hopeful','a little hope':'hopeful .7','hope':'hopeful','perking up':'hopeful','brightening':'hopeful','relieved':'calm','reassuring':'hopeful .7',
 'firm':'firm','stubborn':'firm','certain':'firm .8','emphatic':'insistent .8','insist':'insistent','demanding':'sharp','sharp':'sharp','intense':'firm','intent':'firm .8','pressing':'insistent .8','pushing back':'defensive .8','pointed':'pointed','challenging':'pointed','confident':'confident','fired up':'insistent','passionate':'insistent','determined':'resolved','resolved':'resolved','proud':'proud','rallying':'resolved','steadier':'resolved .8','steady':'steady','even':'steady','final':'steady',
 'explaining':'explaining','storytelling':'explaining','quoting':'explaining .7','reason':'earnest .7','lawyerly':'confident .7','practical':'steady .8','brisk':'explaining','clear':'steady','matter-of-fact':'plain','factual':'plain','flat':'deadpan .7','simpl':'plain','plain':'plain','fair':'calm .8','agreeing':'calm','conceding':'rueful .5','patient':'calm',
 'curious':'curious','intrigued':'curious','puzzled':'curious .8','checking':'curious .7','searching':'curious .8','surprised':'thrown .6','skeptical':'skeptical','unconvinced':'skeptical','doubtful':'skeptical .8','wary':'wary','warily':'wary','dismissive':'smug .6','waving it off':'confident .7','scoffs':'skeptical','unimpressed':'skeptical .7','incredulous':'thrown','baffled':'thrown .8','startled':'thrown','thrown':'thrown','stunned':'stunned','gasps':'stunned','realizing':'dread .8','caught':'thrown .7','sheepish':'rueful .8',
 'thinking':'thinking','thoughtful':'thinking .8','considering':'thinking','remembering':'thinking .7','reading':'thinking .6','trying to understand':'curious','trying to help':'hopeful .7','grasping':'pleading .7','clutching':'hopeful','bargaining':'pleading .6','problem-solving':'thinking','scrolling':'plain','talking fast':'insistent .8','picking up speed':'insistent .7','building':'insistent .7','warming to it':'confident',
 'defensive':'defensive','deflecting':'defensive .6','exasperated':'exasperated','frustrated':'exasperated .8','impatient':'exasperated .7','edgy':'defensive .7','uncomfortable':'uneasy .8','backing off':'uneasy .5','reluctant':'uneasy .6','hesitant':'uneasy .6','faltering':'uneasy','anxious':'uneasy','uneasy':'uneasy','unsettled':'uneasy','nervous':'uneasy .8','eerie':'dread .6','unsure':'uneasy .6','tense':'uneasy',
 'grim':'grim','grave':'grim','serious':'serious','heavy':'grim .8','sorrow':'sad','sad':'sad .8','ashamed':'sad .8','defeated':'sad','lost':'sad .7','hurt':'hurt','vulnerable':'hurt .8','weary':'tired','wearily':'tired','worn out':'tired','exhausted':'tired','rubbing':'tired','tired':'tired','weak':'sad .5','rueful':'rueful','sleepy':'tired','yawn':'tired','grumpy':'exasperated .5','gruff':'plain','grumbling':'plain',
 'calm':'calm','careful':'steady .7','unhurried':'calm','knowing':'warm .5','protective':'concern','open':'earnest .6','mouth full':'plain','chewing':'plain','noticing':'curious','leaning in':'pointed .8','whisper':'uneasy .5',
}
ONLY_VOICE = re.compile(r'^(very |a little |barely |almost )?(quiet|quietly|quieter|hushed|softly|softer|soft|low|slow|slower|slowly|quick|quickly|simply|gently|gentler|automatic|swallows|sighs|pacing|a small|a tired|breathless|barely|voice dropping|voice rising|suddenly loud|keeping (his|her) voice down)( above a whisper| audible| a whisper)?$')
STOP = set("a an the and or but if so of to in on at for with from by as is are was were be been am i you he she it we they me him her us them my your his its our their this that there here what who when how why just like not no do does did don't didn't can can't could would will i'm it's that's you're they're we're have has had than then too very really".split())
NO = {"no","not","never","nobody","nothing","can't","don't","won't","didn't","doesn't","isn't","wasn't","wouldn't","couldn't","none","nope"}

def mood(tag):
    parts = [p.strip().lower() for p in tag.split(',')]
    for p in parts:
        if p in MOODS: return MOODS[p]
    for p in parts:
        for k, v in MOODS.items():
            if k in p: return v
    return None

LISTEN = {  # how each of them takes it, by the speaker's mood
 'JUNE': {'smug':'deadpan','confident':'dry .7','teasing':'dry .8','amused':'dry .8','delighted':'dry','hopeful':'tender .6','defensive':'pointed .6','firm':'steady','insistent':'steady','exasperated':'calm','uneasy':'concern .8','scared':'concern','sad':'tender','skeptical':'calm','curious':'listen','rueful':'warm .6','thrown':'calm','pleading':'concern'},
 'FELIX': {'dry':'amused .45','deadpan':'thrown .4','grim':'dread .8','serious':'uneasy .6','sad':'concern','scared':'concern','tired':'concern .6','pointed':'wary','firm':'wary .8','steady':'listen','dread':'dread','bitter':'uneasy .7','explaining':'curious .7','calm':'listen','tender':'tender .6','warm':'warm .6','plain':'listen'},
}

def draft(name):
    d = json.loads((TIMING / f'book-{name}.json').read_text())
    rng = random.Random(name)
    rows = []
    cast = [s for s in ('JUNE', 'FELIX', 'OKAFOR', 'ADA') if any(l['speaker'] == s for l in d['lines'])]
    last = {}
    for l in d['lines']:
        who = l['speaker']; words = l['words']
        rows.append((l['t0'] - .001, f"\n# {who}: {l['text']}"))
        tags = l.get('tagTimes') or []
        now = None
        for g in tags:
            m = mood(g['tag'])
            if m is None:
                if not all(ONLY_VOICE.match(p.strip().lower()) for p in g['tag'].split(',')): print(name, 'no mood for', g['tag'])
                m = {'JUNE':'serious .8','FELIX':'earnest .7'}.get(who, 'plain') if now is None else None
            if m and m != now:
                rows.append((g['t0'], f"{g['t0']:7.2f} {who:6} {m:16} # {g['tag']}")); now = m
        if now is None:
            now = last.get(who, 'plain'); rows.append((l['t0'], f"{l['t0']:7.2f} {who:6} {now}"))
        last[who] = now
        # land on one word a phrase
        phrase, start = [], 0
        for i, w in enumerate(words):
            phrase.append(w)
            end = i == len(words) - 1 or words[i + 1]['t0'] - w['t1'] > .2 or re.search(r'[.?!]["”]?$', w['text'])
            if not end: continue
            text = [re.sub(r"[^\w']", '', x['text'].lower()) for x in phrase]
            score = [(x['t1'] - x['t0']) * (0 if t in STOP and len(phrase) > 1 else 1) + .02 * k for k, (x, t) in enumerate(zip(phrase, text))]
            best = max(range(len(phrase)), key=lambda k: score[k]); w0 = phrase[best]
            at = w0['t0'] + .32 * (w0['t1'] - w0['t0'])
            last_word = phrase[-1]['text']
            if any(t in NO for t in text) and rng.random() < .62:
                k = next(i for i, t in enumerate(text) if t in NO); rows.append((phrase[k]['t0'], f"{phrase[k]['t0']:7.2f} {who:6} shake {rng.uniform(.6,1):.1f}    # {phrase[k]['text']}"))
            elif last_word.rstrip('"”').endswith('?'):
                rows.append((at, f"{at:7.2f} {who:6} {rng.choice(['tilt','brow','tilt','toss'])} {rng.choice([-1,1,1])*rng.uniform(.7,1):.1f}    # {w0['text']}".replace('brow -','brow ').replace('toss -','toss ')))
            else:
                kind = rng.choices(['nod','press','tilt','brow','toss'], [6,2,1.4,2,1])[0]
                amt = rng.uniform(.6, 1.05) * (rng.choice([-1, 1]) if kind == 'tilt' else 1)
                rows.append((at, f"{at:7.2f} {who:6} {kind} {amt:.1f}    # {w0['text']}"))
            phrase = []
        # the other one listens
        if len(cast) >= 2:
            other = cast[1] if who == cast[0] else cast[0]
            m = LISTEN.get(other, {}).get(now.split()[0], 'listen')
            t = l['t0'] + min(.55, .3 * (l['t1'] - l['t0']))
            rows.append((t, f"{t:7.2f} {other:6} {m}"))
            if l['t1'] - l['t0'] > 2.6:
                t = l['t0'] + rng.uniform(.55, .8) * (l['t1'] - l['t0'])
                rows.append((t, f"{t:7.2f} {other:6} {rng.choice(['nod','tilt','brow'])} .5"))
    rows.sort(key=lambda r: r[0])
    head = (f"# Scene {name}. A mood holds until that person's next one: time, who, mood, amount, ease (seconds).\n"
            "# nod nods shake tilt toss shrug sigh brow press recoil chuckle land on the time given.\n"
            "# The moods and actions are defined in ../intent.hpp.\n")
    opening = ''.join(f"{0:7.2f} {s:6} plain\n" for s in cast)
    return head + opening + '\n'.join(r[1] for r in rows) + '\n'

if __name__ == '__main__':
    names = [a for a in sys.argv[1:] if a != '--force']
    names = names or sorted(p.stem[5:] for p in TIMING.glob('book-*.json'))
    for name in names:
        dest = HERE / f'{name}.cue'
        if dest.exists() and '--force' not in sys.argv: print('kept', dest.name); continue
        dest.write_text(draft(name))
        print('wrote', dest.name)
