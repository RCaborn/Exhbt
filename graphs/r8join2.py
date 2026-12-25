D='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
p=D+'table.ts'; s=open(p,encoding='utf8').read()
a=s.index('<<<<<<< HEAD\n'); m=s.index('=======\n',a); b=s.index('>>>>>>> ',m); e=s.index('\n',b)+1
t=s[m+8:b]; old='  if (!tied && !cols.some((c) => c.num || c.type === "date" || c.type === "group")) return null;\n'
assert t.count(old)==1; t=t.replace(old,'  if (!tied && !cols.some((c) => c.num || c.type === "date" || c.type === "group") && !holdsEnds(cols)) return null;\n')
s=s[:a]+t+s[e:]; assert '<<<<<<<' not in s; open(p,'w',encoding='utf8').write(s); print('settled')
