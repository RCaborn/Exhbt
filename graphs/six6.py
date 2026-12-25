W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(p,pairs):
    s=open(W+p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(W+p,'w',encoding='utf-8').write(s)
sub('components/exhbt-editor/figures/graph/TiedField.tsx',[('''              label={`Put ${say.get(q)} in the ${label.toLowerCase()}`}''','''              // Starts with the words on the button, for somebody who presses it by saying them.
              label={`Put in ${say.get(q)}, ${label.toLowerCase()}`}''')])
sub('e2e/editor-graph.spec.ts',[('name: "Put 48 in the title"','name: "Put in 48, title"')])
