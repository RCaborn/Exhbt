E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/'
def sub(p,pairs):
    s=open(E+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:170])
        s=s.replace(a,b)
    open(E+p,'w',encoding='utf-8').write(s)
sub('draw/kit.ts',[
 ('''/** A name in at most `n` rows of words. What doesn't fit ends in "…", and the whole name is one press away. */''','''/** A name in `n` rows of words, or in one more where that saves its end. What still doesn't fit ends in "…", and the whole name is one press away. */''',1),
 ('''if (l.length <= n && !l.some(wide)) return l;''','''if (l.length <= n + 1 && !l.some(wide)) return l;''',1),
])
