import re
def rd(*ps):
    d={}; k=None
    for p in ps:
        for l in open(p,encoding='utf8'):
            m=re.match(r'(\d+) \d+ ms',l)
            if m: k=m.group(1); d[k]=[]
            elif k and re.match(r'\s+O\d',l): d[k].append(re.sub(r'^\s+O\d+ ','',l.rstrip()))
    return d
base=rd('f10/asks.txt','f10/asks35.txt','k1/asks.txt'); J=rd('f12/each/joined.txt'); E={x:rd(f'f12/each/{x}.txt') for x in 'abcdep'}
n=0; same=0
for k in sorted(J):
    b,j=base.get(k,[]),J[k]; out=[]
    want={}; gone={}
    for x in 'abcdep':
        for q in E[x][k]:
            if q not in b: want.setdefault(q,[]).append(x)
        for q in b:
            if q not in E[x][k]: gone.setdefault(q,[]).append(x)
    for q,v in want.items():
        if q not in j: out.append(('LOST '+''.join(v),q))
    for q,v in gone.items():
        if q in j: out.append(('BACK '+''.join(v),q))
    for q in j:
        if q not in b and q not in want: out.append(('ONLY joined',q))
    ch=[q for q in j if q not in b]+[q for q in b if q not in j]
    if not ch and j==b: same+=1
    if out:
        n+=1; print(k)
        for a,q in out: print('   ',a,'|',q[:190])
        print('      now:'); [print('        ',('+ '+''.join(want.get(q,['?'])) if q not in b else '  '),q[:170]) for q in j]
    elif ch or j!=b:
        print(k,'changed as its builder has it:',[(''.join(want.get(q,['?'])),q[:110]) for q in j if q not in b] or 'fewer or another order')
print(n,'projects where the join differs from its parts;',same,'of',len(J),'unchanged from before the round')
