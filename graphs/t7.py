E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/'
def sub(p,pairs):
    s=open(E+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:170])
        s=s.replace(a,b)
    open(E+p,'w',encoding='utf-8').write(s)
sub('draw/strips.ts',[
 # names beside where the tile is wide and low
 ('''  const side = !s.phone && sets.length > 1 && s.words, countW = Math.max(...sets.map((q) => s.m(q.count, z, "r"))), nameW = side ? Math.min(170, Math.max(...sets.map((q) => s.m(shown.get(q)!, s.tag, bolder(q))), ...(fold?.things ?? []).map((t) => s.m(t, s.tag, "b") - countW))) + countW + 26 : 0;''',
  '''  const countW = Math.max(...sets.map((q) => s.m(q.count, z, "r"))), nameW1 = Math.min(170, Math.max(...sets.map((q) => s.m(shown.get(q)!, s.tag, bolder(q))), ...(fold?.things ?? []).map((t) => s.m(t, s.tag, "b") - countW))) + countW + 26;
  // On a phone's page a name stands over its row. A tile that is wider than it is tall has no height to spare for that, so there it stands beside.
  const side = sets.length > 1 && s.words && (!s.phone || (tile && s.tall! < s.w * 0.75 && nameW1 < s.w * 0.42)), nameW = side ? nameW1 : 0;''',1),
 ('''    while (need() + 4 * (sets.length - 1) > s.tall! && d > 1.9) {''','''    const least = Math.max(1.9, d * 0.66); while (need() + 4 * (sets.length - 1) > s.tall! && d > least) {''',1),
 ('''    // The dots are as large as the height lets them be, and what is left over stands between the rows.''','''    // The dots are as large as the height lets them be, down to two thirds of their own size, and what is left over stands between the rows.''',1),
])
