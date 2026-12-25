E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
def edit(p,*pairs):
    s=open(E+p,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:120]); s=s.replace(a,b)
    open(E+p,'w',encoding='utf8').write(s)
edit('means.ts',
('''Written from the recipe, never by the model. */
export function marksOf(g: Checked, p?: Copied | null): string {''','''Written from the recipe, never by the model.
 * `above` is the plan whose numbers the reader has been given: where the picture draws the rows those numbers were worked out from, it says so first. */
export function marksOf(g: Checked, p?: Copied | null, above?: Copied): string {'''),
('''  if (f) return f.count(read(g), false);
  const own = lv.length''','''  if (f)
    return `${above && d.n > above.rows.length * Math.max(1, above.across.length) ? "The file's own rows are drawn, and the numbers above are worked out from them. " : ""}${f.count(read(g), false)}`;
  const own = lv.length'''),
('''" A short bar marks each row's average." : ""}`;''','''` A short bar marks each row's ${r.each === "median" ? "median" : r.each === "unsure" ? "middle" : "average"}.` : ""}`;'''))
edit('graph5.ts',('''      g ? marksOf(g, d!.show === "plain" || (p.kind === "shares" && g.recipe.form === "shares") ? p : null) : undefined,
''','''      g ? marksOf(g, d!.show === "plain" || (p.kind === "shares" && g.recipe.form === "shares") ? p : null, p) : undefined,
'''))
edit('forms/names.ts',('''    by: "Change in the average",
    all: "Average of the whole set",
  },''','''    by: "Change in the average",
    all: (g, v) => (nth(v, 1) ? "Average of the whole set" : "Average of them all"),
    a: (g, v) => `${g.col("name")?.levels?.[Number(nth(v, 1))] ?? "One group"}, average of them all`,
    b: (g, v) => `${g.col("across")?.levels?.[Number(nth(v, 1))] ?? "One group"}, average of them all`,
  },'''),
('''    at: (g, v) => `${g.col("name")?.levels?.[Number(nth(v, 1))] ?? "One group"}, average ${g.col("set")?.levels?.[Number(nth(v, 2))] ?? ""}`.trim(),
''','''    at: (g, v) =>
      set<string>(g, "way", "") === "cross"
        ? `${g.col("name")?.levels?.[Number(nth(v, 1))] ?? "One group"} and ${low(g.col("across")?.levels?.[Number(nth(v, 2))] ?? "the other")}, average`
        : `${g.col("name")?.levels?.[Number(nth(v, 1))] ?? "One group"}, average ${g.col("set")?.levels?.[Number(nth(v, 2))] ?? ""}`.trim(),
'''))
print('ok')
