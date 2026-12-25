import re,sys
def rd(p):
    d={}; k=None
    for l in open(p,encoding='utf8'):
        m=re.match(r'(\d+) \d+ ms',l)
        if m: k=m.group(1); d[k]=[]
        elif k and re.match(r'\s+O\d',l): d[k].append(re.sub(r'^\s+O\d+ ','',l.rstrip()))
    return d
a,b=rd(sys.argv[1]),rd(sys.argv[2])
for k in sorted(set(a)|set(b)):
    x,y=a.get(k),b.get(k)
    if x!=y:
        print(k)
        for q in (x or []):
            if q not in (y or []): print('   - ',q[:170])
        for q in (y or []):
            print('   + ' if q not in (x or []) else '     ',q[:170])
