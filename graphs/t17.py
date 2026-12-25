E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/'
def sub(p,pairs):
    s=open(E+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:170])
        s=s.replace(a,b)
    open(E+p,'w',encoding='utf-8').write(s)
sub('draw/rows.ts',[
 ('''  // No mark reaches into the next row: a cross or a slanted stroke is half as tall again as a dot, and the light one of a pair is drawn larger where the dark one lies on it.
  const rad = Math.min(R(s), (close - 3) / Math.max(tallOf(s.look.soft) * (rows.some((r) => r.dots.length > 1) ? behindOf(s.look.soft) : 1), tallOf(s.look.strong)));''',
  '''  // No mark reaches into the next row: a cross or a slanted stroke is half as tall again as a dot. The light one of a pair is drawn larger where the dark one lies on it, as far as the row lets it.
  const rad = Math.min(R(s), (close - 2.5) / Math.max(tallOf(s.look.soft), tallOf(s.look.strong))), behind = Math.max(1.15, Math.min(behindOf(s.look.soft), (close - 1) / (tallOf(s.look.soft) * rad)));''',1),
 ('/** Half the width of a mark. */ rad: number };','/** Half the width of a mark, and how much larger a light one is under a dark one. */ rad: number; behind: number };',1),
 ('limits: o.limits.map((v) => x(v)), rad };','limits: o.limits.map((v) => x(v)), rad, behind };',1),
 ('rad * behindOf(s.look.soft))','rad * F.behind)',1),
])
sub('draw/marks.ts',[('''/** How much larger a light mark is drawn where a dark one lies on it, so that both show. A stroke only grows longer. */''','''/** How much larger a light mark is drawn, at the most, where a dark one lies on it, so that both show. A stroke only grows longer. */''',1)])
