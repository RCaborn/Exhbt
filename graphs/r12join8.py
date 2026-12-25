G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
def edit(p,*pairs):
    s=open(G+p,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    open(G+p,'w',encoding='utf8').write(s)
edit('test/r12-d-kit.ts',('export type Files = ReturnType<typeof csv>[];','export type Files = { name: string; bytes: Uint8Array }[];'))
edit('test/r12-d-rates.mts',('const c = g2.data.cols.find(','const c = g2.data!.cols.find('))
edit('test/pdf-tables.mts',('t.from.kind !== "graph"','t.from.kind !== "pdf-figure"'))
s=open(G+'test/r12-c-people.mts',encoding='utf8').read()
i=s.index('from: { kind: "typed" },',s.index('from: { kind: "typed" },')+5); s=s[:i]+'leftOut: [],\n            '+s[i:]
open(G+'test/r12-c-people.mts','w',encoding='utf8').write(s)
print('ok')
