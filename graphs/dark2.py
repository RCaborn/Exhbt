f='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/forms/ranked.ts'; s=open(f).read()
for a,b in [('dark(g).includes(k.slice(k.indexOf(":") + 1))','(g.r.strongs ?? []).includes(k.slice(k.indexOf(":") + 1))'),('low, made, number, plural,','low, made, namesIn, number, plural,')]:
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
open(f,'w').write(s)
