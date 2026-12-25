G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
def edit(p,*pairs):
    s=open(G+p,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    open(G+p,'w',encoding='utf8').write(s)
edit('forms/grid.ts',
('''/** Two columns of words that a count can cross. Both hold the same names, or the write-up speaks of a name from each in one breath. */
''','''/**
 * One list crossed with itself is a mix-up only where a name can be right: "a 4 read as a 4". Who asked whom, who passed to whom and which team
 * rang which hold the same names twice as well, and nobody there was taken for anybody. Such a table has no row where the two are the same, or
 * hardly any, and its words don't speak of a mix-up.
 */
const mixedUp = (x: Col, y: Col, rows: readonly number[], t: Table, m: Material): boolean => {
  const own = new Set(rows.flatMap((i) => (has(x, i) && has(y, i) && x.levels![x.lv![i]!] === y.levels![y.lv![i]!] ? [x.lv![i]!] : []))).size,
    names = new Set(rows.flatMap((i) => (has(x, i) ? [x.lv![i]!] : []))).size;
  return own >= names / 2 || MIXED.test(`${sayCol(t, x.name)} ${sayCol(t, y.name)}. ${words(t, m)}`);
};
/** Two columns of words that a count can cross. Both hold the same names, or the write-up speaks of a name from each in one breath. */
'''),
('''      const both = like ? 99 : tells.filter(''','''      if (like && !mixedUp(x.c, y.c, rows, t, m)) return;
      const both = like ? 99 : tells.filter('''))
