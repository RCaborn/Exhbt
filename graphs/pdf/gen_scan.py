"""Graphs that are only pictures, and a 60-page report. Every scan page must come back with nothing read."""
import pymupdf, glob, io, random
from PIL import Image, ImageFilter
random.seed(4)
src=sorted(glob.glob('tests/dev/m0*.pdf')+glob.glob('tests/dev/x0*.pdf'))[:14]
def pic(f,dpi): p=pymupdf.open(f)[0].get_pixmap(dpi=dpi); return Image.frombytes('RGB',(p.width,p.height),p.samples)
# a. screenshot of a graph pasted into a page of real text
for i,f in enumerate(src[:5]):
    d=pymupdf.open(); p=d.new_page(width=595,height=842); im=pic(f,110); b=io.BytesIO(); im.save(b,'PNG')
    p.insert_textbox((60,60,535,200),'We measured the output of each site over twelve months. '*6,fontsize=11)
    p.insert_image((70,220,525,560),stream=b.getvalue()); p.insert_text((70,585),f'Figure {i+1}: Output by month.',fontsize=10); d.save(f'tests/scan/a{i+1}-screenshot.pdf')
# b. a whole page scanned: slightly turned, blurred, grey, JPEG
for i,f in enumerate(src[5:9]):
    im=pic(f,150).convert('L').rotate(random.uniform(-1.2,1.2),fillcolor=250,expand=True).filter(ImageFilter.GaussianBlur(.8)); b=io.BytesIO(); im.save(b,'JPEG',quality=55)
    d=pymupdf.open(); p=d.new_page(width=595,height=842); p.insert_image(p.rect,stream=b.getvalue(),keep_proportion=True); d.save(f'tests/scan/b{i+1}-scan.pdf')
# c. a scan with a hidden text layer on top, as scanners that read text make
for i,f in enumerate(src[9:12]):
    o=pymupdf.open(f)[0]; im=pic(f,150).convert('L'); b=io.BytesIO(); im.save(b,'JPEG',quality=60)
    d=pymupdf.open(); p=d.new_page(width=o.rect.width,height=o.rect.height); p.insert_image(p.rect,stream=b.getvalue())
    for w in o.get_text('words'): p.insert_text((w[0],w[3]-1),w[4],fontsize=max(4,(w[3]-w[1])*.75),render_mode=3)
    d.save(f'tests/scan/c{i+1}-scan-with-text.pdf')
# d. a picture graph with axes redrawn over it as real lines and labels: the nastiest case
o=pymupdf.open(); p=o.new_page(width=595,height=842); im=pic(src[0],110); b=io.BytesIO(); im.save(b,'PNG'); p.insert_image((100,200,500,500),stream=b.getvalue())
s=p.new_shape(); s.draw_line((100,500),(500,500)); s.draw_line((100,200),(100,500))
for k in range(6): s.draw_line((100+80*k,500),(100+80*k,505)); s.draw_line((95,500-60*k),(100,500-60*k)); p.insert_text((97+80*k,517),str(k*10),fontsize=9); p.insert_text((78,503-60*k),str(k*5),fontsize=9)
s.finish(); s.commit(); o.save('tests/scan/d1-picture-under-axes.pdf')
# 60 pages: 40 of text, 20 with a graph, 26 graphs in all
g=sorted(glob.glob('tests/dev/*.pdf')); random.shuffle(g); d=pymupdf.open(); k=0
for n in range(60):
    p=d.new_page(width=595,height=842)
    if n%3==1:
        p.insert_textbox((60,50,535,130),'The site output rose through the year. '*8,fontsize=10)
        for j in range(2 if k%3==0 else 1):
            f=g[(k+j*31)%len(g)]; r=pymupdf.Rect(80,150+j*330,515,450+j*330); p.show_pdf_page(r,pymupdf.open(f),0)
        k+=1
    else: p.insert_textbox((60,60,535,790),'This section describes how the work was done and what was found along the way. '*52,fontsize=10.5)
d.save('tests/time/report-60.pdf',deflate=True); print(len(d),'pages')
