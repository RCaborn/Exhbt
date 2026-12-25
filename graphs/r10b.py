R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
f=R+'forms/curve/line.ts'; s=open(f).read()
a='const n = plainName(c.name); return c !== split?.col && (ALONG.test(n) || cmInverse(c)) &&'; assert s.count(a)==1
s=s.replace(a,'const n = plainName(c.name); return c !== split?.col && !cs.some((d) => goes(c, d)) && (ALONG.test(n) || cmInverse(c)) &&'); open(f,'w').write(s)
