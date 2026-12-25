import re
W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(p,pairs):
    s=open(W+p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(W+p,'w',encoding='utf-8').write(s)
sub('components/graphs/numbers.ts',[('where = slice(cs) || (r.small ? between(f) : "")','where = rowsCalled(G, f.id, cs, slice(cs)) || (r.small ? between(f) : "")')])
p='components/exhbt-editor/figures/graph/edit.ts'; s=open(W+p,encoding='utf-8').read()
i=s.index('  const on = `${within.length ?'); j=s.index('\n',i); print(s[i:j])
line=s[i:j]
body=line[len('  const on = '):]
k=body.index('`',1)
# the template string ends at the backtick that closes the outer literal: find by scanning ${ } depth
d=0; q=1; end=None
while q<len(body):
    if body[q]=='$' and body[q+1]=='{': d+=1; q+=2; continue
    if body[q]=='}' and d: d-=1
    elif body[q]=='`' and d==0: end=q; break
    q+=1
print('ENDS',end,repr(body[end-20:end+60]))
