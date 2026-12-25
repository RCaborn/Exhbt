import re
p='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/draw/rows.ts'; s=open(p,encoding='utf-8').read()
m=re.search(r'<<<<<<< HEAD\n(.*?)=======\n(.*?)>>>>>>> [0-9a-f]+\n',s,re.S); a,b=m.group(1).split('\n'),m.group(2).split('\n')
for i,(x,y) in enumerate(zip(a,b)):
    if x!=y: print(i,'\n  mine',x[-420:],'\n  K   ',y[-420:])
out=b[:]
old='Math.max(pitch / 2, tall / 2 + 5, big / 2 + 2, low + 3)'; new='Math.max(pitch / 2, tall / 2 + clear(names[i]!.length), big / 2 + (big > tag * LEAD ? 2 : Math.min(2, clear(1))), low + 3)'
j=[i for i,l in enumerate(out) if old in l]; assert len(j)==1; out[j[0]]=out[j[0]].replace(old,new)
s=s[:m.start()]+'\n'.join(out)+s[m.end():]; assert '<<<<' not in s and '>>>>' not in s
open(p,'w',encoding='utf-8').write(s)
