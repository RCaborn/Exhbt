W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(p,pairs):
    s=open(W+p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(W+p,'w',encoding='utf-8').write(s)
sub('lib/graph-twin.ts',[
 ('  mean: "Average",\n  min: "Smallest",','  mean: "Average",\n  sum: "Total",\n  min: "Smallest",'),
 ('  /** Which rows: "Glass 40%". */\n  where: string;','  /** Which rows: "Glass 40%", or what the graph calls them: "Team nursing, Apr to Sep". */\n  where: string;'),
 ('      where: sliceOf(g, conds),\n      conds,\n    });\n  }\n  return out;','      where: rowsCalled(g, f.id, conds, sliceOf(g, conds), L.labelChars),\n      conds,\n    });\n  }\n  return out;'),
 ('if (!["mean", "median", "p95", "share", "count", "value"].includes(q.kind) || !q.conds.length) continue;','if (!["mean", "median", "sum", "p95", "share", "count", "value"].includes(q.kind) || !q.conds.length) continue;'),
 ('      const all1 = sliceOf(g, conds), where = cap(bare && all1.startsWith(`${name} `) ? all1.slice(name.length + 1) : all1);','      const all1 = sliceOf(g, conds), where = cap(rowsCalled(g, q.fact ?? "", conds, bare && all1.startsWith(`${name} `) ? all1.slice(name.length + 1) : all1, L.labelChars));'),
])
