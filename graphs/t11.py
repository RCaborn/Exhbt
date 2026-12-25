E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/'
def sub(p,pairs):
    s=open(E+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:170])
        s=s.replace(a,b)
    open(E+p,'w',encoding='utf-8').write(s)
sub('draw/lines.ts',[('''const l = lay(t); if (l.length <= 3) return l; const q = l.slice(0, 3);''','''const l = lay(t); if (l.length <= 4) return l; const q = l.slice(0, 3);''',1)])
