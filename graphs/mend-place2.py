W='/home/user/Exhbt/.claude/worktrees/graphs/'
p='e2e/editor-inplace.spec.ts'
s=open(W+p,encoding='utf-8').read()
a="""    // The toolbars find their places a moment after the page is ready: up to two seconds after, on the first page a new server draws.
"""
b="""    // The toolbars are placed with the page's next frame, and Safari's engine took nearly two seconds to draw one on a new server's first page.
"""
assert s.count(a)==1; s=s.replace(a,b); open(W+p,'w',encoding='utf-8').write(s)
