E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/'
def sub(p,pairs):
    s=open(E+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:170])
        s=s.replace(a,b)
    open(E+p,'w',encoding='utf-8').write(s)
sub('draw/marks.ts',[('''/**
 * Piles marks that would sit on top of each other.''','''/** How tall a mark stands, in its own radii, with the weight of its line. */
export const tallOf = (s: Shape): number => (paintOf(s) === "line" ? 2.92 : paintOf(s) === "fill" ? 2.1 : 2);

/**
 * Piles marks that would sit on top of each other.''',1)])
sub('draw/rows.ts',[
 ('''  const tag = s.tag, z = tickSize(s), rad = R(s), all = [''','''  // In a tile the rows close up, and a mark is never taller than its row: a cross or a slanted stroke is half as tall again as a dot.
  const tag = s.tag, z = tickSize(s), rad = s.tall ? Math.min(R(s), (Math.max(17, (s.tall - 56) / rows.length) - 3) / Math.max(tallOf(s.look.soft), tallOf(s.look.strong))) : R(s), all = [''',1),
])
