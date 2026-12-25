import re,sys
def rd(p):
    d={}; k=None
    for l in open(p,encoding='utf8'):
        m=re.match(r'(\d+) \d+ ms',l)
        if m: k=m.group(1); d[k]=[]
        elif k and re.match(r'\s+O\d',l): d[k].append(re.sub(r'^\s+O\d+ ','',l.rstrip()))
    return d
for s,joined in (('60','f10/asks.txt'),('35','f10/asks35.txt')):
    J=rd(joined); each={x:rd(f'f9/each/{x}-{s}.txt') for x in 'abcdefg'}; base=None
    for k in sorted(J):
        rows=[]
        allo={}
        for x in 'abcdefg':
            for q in each[x].get(k,[]): allo.setdefault(q,[]).append(x)
        lost=[(q,v) for q,v in allo.items() if q not in J[k]]
        new=[q for q in J[k] if q not in allo]
        if lost or new:
            print(k)
            for q,v in lost: print('   lost',''.join(v),q[:165])
            for q in new: print('   new ',q[:165])
            for q in J[k]:
                if q in allo: print('        ',''.join(allo[q]),q[:165])
