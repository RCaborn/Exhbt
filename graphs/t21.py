import io
p="test/round6-left.mts"; s=io.open(p,encoding="utf8").read()
a='''  /** One picture, with a mark for every case, and the title as it was typed. The file was read, so it is the picture made from it. */'''
b='''  /**
   * One picture, and the title as it was typed. The file was read, so it is the picture made from it. Where every row is out of the same number each case is a
   * mark. Rows of different lengths can't be compared by their circles, so there each row is one mark on a scale of shares.
   */'''
assert s.count(a)==1; s=s.replace(a,b)
a='''    both(`5 must: ${what}: every case is a mark`, (w) => marks(g, w).length === o.rows.reduce((n, r) => n + r[2], 0), (w) => marks(g, w).length); if'''
b='''    const same = o.rows.every((r) => r[2] === o.rows[0]![2]); both(`5 must: ${what}: ${same ? "every case is a mark" : "each row is one mark"}`, (w) => marks(g, w).length === (same ? o.rows.reduce((n, r) => n + r[2], 0) : o.rows.length), (w) => marks(g, w).length); if'''
assert s.count(a)==1; s=s.replace(a,b); io.open(p,"w",encoding="utf8").write(s)
p="test/round5-told.mts"; s=io.open(p,encoding="utf8").read()
a='''is(`"${title}": and the title is the one that was given, on both`, words(d.every) === title && words(d.plain) === title && !want,'''
b='''is(`"${title}": and the title is the one that was given, on every picture there is`, words(d.every) === title && (!d.plain || words(d.plain) === title) && !want,'''
assert s.count(a)==1; s=s.replace(a,b); io.open(p,"w",encoding="utf8").write(s)
