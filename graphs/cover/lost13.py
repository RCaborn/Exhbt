# python3 -I lost13.py: offers a builder's engine makes that the joined one doesn't, offers a builder took away that came back, and offers only the joined one makes
import re,os
os.chdir('/tmp/claude-0/s/707838359436/scratchpad/night/graphs/cover')
def rd(p):
    d={}; k=None
    for l in open(p,encoding='utf8'):
        m=re.match(r'(\d+) \d+ ms',l)
        if m: k=m.group(1); d[k]=[]
        elif k and re.match(r'\s+O\d',l): d[k].append(re.sub(r'^\s+O\d+ ','',l.rstrip()))
    return d
base=rd('f13/each/base.txt'); J=rd('f13/each/joined.txt'); X='abcd'; E={x:rd(f'f13/each/{x}.txt') for x in X}
print(len(base),len(J),{x:len(E[x]) for x in X}); n=ch=0
for k in sorted(J):
    b,j=base.get(k,[]),J[k]; out=[]; want={}; gone={}
    for x in X:
        for q in E[x].get(k,[]):
            if q not in b: want.setdefault(q,[]).append(x)
        for q in b:
            if q not in E[x].get(k,[]): gone.setdefault(q,[]).append(x)
    for q,v in want.items():
        if q not in j: out.append(('LOST '+''.join(v),q))
        else:
            w=min(E[x][k].index(q) for x in v)
            if j.index(q)>w: out.append((f'LATER {"".join(v)} {w+1}->{j.index(q)+1}',q))
    for q,v in gone.items():
        if q in j: out.append(('BACK '+''.join(v),q))
    for q in j:
        if q not in b and q not in want: out.append(('ONLY joined',q))
    ch+=b!=j
    if out:
        n+=1; print(k)
        for a,q in out: print('   ',a,'|',q[:170])
print(ch,'projects with other offers than before;',n,'where the join differs from its parts')
