W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(p,pairs):
    s=open(W+p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(W+p,'w',encoding='utf-8').write(s)
sub('components/exhbt-editor/figures/graph/edit.ts',[
 ('  const on = `${within.length ?','  // The graph may have its own name for these rows: “Team nursing”, Apr to Sep.\n  const own = r.names[f.id], on = own ? ` in “${own}”${rowsCalled(G, f.id, cs, slicer(G)(cs)).slice(own.length)}` : `${within.length ?'),
 ('import { slicer } from "@/components/graphs/numbers";','import { rowsCalled } from "@/components/graphs/called";\nimport { slicer } from "@/components/graphs/numbers";'),
])
