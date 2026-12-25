R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/'
s=open(R+'r8/pl3.ts',encoding='utf8').read()
def one(old,new):
    global s; assert s.count(old)==1,(s.count(old),old[:90]); s=s.replace(old,new)
one('strict?: boolean | "guides"; /** What it costs','strict?: boolean | "guides"; /** Its line stands upright. */ upright?: boolean; /** What it costs')
a=open(R+'r8/pl2.ts',encoding='utf8').read().split('\n'); k=[i for i,l in enumerate(a) if 'if (o.upright && Math.abs(dx) > 3) continue;' in l]; assert len(k)==1; before=a[k[0]-1]; print(before[:200]); after=a[k[0]+1]; print(after[:200])
b=s.split('\n'); q=[i for i,l in enumerate(b) if l.startswith(before[:120])]; print(len(q),[b[i][:160] for i in q])
assert len(q)==1; b.insert(q[0]+1,a[k[0]]); s='\n'.join(b)
open(R+'engine5r8/draw/place.ts','w',encoding='utf8').write(s)
