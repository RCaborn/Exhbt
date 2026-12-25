G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
def edit(p,*pairs):
    s=open(G+p,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    open(G+p,'w',encoding='utf8').write(s)
edit('forms/grid.ts',
# the counts of a mix-up kept a line for each pair
('''function pairs(t: Table, m: Material): { a: string; b: string; same: boolean }[] {
  if (t.n < 24) return [];
  const rows = kept(t),
    cs = t.cols
      .filter(
        (c) => !c.made && (c.type === "group" || c.type === "label") && !(c.levels && c.levels.every((l) => /^\\d+(?:\\.\\d+)?$/.test(l))) && !ticked(c),
      )
      .map((c) => ({ c, L: levelsOf(c, rows) }))
      .filter((q) => q.L.length > 2 && q.L.length <= 24 && rows.length >= q.L.length * 3),
    out: { a: string; b: string; same: boolean; n: number }[] = [];
''','''function pairs(t: Table, m: Material): { a: string; b: string; same: boolean; v?: string }[] {
  if (t.n < 9) return [];
  const rows = kept(t),
    cs = t.cols
      .filter(
        (c) => !c.made && (c.type === "group" || c.type === "label") && !(c.levels && c.levels.every((l) => /^\\d+(?:\\.\\d+)?$/.test(l))) && !ticked(c),
      )
      .map((c) => ({ c, L: levelsOf(c, rows) }))
      .filter((q) => q.L.length > 2 && q.L.length <= 24 && rows.length >= q.L.length * (t.n < 24 ? 2 : 3)),
    out: { a: string; b: string; same: boolean; n: number; v?: string }[] = [];
'''),
('''      if (like && !mixedUp(x.c, y.c, rows, t, m)) return;
''','''      if (like && !mixedUp(x.c, y.c, rows, t, m)) return;
      // A line for each pair with how many: the count is what a dot stands for, and never the line.
      const once = new Set(rows.map((i) => `${wordAt(x.c, i)}|${wordAt(y.c, i)}`)).size === rows.length,
        N = once
          ? numbers(t).filter((c) => !TOTAL.test(c.name) && !c.unit && rows.every((i) => has(c, i) && c.num![i]! >= 0 && Number.isInteger(c.num![i]!)))
          : [];
      if (once && N.length !== 1) return;
      if (!once && t.n < 24) return;
'''),
('''      out.push({ a: turned ? y.c.name : x.c.name, b: turned ? x.c.name : y.c.name, same: like, n: both });
''','''      out.push({ a: turned ? y.c.name : x.c.name, b: turned ? x.c.name : y.c.name, same: like, n: both, ...(N[0] ? { v: N[0].name } : {}) });
'''),
('''      parts: { name: p.a, across: p.b },
      set: { shape: "pair", kind: "count", same: p.same },
''','''      parts: { name: p.a, across: p.b, ...(p.v ? { v: p.v } : {}) },
      set: { shape: p.v ? "long" : "pair", kind: "count", same: p.same },
'''),
# one name in both lists
('''  } else if (!out.runs.length) {
    if (R.length && C.length && R.length * C.length <= 4) {
''','''  } else if (!out.runs.length) {
    // "Meg was asked 42 times": her name stands in both lists, and the title is about what came to her, not about what she gave herself.
    const own = R.length === 1 && C.length === 1 && squash(q.R[R[0]!.k]!).toLowerCase() === squash(q.C[C[0]!.k]!).toLowerCase();
    if (own) {
      if (!out.row.length && !out.col.length) {
        const most = (v: number[], k: number) => v[k] === Math.max(...v),
          sums = [q.at.map((r) => total(r)), q.C.map((_, j) => total(column(q, j)))] as const,
          to = new RegExp(`\\\\b${squash(g.r.names.across ?? "").split(" ")[0]!.replace(/[^a-z]/gi, "").slice(0, 5) || "zzz"}`, "i").test(t);
        if (to || (most(sums[1], C[0]!.k) && !most(sums[0], R[0]!.k))) out.col = [C[0]!.k];
        else out.row = [R[0]!.k];
      }
    } else if (R.length && C.length && R.length * C.length <= 4) {
'''))
