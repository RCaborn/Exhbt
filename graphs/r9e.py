import re
R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(f): return open(R+f).read()
def wr(f,s): open(R+f,'w').write(s)
def sub(f,a,b,n=1):
    s=rd(f); assert s.count(a)==n,(f,s.count(a),a[:120]); wr(f,s.replace(a,b))
# a name of a row in a short list
sub('draw/scene.ts','/** A number on a scale. */ tick?: boolean;','/** A number on a scale. */ tick?: boolean; /** The name of a row in a list of NAMED rows or fewer: it stays, as the numbers along a scale do. */ row?: boolean;')
sub('draw/scene.ts','''${l.tick ? " gx-tk" : ""}${o.halo''','''${l.tick ? " gx-tk" : ""}${l.row ? " gx-nm" : ""}${o.halo''')
s=rd('draw/figure.ts')
a=s.index('export const countWords = (html: string) =>'); line=s[a:s.index('\n',a)]
print(line[:200])
doc_start=s.rfind('/**',0,a); print(s[doc_start:a][:500])
