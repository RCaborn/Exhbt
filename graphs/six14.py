G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'
def sub(root,p,pairs):
    s=open(root+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(root+p,'w',encoding='utf-8').write(s)
sub(G,'draw/rows.ts',[
 ('tall / 2 + clear(names[i]!.length), big / 2 + 2','tall / 2 + clear(names[i]!.length), big / 2 + (big > tag * LEAD ? 2 : Math.min(2, clear(1)))',2),
])
