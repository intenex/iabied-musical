#!/usr/bin/env python3
"""Manually edit a character-free trailer from existing programmatic films.
Requires FFmpeg and Pillow. No AI calls, original-film changes, or hosted jobs.
Intermediates stay in a task-owned temporary directory under out/.
"""
import argparse, hashlib, json, shutil, subprocess, tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
ROOT = Path(__file__).resolve().parents[2]
FPS = 30
# Frame boundaries track the actual overture's instrumental changes.
SHOTS = [
    dict(name='The question', film='easy', start=16.3, frames=150, crop='1920:780:0:0', card='question'),
    dict(name='Inside the glass', film='easy', start=18.6, frames=91, crop='1920:780:0:0'),
    dict(name='Patterns in the future', film='easy', start=43.4, frames=90, crop='1920:780:0:0'),
    dict(name='Grown, not crafted', film='grown', start=41, frames=227, crop='1920:780:0:90'),
    dict(name='What did we ask for?', film='icecream', start=40.5, frames=112, crop='1920:780:0:0'),
    dict(name='No rewind', film='try', start=39.1, frames=108, timeScale=1.125, crop='1400:570:260:230'),
    dict(name='The reaction', film='pc', start=179.45, frames=108, crop='1920:780:0:90'),
    # Excludes the original tapestry's animal border and old lyric below y820.
    dict(name='The ending is not written', film='life', start=115, frames=164, crop='1920:780:0:40', card='hope'),
    dict(name='Title', frames=274, card='title'),
]

def sha(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''): h.update(block)
    return h.hexdigest()

def make_card(path, kind):
    """Original title artwork; existing film animation remains the attraction."""
    image = Image.new('RGBA', (1920,1080), (0,0,0,0)); draw = ImageDraw.Draw(image)
    fonts = ROOT/'public/fonts/static'
    serif = lambda size: ImageFont.truetype(str(fonts/'Fraunces-300.ttf'),size)
    italic = lambda size: ImageFont.truetype(str(fonts/'Fraunces-300i.ttf'),size)
    sans = lambda size: ImageFont.truetype(str(fonts/'InterTight-500.ttf'),size)
    mono = lambda size: ImageFont.truetype(str(fonts/'MartianMono-300.ttf'),size)
    ivory=(247,238,218,255); gold=(216,181,120,255)
    def center(text,y,font,fill=ivory): draw.text((960,y),text,anchor='mt',font=font,fill=fill)
    if kind=='question':
        for x in range(1920):
            alpha=int(185*(1-x/1920)**.65)
            draw.line((x,150,x,930),fill=(6,12,19,alpha))
        draw.text((135,335),'What if the smartest',font=serif(94),fill=ivory)
        draw.text((135,440),'thing on Earth',font=serif(94),fill=ivory)
        draw.text((135,548),'isn’t us?',font=italic(110),fill=gold)
        draw.text((135,744),'A MUSICAL ABOUT AI',font=mono(25),fill=ivory)
    elif kind=='hope':
        center('The ending isn’t written.',958,italic(58),gold)
    else:
        image=Image.new('RGBA',(1920,1080),(9,17,24,255)); draw=ImageDraw.Draw(image)
        for radius in range(1180,0,-5):
            a=1-radius/1180; color=(int(9+7*a),int(17+6*a),int(24+3*a),255)
            draw.ellipse((960-radius,480-radius*.64,960+radius,480+radius*.64),fill=color)
        draw.line((820,198,1100,198),fill=gold,width=2)
        center('AN ORIGINAL MUSICAL',238,mono(29),gold)
        center('If anyone builds it,',350,serif(126))
        center('everyone dies.',490,italic(145),gold)
        center('19 original songs. One extraordinary night.',720,sans(39))
        center('WATCH THE MUSICAL',862,mono(29))
    image.save(path)

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--ffmpeg',default=shutil.which('ffmpeg') or '/opt/homebrew/bin/ffmpeg')
    args=ap.parse_args(); dest=ROOT/'public/landing'; dest.mkdir(parents=True,exist_ok=True)
    trailer=dest/'musical-trailer.mp4'; preview=dest/'musical-preview.mp4'; poster=dest/'musical-preview.jpg'
    audio=ROOT/'public/show/audio/book-00.m4a'
    for shot in SHOTS:
        if 'film' in shot:
            source=ROOT/f"out/{shot['film']}-3d_final_1920x1080.mp4"
            if not source.is_file(): raise SystemExit(f'Required original missing: {source}')
    if not audio.is_file(): raise SystemExit('The existing overture is required')
    def run(*command): subprocess.run([args.ffmpeg,'-nostdin','-y','-v','error',*command],check=True)
    with tempfile.TemporaryDirectory(prefix='musical-trailer-edit-',dir=ROOT/'out') as tmp:
        work=Path(tmp)
        for kind in ['question','hope','title']: make_card(work/f'{kind}.png',kind)
        segments=[]
        for index,shot in enumerate(SHOTS):
            duration=shot['frames']/FPS; target=work/f'shot-{index:02}.mp4'; inputs=[]
            if 'film' in shot:
                source=ROOT/f"out/{shot['film']}-3d_final_1920x1080.mp4"
                inputs += ['-ss',str(shot['start']),'-t',str(duration),'-i',str(source)]
                base=f"[0:v]crop={shot['crop']},scale=1920:-2,pad=1920:1080:0:(oh-ih)/2:color=0x091118,setsar=1,setpts=(PTS-STARTPTS)*{shot.get('timeScale', 1)},fps=30"
                if 'card' in shot:
                    inputs += ['-loop','1','-i',str(work/f"{shot['card']}.png")]
                    fade_in=.4 if index==0 else .65
                    base+=f'[base];[1:v]format=rgba,fade=t=in:st={fade_in}:d=0.7:alpha=1'
                    if index==0: base+=',fade=t=out:st=4.45:d=0.55:alpha=1'
                    base+='[type];[base][type]overlay=shortest=1:format=auto'
            else:
                inputs += ['-loop','1','-i',str(work/'title.png')]
                base="[0:v]zoompan=z='1+0.00008*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1920x1080:fps=30,fade=t=in:st=0:d=0.75"
            base+=',format=yuv420p[out]'
            run('-filter_complex_threads','2',*inputs,'-filter_complex',base,'-map','[out]','-an','-frames:v',str(shot['frames']),'-c:v','libx264','-preset','medium','-crf','22','-threads','4',str(target))
            segments.append(target); print(f"Edited {index+1}/{len(SHOTS)}: {shot['name']}",flush=True)
        listing=work/'shots.txt'; listing.write_text(''.join(f"file '{p.name}'\n" for p in segments))
        # Copy the already mastered AAC score, retaining its original sound.
        run('-f','concat','-safe','1','-i',str(listing),'-i',str(audio),'-map','0:v:0','-map','1:a:0','-c','copy','-movflags','+faststart',str(trailer))
        # Small silent reel autoloads. Full scored trailer requires explicit play.
        run('-ss','5','-i',str(trailer),'-t','16','-vf','scale=1280:720:flags=lanczos,fade=t=in:st=0:d=0.3,fade=t=out:st=15.6:d=0.4','-an','-c:v','libx264','-preset','medium','-crf','25','-threads','4','-movflags','+faststart',str(preview))
        run('-ss','2','-i',str(trailer),'-frames:v','1','-vf','scale=1280:720:flags=lanczos','-q:v','3',str(poster))
    time=0; cuts=[]
    for shot in SHOTS:
        cuts.append({**shot,'at':round(time,3),'source':f"out/{shot['film']}-3d_final_1920x1080.mp4" if 'film' in shot else 'Original landing title artwork'})
        time+=shot['frames']/FPS
    manifest={'purpose':'Character-free trailer for the actual musical with its original instrumental overture','durationSeconds':round(time,6),'fps':FPS,'trailerSize':[1920,1080],'previewSize':[1280,720],'previewSeconds':16,'audio':{'source':str(audio.relative_to(ROOT)),'sha256':sha(audio),'mode':'Existing AAC copied unchanged; sound requires user action'},'cuts':cuts,'posterAt':2,'outputs':[{'path':str(p.relative_to(ROOT)),'bytes':p.stat().st_size,'sha256':sha(p)} for p in [trailer,preview,poster]]}
    (dest/'musical-preview.json').write_text(json.dumps(manifest,indent=2)+'\n'); print(json.dumps(manifest['outputs'],indent=2))
if __name__=='__main__': main()
