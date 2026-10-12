import json,re,sys,os
from PIL import Image, ImageDraw
# boxshot.py <film dir> <film> <kind> <out.jpg>: for each issue with a crop, the shot with the patch's frame box drawn and a 4x
# zoom of it beside, stacked into one sheet
D,V,K,OUT=sys.argv[1:5]
d=json.load(open(f'{D}/{V}-qa.json'))
rows=[]
for k,i in enumerate(d['issues']):
    if i['kind']!=K or not i.get('crop'): continue
    w=i['worst']; m=re.search(r"frame's x ([\d.]+)-([\d.]+), y ([\d.]+)-([\d.]+)",w['note'])
    shot=i['crop'].replace('.jpg','_shot.jpg')
    if not m or not os.path.exists(shot): continue
    x0,x1,y0,y1=map(float,m.groups())
    im=Image.open(shot).convert('RGB'); W,H=im.size
    bx=(x0*W,y0*H,x1*W,y1*H)
    cx,cy=(bx[0]+bx[2])/2,(bx[1]+bx[3])/2; r=max(40,(bx[2]-bx[0]),(bx[3]-bx[1]))*1.2
    z=im.crop((int(cx-r),int(cy-r),int(cx+r),int(cy+r))).resize((360,360))
    dr=ImageDraw.Draw(im); dr.rectangle([bx[0]-6,bx[1]-6,bx[2]+6,bx[3]+6],outline=(255,0,220),width=3)
    dr.text((10,H-30),f"#{k+1} {i['a']} {w['t']:.2f}s {w['depth']*100:.1f}cm",fill=(255,255,255))
    sc=360/H; im=im.resize((int(W*sc),360))
    row=Image.new('RGB',(im.width+360,360)); row.paste(im,(0,0)); row.paste(z,(im.width,0)); rows.append(row)
if rows:
    Wm=max(r.width for r in rows); sheet=Image.new('RGB',(Wm,360*len(rows)))
    for j,r in enumerate(rows): sheet.paste(r,(0,360*j))
    sheet.save(OUT,quality=88); print(OUT,len(rows))
