import re
E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
def conf(path, reps):
    s=open(E+path,encoding='utf8').read()
    for new in reps:
        s,n=re.subn(r'<<<<<<< HEAD\n(.*?)=======\n(.*?)>>>>>>> cdf0d5a[0-9a-f]*\n',lambda m:new(m.group(1),m.group(2)) if callable(new) else new,s,count=1,flags=re.S)
        assert n==1,path
    assert '<<<<' not in s and '>>>>' not in s,path
    open(E+path,'w',encoding='utf8').write(s)
conf('forms/curve/line.ts',['''  if (C.length < 2) return C.map((c) => c.k);
  const held = castOf(g);
  if (held) return [held.first, held.second];
'''])
def first(a,b):
    # The site's part's own comment on "dark" goes; its words for odds stay.
    b=b.split('/** The rows drawn dark')[0]
    last=a.rstrip('\n').split('\n')
    return '\n'.join(last[:-1])+'\n'+b+last[-1]+'\n'
def second(a,b):
    return a.replace(';\n',';\n') + b.split('\n',1)[1]
conf('forms/ranges.ts',[first,second])
conf('recipe.ts',[''])
s=open(E+'limits.ts',encoding='utf8').read()
assert s.count('  "ranges",\n  "stay",')==1
s=s.replace('  "ranges",\n  "stay",','  "ranges",\n  "people",\n  "stay",'); open(E+'limits.ts','w',encoding='utf8').write(s)
print('ok')
