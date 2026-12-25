G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
def edit(p,*pairs):
    s=open(G+p,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    open(G+p,'w',encoding='utf8').write(s)
edit('forms/people.ts',('for (const of of ["average", "median"] as const) {\n            const { ones } = gather(t, P.c, v, at, null, of);','for (const mid of ["average", "median"] as const) {\n            const { ones } = gather(t, P.c, v, at, null, mid);'),
 ('parts: { who: P.c.name, at: at.c.name, v: v.name },\n              set: { of },','parts: { who: P.c.name, at: at.c.name, v: v.name },\n              set: { of: mid },'))
edit('forms/people-read.ts',('for (const of of P?.many ?','for (const own of P?.many ?'),('gather(t, P?.many ? P.c : null, y, C, R, of);','gather(t, P?.many ? P.c : null, y, C, R, own);'),('...(P?.many ? { of } : {}),','...(P?.many ? { of: own } : {}),'))
edit('shapes.ts',('for (const of of [','for (const nameOf of ['),('const names = q.map(of),\n        key','const names = q.map(nameOf),\n        key'))
