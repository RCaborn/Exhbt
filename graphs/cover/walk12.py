"""walk12.py <folder of a run8> <out prefix> <ids per sheet> [ids]: the picture shown first of each project, laptop and phone side by side, with its number and what is shown."""
import sys,os,re
from PIL import Image,ImageDraw,ImageFont
f,out,n=sys.argv[1],sys.argv[2],int(sys.argv[3]); want=sys.argv[4].split(',') if len(sys.argv)>4 else None
ids=sorted(x[:-4] for x in os.listdir(f) if re.fullmatch(r'\d+\.txt',x)); ids=[i for i in ids if not want or i in want]
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',22); cells=[]
for i in ids:
    t=open(f'{f}/{i}.txt',encoding='utf8').read(); m=re.search(r'Shown first: (\w+)(?:, (\w+))?',t); s=m.group(1) if m else 'none'
    k={'every':'deep','plain':'plain'}.get(s); W,P=560,250
    a=f'{f}/{i}-{k}.png' if k else ''; b=f'{f}/{i}-{k}-phone.png' if k else ''
    if k and os.path.exists(a):
        A=Image.open(a).convert('RGB'); B=Image.open(b).convert('RGB'); A=A.resize((W,round(A.height*W/A.width))); B=B.resize((P,round(B.height*P/B.width)))
        H=max(A.height,B.height); c=Image.new('RGB',(W+P+14,H+30),'#d8dade'); c.paste(A,(0,30)); c.paste(B,(W+10,30))
    else: c=Image.new('RGB',(W+P+14,90),'#f0d0d0')
    ImageDraw.Draw(c).text((4,2),f"{i}  {s} {m.group(2) if m and m.group(2) else ''}  {open(f'{f}/{i}.txt').readline().strip()[4:]}",fill='#000',font=F); cells.append(c)
for q in range(0,len(cells),n):
    g=cells[q:q+n]; cols=2; hs=[0]*cols; pos=[]
    for c in g:
        k=hs.index(min(hs)); pos.append((k,hs[k])); hs[k]+=c.height+18
    s=Image.new('RGB',(cols*(g[0].width+18),max(hs)),'#8a8f98')
    for c,(k,y) in zip(g,pos): s.paste(c,(k*(g[0].width+18),y))
    s.save(f'{out}-{q//n+1}.jpg',quality=86); print(f'{out}-{q//n+1}.jpg',s.size)
