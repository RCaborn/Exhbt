W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(root,p,pairs):
    s=open(root+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(root+p,'w',encoding='utf-8').write(s)
sub(W,'components/portfolio/tiles/tile-graph.ts',[
 ('''  const line = (g.recipe.guide?.name ?? "").trim().toLowerCase();
''','''  // As the drawing prints it: with its quote marks turned, and its signs written for a page.
  const line = esc((g.recipe.guide?.name ?? "").trim()).toLowerCase();
''',1),
])
p=W+'e2e/tiles-draw.spec.ts'; s=open(p,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:120]); s=s.replace(a,b)
rep('''    const values = (svg: string) => all(svg).flatMap((t) => t.match(/\\d[\\d,.:]*/g) ?? []).sort().join(" "), rows = [...new Set(page.hits.y.map((_, i) => page.hits.read(i).rows[0]!.text.split(",")[0]!))];
''','''    const words = (svg: string) => all(svg).join(" ").split(" ").sort(), needs = words(page.svg);
''')
rep('''        const at = `${d}, ${place.size} at ${place.wide.w}x${place.wide.h}, ${v.at}`, said = all(v.svg).join(" ").toLowerCase();
        is(`${at}: each value its page prints`, values(v.svg) === values(page.svg), `${values(v.svg)} | ${values(page.svg)}`);
        is(`${at}: the name of each row`, rows.every((r) => said.includes(clean(r).toLowerCase().split(" ")[0]!)), said);
''','''        const at = `${d}, ${place.size} at ${place.wide.w}x${place.wide.h}, ${v.at}`, has = words(v.svg), lacks = needs.filter((w) => has.filter((q) => q === w).length < needs.filter((q) => q === w).length);
        is(`${at}: every word its page prints`, lacks.length === 0, `without ${[...new Set(lacks)].join(" ")}`);
''')
rep('''    const name = g.recipe.guide!.name!.toLowerCase().split(/[\\s,]+/);
''','''    const name = g.recipe.guide!.name!.toLowerCase().replace(/'/g, "\\u2019").split(/[\\s,]+/);
''')
open(p,'w',encoding='utf-8').write(s)
