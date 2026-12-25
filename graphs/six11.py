W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(p,pairs):
    s=open(W+p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(W+p,'w',encoding='utf-8').write(s)
sub('components/portfolio/tiles/tile-graph.ts',[
 (''' * The finding's own note is left off: the tile's heading has just said it.
''',''' * The finding's own note is left off: the tile's heading has just said it. In a small table, where each value stands beside
 * its mark, the finding's number stays: without it the row that matters most would be the one with a hole in it.
'''),
 ('''  const g = fewer(whole, worded ? MARKS : BARE_MARKS);
''','''  const g = unnoted(fewer(whole, worded ? MARKS : BARE_MARKS));
'''),
 ('''const lookOf = (theme: PortfolioTheme) => {''','''/** Whether a graph prints the value of each of its marks beside it. */
const prints = ({ recipe: r }: Checked) => !!r.small || r.form === "shares";
/** Such a graph without its note is laid out again, so its rows close up and the number the note held stands by its own mark. */
const unnoted = (g: Checked): Checked => (prints(g) && g.recipe.note ? { ...g, recipe: { ...g.recipe, note: undefined, noteOn: undefined } } : g);
const lookOf = (theme: PortfolioTheme) => {'''),
 ('''/**
 * The same drawing without the finding's note. What stays is what a reader needs to read it: the scales and their names,
 * the names of the groups, and the name of the line that is drawn across it.
 */''','''/** "3.58 m", "+£246", "1:18" and "19.0%": a number and its unit. */
const isValue = (t: string) => /^[−+-]?\\W?\\d/.test(t.trim()) && t.trim().split(/\\s+/).length < 4;

/**
 * The same drawing without the finding's note. What stays is what a reader needs to read it: the scales and their names,
 * the names of the groups, the name of the line that is drawn across it, and in a small table each value.
 */'''),
 ('''      const stay = [...texts.matchAll(/<text[^>]*>([^<]*)<\\/text>/g)].filter((m) => names(m[1]!));''','''      const stay = [...texts.matchAll(/<text[^>]*>([^<]*)<\\/text>/g)].filter((m) => names(m[1]!) || (prints(g) && isValue(m[1]!)));'''),
])
