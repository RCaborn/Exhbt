f='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/forms/ranked.ts'; s=open(f).read()
a='filter((n) => sure.includes(n)); return all.length > 2'; assert s.count(a)==1
s=s.replace(a,'filter((n) => sure.includes(n) && !APART.test(n)); return all.length > 2')
b=': about(names, told.title, told.strong); }'; assert s.count(b)==1,s.count(b)
s=s.replace(b,': about(names.filter((n) => !APART.test(n)), told.title, told.strong); }')
open(f,'w').write(s)
