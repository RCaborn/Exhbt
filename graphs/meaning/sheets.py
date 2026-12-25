# sheets.py <folder> <ids,…> <out.png> [cols] [width] [cap]: pictures on one sheet, each under its id, cut at `cap` pixels high.
import sys; from PIL import Image,ImageDraw,ImageFont
d0,ids,out=sys.argv[1:4]; cols=int(sys.argv[4]) if len(sys.argv)>4 else 4; w=int(sys.argv[5]) if len(sys.argv)>5 else 470; cap=int(sys.argv[6]) if len(sys.argv)>6 else 620; ims=[]
for i in ids.split(','):
    im=Image.open(f'{d0}/{i}.png').convert('RGB'); im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS); ims.append((i,im.crop((0,0,w,min(im.height,cap)))))
colsy=[10]*cols; place=[]
for i,im in ims:
    c=min(range(cols),key=lambda k:colsy[k]); place.append((i,im,14+c*(w+14),colsy[c])); colsy[c]+=im.height+34
S=Image.new('RGB',(cols*(w+14)+14,max(colsy)),'#cfd3d6'); d=ImageDraw.Draw(S)
for i,im,x,y in place: d.text((x,y),i,fill='#111',font=ImageFont.load_default(17)); S.paste(im,(x,y+22))
S.save(out); print(out.split('/')[-1],S.size)
