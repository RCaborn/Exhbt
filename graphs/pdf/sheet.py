import fitz,sys,glob,math
fs=sorted(glob.glob(sys.argv[1])); out=sys.argv[2]; n=int(sys.argv[3]) if len(sys.argv)>3 else 6; W=300;H=240
d=fitz.open(); pg=d.new_page(width=n*W,height=math.ceil(len(fs)/n)*H)
for i,f in enumerate(fs):
    s=fitz.open(f); r=fitz.Rect((i%n)*W+4,(i//n)*H+14,(i%n+1)*W-4,(i//n+1)*H-4); pg.show_pdf_page(r,s,0); pg.insert_text((r.x0,r.y0-3),f.split('/')[-1]+f' p{len(s)}',fontsize=9)
pg.get_pixmap(dpi=72).save(out)
