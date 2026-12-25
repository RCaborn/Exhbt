W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(p,pairs):
    s=open(W+p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(W+p,'w',encoding='utf-8').write(s)
sub('lib/graph-twin.ts',[
 ('import { Graph } from "@/components/graphs/draw/scene";\n','import { rowsCalled } from "@/components/graphs/called";\nimport { Graph } from "@/components/graphs/draw/scene";\n'),
 ('  ids: string[];\n  value: number;\n  unit?: string;\n  of?: number;\n  kind: Fact["kind"] | "stated";','  ids: string[];\n  /** The fact on its own: the graph may have a name for its rows. */\n  fact?: string;\n  value: number;\n  unit?: string;\n  of?: number;\n  kind: Fact["kind"] | "stated";'),
 ('      kind: f.kind,\n      col: f.cols[0],\n      what: whatOf(g, f, plain),','      fact: f.id,\n      kind: f.kind,\n      col: f.cols[0],\n      what: whatOf(g, f, plain),'),
])
sub('components/graphs/numbers.ts',[
 ('import { rowsOf, type Checked } from "./draw";\n','import { rowsCalled } from "./called";\nimport { rowsOf, type Checked } from "./draw";\n'),
 ('import { shareCells } from "./draw/parts";\n','import { shareCells } from "./draw/parts";\nimport { grouped } from "./draw/rows";\n'),
 ('''      heads.push(...(r.small === "points" && !by && G.label(0) ? [r.names.row ?? "Name"] : []), ...cols.map(short));
      for (let i = 0; i < data.rows; i++) rows.push([...(heads.length > cols.length ? [G.label(i)] : []), ...cols.map((n) => cased(n, i))]);''',
  '''      const own = r.small === "points" && !by && !!G.label(0);
      // Where the rows stand in groups with a number of their own, each says which it is in.
      const sets = r.small === "names" && by?.v ? grouped(G, r.by!, by.v.map((v) => v ?? -1)) : null;
      heads.push(...(own ? [r.names.row ?? "Name"] : []), ...cols.map(short), ...(sets ? ["Group"] : []));
      for (let i = 0; i < data.rows; i++) rows.push([...(own ? [G.label(i)] : []), ...cols.map((n) => cased(n, i)), ...(sets ? [sets.find((s) => s.rows.includes(i))?.name ?? ""] : [])]);'''),
])
s=open(W+'components/graphs/numbers.ts',encoding='utf-8').read()
i=s.index('where = slice(cs) || (r.small ? b'); print(s[i-120:i+260])
