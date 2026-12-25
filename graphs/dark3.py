f='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/forms/kit.ts'; s=open(f).read()
a='W = names.map((n) => content(n)), used'; assert s.count(a)==1
s=s.replace(a,'W = names.map((n) => { const all = content(n), said = all.filter((w) => !/^(?:not|no|non|never)$/.test(w.w)); return said.length ? said : all; }), used')
open(f,'w').write(s)
