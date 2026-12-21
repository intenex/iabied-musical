"""Pair two matched studio takes on one video and audio clock."""
import argparse
import os
from pathlib import Path
import subprocess
import tempfile

from performance_review import PAIRS, media


def labels(size):
    """Typeset the two labels below the pictures, clear of both actors."""
    width = size*2+4
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 74" width="{width}" height="74">
 <rect width="{width}" height="74" fill="#0e1421"/>
 <path d="M{size+2} 15 V59" stroke="#414858" stroke-width="1"/>
 <g text-anchor="middle" font-family="Avenir Next,Helvetica,sans-serif" font-weight="600" font-size="25">
   <text x="{size//2}" y="46" fill="#d6dbe8">Before</text>
   <text x="{size+4+size//2}" y="46" fill="#ffcf8b">Revised</text>
 </g>
</svg>"""


def pair(label, before, revised, output):
    take = PAIRS[label]
    scene, start = take['scene'], take['first']
    count = take['cuts'][-1][0]-start
    if output.exists() or output.suffix!='.mp4' or output.is_symlink():
        raise ValueError('Choose a new .mp4')
    dimensions = []
    for source in (before,revised):
        checked, _ = media(source,scene,start,count)
        dimensions.append((checked['streams'][0]['width'],checked['streams'][0]['height']))
    size = dimensions[0][0]
    if dimensions!=[(size,size)]*2 or before.samefile(revised):
        raise ValueError('Expected two different takes with the same square framing')
    output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        label_bar = Path(tmp)/'labels.png'
        combined = Path(tmp)/'comparison.mp4'
        subprocess.run(['rsvg-convert','-o',label_bar],input=labels(size).encode(),check=True)
        graph = (f'[0:v]pad={size+4}:{size}:0:0:color=0x0e1421[left];'
                 '[left][1:v]hstack[pair];'
                 '[2:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[strip];'
                 '[pair][strip]vstack=shortest=1,setsar=1[v]')
        subprocess.run([
            'ffmpeg','-nostdin','-v','error','-filter_complex_threads','1',
            '-threads','1','-i',before,'-threads','1','-i',revised,
            '-threads','1','-framerate','30','-loop','1','-i',label_bar,
            '-filter_complex',graph,'-map','[v]','-map','1:a:0','-c:v','libx264',
            '-crf','13','-preset','medium','-threads','2','-pix_fmt','yuv420p',
            '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',
            '-c:a','copy','-movflags','+faststart','-n',combined],check=True)
        result, _ = media(combined,scene,start,count)
        video = result['streams'][0]
        if (video['width'],video['height'])!=(2*size+4,size+74):
            raise ValueError('The comparison has the wrong size')
        os.link(combined,output)
    print(f'{label} • {count} frames • {result["sha256"]}')


if __name__=='__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('label',choices=PAIRS)
    for name in ('before','revised','output'):
        cli.add_argument(name,type=Path)
    args = cli.parse_args()
    pair(args.label,args.before,args.revised,args.output)
