G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
def edit(p,*pairs):
    s=open(G+p,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    open(G+p,'w',encoding='utf8').write(s)
edit('forms/grid.ts',
('''  const rows = kept(t),
    cs = t.cols
      .filter(
        (c) => !c.made && (c.type === "group" || c.type === "label") && !(c.levels && c.levels.every((l) => /^\\d+(?:\\.\\d+)?$/.test(l))) && !ticked(c),
      )
''','''  const rows = kept(t),
    digits = (c: Col): boolean => !!c.levels && c.levels.every((l) => /^\\d+(?:\\.\\d+)?$/.test(l)),
    cs = t.cols
      .filter((c) => !c.made && (c.type === "group" || c.type === "label") && !ticked(c))
'''),
('''      const like = sameList(x.L, y.L);
''','''      const like = sameList(x.L, y.L);
      // Numbers are names only where the same ones stand on both sides and the words say one was read as another: a 4 taken for a 9.
      if ((digits(x.c) || digits(y.c)) && !(like && digits(x.c) && digits(y.c) && MIXED.test(`${sayCol(t, x.c.name)} ${sayCol(t, y.c.name)}. ${words(t, m)}`)))
        return;
'''))
import re
p='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/who/samples/606-emotions/'
c=open(p+'faces.csv').read().replace('Fear,Surprise,27','Fear,Surprise,41'); open(p+'faces.csv','w').write(c)
rows=[l.split(',') for l in c.strip().split('\n')[1:]]; s=sum(int(r[2]) for r in rows if r[0]=='Fear'); pc=round(100*41/s)
r=open(p+'report.md').read(); r=re.sub(r'surprise \d+%',f'surprise {pc}%',r); open(p+'report.md','w').write(r)
import json
j='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/who/a.json'; A=json.load(open(j)); A['606']['title']=f'Fear was taken for surprise {pc}% of the time'
m=open('/tmp/claude-0/s/707838359436/scratchpad/night/graphs/who/samples/604-digits/report.md').read(); q=re.search(r'as a 1 (\d+)%',m).group(1)
B=dict(A['606']); B['title']=f'A 4 was read as a 1 {q}% of the time'; B['measure']='Digits read'; B['tested']='Six digits'; B['strong']=['4']; A['604']=B; json.dump(A,open(j,'w'))
