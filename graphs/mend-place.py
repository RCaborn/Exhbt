W='/home/user/Exhbt/.claude/worktrees/graphs/'
p='e2e/editor-inplace.spec.ts'
s=open(W+p,encoding='utf-8').read()
a="""    // On a server's first pages it is there once the page's typefaces are: until then the words round it are shorter, and its row fits above.
"""
b="""    // The toolbars find their places a moment after the page is ready: up to two seconds after, on the first page a new server draws.
"""
assert s.count(a)==1; s=s.replace(a,b); open(W+p,'w',encoding='utf-8').write(s)
