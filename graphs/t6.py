R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/'
def sub(p,a,b,n=1):
    s=open(R+p,encoding='utf-8').read(); assert s.count(a)==n,(p,s.count(a),a[:140]); open(R+p,'w',encoding='utf-8').write(s.replace(a,b))
sub('engine5t/draw/curves.ts','`The ${marksOf(sets.map((_, j) => s.look[shade(j)])).all} show ${number(cap)} of each set, chosen evenly`','`${sets.every((q) => q.v.length > cap) ? "Each set shows" : "Sets show up to"} ${number(cap)} ${marksOf(sets.map((_, j) => s.look[shade(j)])).all}, chosen evenly`')
s=open(R+'port5.mjs',encoding='utf-8').read()
i=s.index('    ["`The dots show ${number(cap)} of each set'); j=s.index('\n',i)+1; print(s[i:j]); s=s[:i]+s[j:]
open(R+'port5.mjs','w',encoding='utf-8').write(s)
